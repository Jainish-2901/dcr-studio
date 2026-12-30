import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Cake, ChevronDown, Edit2, Plus, RotateCcw, Search, Sparkles, Trash2, Upload, Users } from 'lucide-react';
import { api, uploadImageToCloudinary } from '../lib/api';
import { optimizeCloudinaryUrl } from '../lib/cloudinary';
import { formatDobGujarati } from '../lib/gujarati';

const MONTHS = [
  ['01', '01 - Jan'], ['02', '02 - Feb'], ['03', '03 - Mar'], ['04', '04 - Apr'],
  ['05', '05 - May'], ['06', '06 - Jun'], ['07', '07 - Jul'], ['08', '08 - Aug'],
  ['09', '09 - Sep'], ['10', '10 - Oct'], ['11', '11 - Nov'], ['12', '12 - Dec'],
];
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
import { usePersistedState } from '../lib/usePersistedState';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import ImageCropModal from '../components/ImageCropModal';
import { ListSkeleton } from '../components/Skeleton';

const PAGE_SIZE = 10;

const EMPTY_GUEST = {
  name_gujarati: '',
  name_english: '',
  role_gujarati: 'અતિથિ વિશેષ',
  dob: '',
  photo_url: '',
};

function getBirthdayStatus(dobStr) {
  if (!dobStr) return null;
  const parts = String(dobStr).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [, month, day] = parts;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), month - 1, day);
  if (next < today) {
    next = new Date(now.getFullYear() + 1, month - 1, day);
  }
  const diffDays = Math.round((next - today) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return { label: '🎂 TODAY', tone: 'bg-pink-500/25 text-pink-200 border-pink-400/40' };
  if (diffDays === 1) return { label: '⏳ TOMORROW', tone: 'bg-gold-400/25 text-gold-200 border-gold-400/40' };
  if (diffDays <= 30) return { label: `In ${diffDays}d`, tone: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' };
  return { label: `In ${diffDays}d`, tone: 'bg-white/10 text-amber-100/70 border-white/10' };
}

export default function Guests() {
  const [guests, setGuests] = useState(() => api.getCached('/api/guests') || []);
  const [search, setSearch] = usePersistedState('dcr_guests_search', '');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(() => !api.getCached('/api/guests'));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  // Persisted draft for "Add Guest" so work is never lost on tab/page change or refresh
  const [draftForm, setDraftForm] = usePersistedState('dcr_draft_guest_form', EMPTY_GUEST);
  const [editForm, setEditForm] = useState(EMPTY_GUEST);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cropFile, setCropFile] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const activeForm = editing ? editForm : draftForm;
  const updateForm = (updater) => {
    if (editing) {
      setEditForm((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    } else {
      setDraftForm((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    }
  };

  const hasDraft = Boolean(
    !editing &&
      (draftForm.name_gujarati?.trim() ||
        draftForm.name_english?.trim() ||
        draftForm.dob ||
        draftForm.photo_url)
  );

  const loadGuests = async (forceRefresh = false) => {
    try {
      const data = await api.get('/api/guests', { skipCache: forceRefresh });
      setGuests(data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load guests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGuests();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (guest) => {
    setEditing(guest);
    setEditForm({
      name_gujarati: guest.name_gujarati || '',
      name_english: guest.name_english || '',
      role_gujarati: guest.role_gujarati || 'અતિથિ વિશેષ',
      dob: guest.dob || '',
      photo_url: guest.photo_url || '',
    });
    setModalOpen(true);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCropFile(file);
    e.target.value = '';
  };

  const handleOpenExistingPhotoInCropper = async () => {
    if (!activeForm.photo_url) return;
    setUploading(true);
    try {
      const url = activeForm.photo_url.split('?')[0];
      const resp = await fetch(url, { mode: 'cors' });
      if (!resp.ok) throw new Error('Could not load existing image.');
      const blob = await resp.blob();
      const mime = blob.type || 'image/png';
      const ext = mime.includes('png') ? 'png' : 'jpg';
      const existingFile = new File([blob], `existing-guest.${ext}`, { type: mime });
      setCropFile(existingFile);
    } catch (err) {
      toast.error(err.message || 'Could not open existing photo for BG removal.');
    } finally {
      setUploading(false);
    }
  };

  const handleCroppedConfirm = async (croppedFile) => {
    setUploading(true);
    try {
      // Overwrite existing guest image in Cloudinary when editing so old images don't pile up
      const overwriteId = editing ? `guest_${editing.id}` : null;
      const res = await uploadImageToCloudinary(croppedFile, 'guests', overwriteId);
      // Cache-bust query so browser immediately displays overwritten image
      const freshUrl = overwriteId ? `${res.url}?v=${Date.now()}` : res.url;
      updateForm((prev) => ({ ...prev, photo_url: freshUrl }));
      setCropFile(null);
      toast.success(overwriteId ? 'Guest photo updated & overwritten!' : '3:4 HD photo cropped & uploaded!');
    } catch (err) {
      toast.error(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeForm.name_gujarati.trim() || !activeForm.name_english.trim()) {
      toast.error('Both Gujarati and English names are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...activeForm,
        dob: activeForm.dob || null,
      };
      if (editing) {
        await api.put(`/api/guests/${editing.id}`, payload);
        toast.success('Guest updated!');
      } else {
        await api.post('/api/guests', payload);
        setDraftForm(EMPTY_GUEST);
        toast.success('Guest added to archive!');
      }
      setModalOpen(false);
      loadGuests(true);
    } catch (err) {
      toast.error(err.message || 'Failed to save guest.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (guest) => {
    if (!window.confirm(`Delete ${guest.name_gujarati} and their associated visits/posters?`)) return;
    try {
      await api.delete(`/api/guests/${guest.id}`);
      toast.success('Guest deleted.');
      loadGuests(true);
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return guests;
    return guests.filter(
      (g) =>
        g.name_gujarati?.toLowerCase().includes(q) ||
        g.name_english?.toLowerCase().includes(q) ||
        g.role_gujarati?.toLowerCase().includes(q)
    );
  }, [guests, search]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedGuests = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-gold-200 flex items-center gap-2">
            <Users className="w-6 h-6" /> Celebrity Guest Master Archive
          </h1>
          <p className="text-sm text-amber-100/70">
            Store both Gujarati &amp; English names for accurate AI birthday wishes.
          </p>
        </div>
        <button onClick={openCreate} className="btn-gold">
          <Plus className="w-4 h-4" />
          {hasDraft ? 'Resume Add Guest Draft' : 'Add Guest'}
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-md w-full">
          <Search className="w-4 h-4 text-gold-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Gujarati or English name..."
            className="input-field pl-10 text-sm"
          />
        </div>
        <span className="text-xs text-amber-100/65">
          Total: <strong className="text-gold-200">{filtered.length}</strong> guest(s)
        </span>
      </div>

      {loading ? (
        <ListSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <div className="glass-card p-10 text-center text-amber-100/65">
          No guests found. Click &ldquo;Add Guest&rdquo; to create your first entry.
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {paginatedGuests.map((g) => {
              const bdayStatus = getBirthdayStatus(g.dob);
              const isOpen = expandedId === g.id;
              return (
                <div
                  key={g.id}
                  className={`glass-panel overflow-hidden transition-all ${
                    isOpen ? 'border-gold-400/45 bg-[#26060b]/90' : 'hover:border-gold-400/30'
                  }`}
                >
                  {/* Compact Row (no image loaded until expanded!) */}
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : g.id)}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-3">
                      <span className="font-bold text-sm text-amber-50 truncate">{g.name_gujarati}</span>
                      <span className="text-xs text-amber-100/60 truncate">{g.name_english}</span>
                      <span className="hidden md:inline text-xs text-gold-300/80 truncate">{g.role_gujarati}</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-amber-100/70">
                        <Cake className="w-3 h-3 text-gold-300/80" />
                        {g.dob ? formatDobGujarati(g.dob) : '—'}
                      </span>
                      {bdayStatus && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${bdayStatus.tone}`}>
                          {bdayStatus.label}
                        </span>
                      )}
                      <ChevronDown
                        className={`w-4 h-4 text-gold-300/75 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </div>
                  </button>

                  {/* Expanded Drawer: Reveals 3:4 Photo + Actions */}
                  {isOpen && (
                    <div className="px-4 pb-3.5 pt-2 border-t border-gold-400/15 flex flex-wrap items-center gap-4">
                      {g.photo_url ? (
                        <img
                          src={optimizeCloudinaryUrl(g.photo_url, 240)}
                          alt={g.name_english}
                          className="w-16 aspect-[3/4] rounded-xl object-cover border-2 border-gold-400/40 shrink-0"
                        />
                      ) : (
                        <div className="w-16 aspect-[3/4] rounded-xl bg-gold-400/15 border border-gold-400/30 flex items-center justify-center text-gold-300 text-xl font-bold shrink-0">
                          {(g.name_english || 'G')[0]}
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1 text-xs">
                        <p className="text-gold-300 font-semibold">{g.role_gujarati}</p>
                        <p className="text-amber-100/75 flex items-center gap-1.5">
                          <Cake className="w-3.5 h-3.5 text-gold-300/80" />
                          Birthday: {g.dob ? formatDobGujarati(g.dob) : 'DOB not set'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(g)}
                          className="btn-outline text-xs py-1.5 px-3"
                        >
                          <Edit2 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(g)}
                          className="btn-danger text-xs py-1.5 px-3"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <Pagination
            page={safePage}
            pageSize={PAGE_SIZE}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Guest' : 'Add Celebrity Guest'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Top Centered Photo Upload Card */}
          <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-black/30 border border-gold-400/20">
            {activeForm.photo_url ? (
              <img
                src={activeForm.photo_url}
                alt="Preview"
                className="w-24 aspect-[3/4] rounded-xl object-cover border-2 border-gold-400/50 shadow-lg shrink-0"
              />
            ) : (
              <div className="w-24 aspect-[3/4] rounded-xl bg-black/40 border-2 border-dashed border-gold-400/30 flex flex-col items-center justify-center text-xs text-gold-300/60 shrink-0">
                <Upload className="w-5 h-5 mb-1 opacity-70" />
                3:4 Photo
              </div>
            )}
            <div className="flex-1 text-center sm:text-left space-y-2">
              <p className="text-sm font-semibold text-amber-50">Guest Portrait Photo</p>
              <p className="text-[11px] text-amber-100/60">
                JPEG, PNG, or WebP (max 5 MB). Saved securely.
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <label className="btn-outline text-xs py-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Uploading...' : activeForm.photo_url ? 'Change Photo' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handlePhotoUpload}
                    disabled={uploading}
                  />
                </label>
                {activeForm.photo_url && (
                  <>
                    <button
                      type="button"
                      onClick={handleOpenExistingPhotoInCropper}
                      disabled={uploading}
                      className="btn-gold text-xs py-2"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Remove BG / Crop
                    </button>
                    <button
                      type="button"
                      onClick={() => updateForm((prev) => ({ ...prev, photo_url: '' }))}
                      className="btn-danger text-xs py-2"
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Balanced 2-Column Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Name (Gujarati) *</label>
              <input
                required
                value={activeForm.name_gujarati}
                onChange={(e) => updateForm({ ...activeForm, name_gujarati: e.target.value })}
                placeholder="e.g. કિંજલ દવે"
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-text">Name (English — for AI Search) *</label>
              <input
                required
                value={activeForm.name_english}
                onChange={(e) => updateForm({ ...activeForm, name_english: e.target.value })}
                placeholder="e.g. Kinjal Dave"
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-text">Role / Designation (Gujarati)</label>
              <input
                value={activeForm.role_gujarati}
                onChange={(e) => updateForm({ ...activeForm, role_gujarati: e.target.value })}
                placeholder="e.g. સુપ્રસિદ્ધ લોકગાયિકા"
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-text">Birthday (DD-MM)</label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={activeForm.dob ? String(activeForm.dob).slice(8, 10) : ''}
                  onChange={(e) => {
                    const dd = e.target.value;
                    const mm = activeForm.dob ? String(activeForm.dob).slice(5, 7) : '';
                    updateForm({
                      ...activeForm,
                      dob: dd && mm ? `2000-${mm}-${dd}` : dd ? `2000-01-${dd}` : '',
                    });
                  }}
                  className="input-field text-sm"
                >
                  <option value="" className="bg-maroon-900">Day (DD)</option>
                  {DAYS.map((d) => (
                    <option key={d} value={d} className="bg-maroon-900">{d}</option>
                  ))}
                </select>
                <select
                  value={activeForm.dob ? String(activeForm.dob).slice(5, 7) : ''}
                  onChange={(e) => {
                    const mm = e.target.value;
                    const dd = activeForm.dob ? String(activeForm.dob).slice(8, 10) : '';
                    updateForm({
                      ...activeForm,
                      dob: mm && dd ? `2000-${mm}-${dd}` : mm ? `2000-${mm}-01` : '',
                    });
                  }}
                  className="input-field text-sm"
                >
                  <option value="" className="bg-maroon-900">Month (MM)</option>
                  {MONTHS.map(([val, label]) => (
                    <option key={val} value={val} className="bg-maroon-900">{label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gold-400/15">
            {!editing ? (
              <button
                type="button"
                onClick={() => {
                  setDraftForm(EMPTY_GUEST);
                  toast('Draft cleared.');
                }}
                className="text-xs text-amber-100/65 hover:text-gold-200 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Clear Draft
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-outline">
                Close
              </button>
              <button type="submit" disabled={saving || uploading} className="btn-gold">
                {saving ? 'Saving...' : editing ? 'Update Guest' : 'Save Guest'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ImageCropModal
        open={Boolean(cropFile)}
        file={cropFile}
        onCancel={() => setCropFile(null)}
        onConfirm={handleCroppedConfirm}
      />
    </div>
  );
}
