import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Cake, Edit2, Plus, Search, Trash2, Upload, Users } from 'lucide-react';
import { api, uploadImageToCloudinary } from '../lib/api';
import { formatDateGujarati } from '../lib/gujarati';
import Modal from '../components/Modal';

const EMPTY_GUEST = {
  name_gujarati: '',
  name_english: '',
  role_gujarati: 'અતિથિ વિશેષ',
  dob: '',
  photo_url: '',
};

export default function Guests() {
  const [guests, setGuests] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_GUEST);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadGuests = async () => {
    try {
      const data = await api.get('/api/guests');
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
    setForm(EMPTY_GUEST);
    setModalOpen(true);
  };

  const openEdit = (guest) => {
    setEditing(guest);
    setForm({
      name_gujarati: guest.name_gujarati || '',
      name_english: guest.name_english || '',
      role_gujarati: guest.role_gujarati || 'અતિથિ વિશેષ',
      dob: guest.dob || '',
      photo_url: guest.photo_url || '',
    });
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadImageToCloudinary(file, 'guests');
      setForm((prev) => ({ ...prev, photo_url: res.url }));
      toast.success('Guest photo uploaded to Cloudinary!');
    } catch (err) {
      toast.error(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name_gujarati.trim() || !form.name_english.trim()) {
      toast.error('Both Gujarati and English names are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        dob: form.dob || null,
      };
      if (editing) {
        await api.put(`/api/guests/${editing.id}`, payload);
        toast.success('Guest updated!');
      } else {
        await api.post('/api/guests', payload);
        toast.success('Guest added to archive!');
      }
      setModalOpen(false);
      loadGuests();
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
      loadGuests();
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    }
  };

  const filtered = guests.filter((g) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      g.name_gujarati?.toLowerCase().includes(q) ||
      g.name_english?.toLowerCase().includes(q) ||
      g.role_gujarati?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-gold-200 flex items-center gap-2">
            <Users className="w-6 h-6" /> Celebrity Guest Master Archive
          </h1>
          <p className="text-sm text-amber-100/70">
            Store both Gujarati & English names so Gemini Search grounding finds accurate songs/movies.
          </p>
        </div>
        <button onClick={openCreate} className="btn-gold">
          <Plus className="w-4 h-4" /> Add Guest
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-gold-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Gujarati or English name..."
          className="input-field pl-10 text-sm"
        />
      </div>

      {loading ? (
        <div className="py-12 text-center text-amber-100/60">Loading guest archive...</div>
      ) : filtered.length === 0 ? (
        <div className="glass-card p-10 text-center text-amber-100/65">
          No guests found. Click &ldquo;Add Guest&rdquo; to create your first entry.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((g) => (
            <div key={g.id} className="glass-panel p-4 flex flex-col gap-3">
              <div className="flex items-center gap-3.5">
                {g.photo_url ? (
                  <img
                    src={g.photo_url}
                    alt={g.name_english}
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-gold-400/40 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-gold-400/15 border border-gold-400/30 flex items-center justify-center text-gold-300 text-xl font-bold shrink-0">
                    {(g.name_english || 'G')[0]}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-base text-amber-50 truncate">{g.name_gujarati}</p>
                  <p className="text-xs text-amber-100/65 truncate">{g.name_english}</p>
                  <p className="text-xs text-gold-300/90 mt-0.5 truncate">{g.role_gujarati}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gold-400/10 text-xs">
                <span className="text-amber-100/70 flex items-center gap-1.5">
                  <Cake className="w-3.5 h-3.5 text-gold-300/80" />
                  {g.dob ? formatDateGujarati(g.dob) : 'DOB not set'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => openEdit(g)} className="p-1.5 rounded-lg hover:bg-white/10 text-gold-200">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDelete(g)} className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-300">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Guest' : 'Add Celebrity Guest'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-4">
            {form.photo_url ? (
              <img
                src={form.photo_url}
                alt="Preview"
                className="w-16 h-16 rounded-2xl object-cover border border-gold-400/40"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-black/40 border border-dashed border-gold-400/30 flex items-center justify-center text-xs text-gold-300/60">
                Photo
              </div>
            )}
            <label className="btn-outline text-xs cursor-pointer">
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Upload Photo (Cloudinary)'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handlePhotoUpload}
                disabled={uploading}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-text">Name (Gujarati) *</label>
              <input
                required
                value={form.name_gujarati}
                onChange={(e) => setForm({ ...form, name_gujarati: e.target.value })}
                placeholder="e.g. કિંજલ દવે"
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-text">Name (English — for AI Search) *</label>
              <input
                required
                value={form.name_english}
                onChange={(e) => setForm({ ...form, name_english: e.target.value })}
                placeholder="e.g. Kinjal Dave"
                className="input-field text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-text">Role / Designation (Gujarati)</label>
              <input
                value={form.role_gujarati}
                onChange={(e) => setForm({ ...form, role_gujarati: e.target.value })}
                placeholder="e.g. સુપ્રસિદ્ધ લોકગાયિકા"
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-text">Date of Birth</label>
              <input
                type="date"
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="input-field text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-gold">
              {saving ? 'Saving...' : editing ? 'Update Guest' : 'Save Guest'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
