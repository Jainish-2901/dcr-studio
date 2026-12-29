import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CalendarHeart, Edit3, Plus, RotateCcw, Send, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { optimizeCloudinaryUrl } from '../lib/cloudinary';
import { AARTI_SLOTS, formatDateGujarati, formatTimeGujarati } from '../lib/gujarati';
import { usePersistedState } from '../lib/usePersistedState';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';

const PAGE_SIZE = 10;

const createEmptyVisit = () => ({
  guest_id: '',
  festival_year: new Date().getFullYear(),
  visit_date: new Date().toISOString().slice(0, 10),
  visit_time: '21:30',
  aarti_slot: 'સંધ્યા આરતી',
  auto_generate_and_send: true,
  send_telegram: true,
});

export default function Visits() {
  const [visits, setVisits] = useState([]);
  const [guests, setGuests] = useState([]);
  const [selectedYear, setSelectedYear] = usePersistedState('dcr_visits_year', 'all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [renderingId, setRenderingId] = useState(null);

  const [form, setForm] = usePersistedState('dcr_draft_visit_form', createEmptyVisit());

  const loadData = async () => {
    try {
      const [v, g] = await Promise.all([api.get('/api/visits'), api.get('/api/guests')]);
      setVisits(v || []);
      setGuests(g || []);
      if (g?.length && !form.guest_id) {
        setForm((prev) => ({ ...prev, guest_id: g[0].id }));
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load visits.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set(visits.map((v) => String(v.festival_year || 2026)));
    years.add(String(new Date().getFullYear()));
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [visits]);

  const filteredVisits = useMemo(() => {
    if (selectedYear === 'all') return visits;
    return visits.filter((v) => String(v.festival_year) === String(selectedYear));
  }, [visits, selectedYear]);

  useEffect(() => {
    setPage(1);
  }, [selectedYear]);

  const totalPages = Math.max(1, Math.ceil(filteredVisits.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedVisits = filteredVisits.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.guest_id) {
      toast.error('Please select a guest first.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.post('/api/visits', form);
      if (form.auto_generate_and_send) {
        toast.success(
          created.telegram_sent
            ? 'HD 1080×1920 poster rendered, saved & sent to Telegram!'
            : 'HD poster rendered & saved to Cloudinary!'
        );
      } else {
        toast.success('Visit created! Open in Editor to customize.');
      }
      setForm({ ...createEmptyVisit(), guest_id: guests[0]?.id || '' });
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Could not create visit story.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickRenderSend = async (visit) => {
    setRenderingId(visit.id);
    try {
      const res = await api.post(`/api/visits/${visit.id}/render`, { send_telegram: true });
      toast.success(res.telegram_sent ? 'Rendered & sent to Telegram!' : 'Rendered & overwritten in Cloudinary!');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Render failed.');
    } finally {
      setRenderingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this visit story?')) return;
    try {
      await api.delete(`/api/visits/${id}`);
      toast.success('Visit deleted.');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-gold-200 flex items-center gap-2">
            <CalendarHeart className="w-6 h-6" /> Event Visit Stories (અતિથિ વિશેષ)
          </h1>
          <p className="text-sm text-amber-100/70">
            Auto-converts date/time to Gujarati numerals, renders via Playwright, and sends to Telegram.
          </p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-gold">
          <Plus className="w-4 h-4" /> New Visit Story
        </button>
      </div>

      {/* Year Toggle Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-black/40 border border-gold-400/20 gap-1">
          <button
            type="button"
            onClick={() => setSelectedYear('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              selectedYear === 'all'
                ? 'bg-gradient-to-r from-gold-300 to-gold-500 text-maroon-950 shadow'
                : 'text-amber-100/75 hover:text-gold-200'
            }`}
          >
            All Years ({visits.length})
          </button>
          {availableYears.map((yr) => {
            const count = visits.filter((v) => String(v.festival_year) === yr).length;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  String(selectedYear) === yr
                    ? 'bg-gradient-to-r from-gold-300 to-gold-500 text-maroon-950 shadow'
                    : 'text-amber-100/75 hover:text-gold-200'
                }`}
              >
                {yr} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-amber-100/60">Loading visit stories...</div>
      ) : filteredVisits.length === 0 ? (
        <div className="glass-card p-10 text-center text-amber-100/65">
          No visit stories found for {selectedYear === 'all' ? 'any year' : selectedYear}.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedVisits.map((v) => (
              <div key={v.id} className="glass-panel p-4 flex flex-col gap-3 hover:border-gold-400/35 transition-colors">
                <div className="flex gap-3.5">
                  {v.generated_poster_url ? (
                    <a href={v.generated_poster_url} target="_blank" rel="noreferrer" className="shrink-0">
                      <img
                        src={optimizeCloudinaryUrl(v.generated_poster_url, 320)}
                        alt="Visit poster"
                        loading="lazy"
                        className="w-20 h-36 rounded-xl object-cover border border-gold-400/35"
                      />
                    </a>
                  ) : (
                    <div className="w-20 h-36 rounded-xl bg-black/40 border border-dashed border-gold-400/30 flex items-center justify-center text-xs text-gold-300/60 shrink-0">
                      Draft
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-amber-50 truncate">
                        {v.guests?.name_gujarati || 'Guest'}
                      </p>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gold-400/15 text-gold-300 border border-gold-400/30 shrink-0">
                        {v.festival_year}
                      </span>
                    </div>
                    <p className="text-xs text-gold-300">{v.aarti_slot}</p>
                    <p className="text-xs text-amber-100/75">{formatDateGujarati(v.visit_date)}</p>
                    <p className="text-xs text-amber-100/75">{formatTimeGujarati(v.visit_time)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-gold-400/10">
                  <Link to={`/visits/${v.id}/edit`} className="btn-outline text-xs py-1.5 flex-1">
                    <Edit3 className="w-3.5 h-3.5" /> Open in Editor
                  </Link>
                  <button
                    onClick={() => handleQuickRenderSend(v)}
                    disabled={renderingId === v.id}
                    className="btn-gold text-xs py-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {renderingId === v.id ? 'Rendering...' : 'Send'}
                  </button>
                  <button
                    onClick={() => handleDelete(v.id)}
                    className="btn-danger text-xs py-1.5 px-2.5"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <Pagination
            page={safePage}
            pageSize={PAGE_SIZE}
            totalItems={filteredVisits.length}
            onPageChange={setPage}
          />
        </>
      )}

      <Modal open={modalOpen} title="Create Event Visit Story" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label-text">Select Guest</label>
            <select
              required
              value={form.guest_id}
              onChange={(e) => setForm({ ...form, guest_id: e.target.value })}
              className="input-field text-sm"
            >
              <option value="" className="bg-maroon-900">Choose guest...</option>
              {guests.map((g) => (
                <option key={g.id} value={g.id} className="bg-maroon-900">
                  {g.name_gujarati} ({g.name_english})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Visit Date</label>
              <input
                type="date"
                required
                value={form.visit_date}
                onChange={(e) => setForm({ ...form, visit_date: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-text">Visit Time</label>
              <input
                type="time"
                required
                value={form.visit_time}
                onChange={(e) => setForm({ ...form, visit_time: e.target.value })}
                className="input-field text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Aarti Slot</label>
              <select
                value={form.aarti_slot}
                onChange={(e) => setForm({ ...form, aarti_slot: e.target.value })}
                className="input-field text-sm"
              >
                {AARTI_SLOTS.map((slot) => (
                  <option key={slot} value={slot} className="bg-maroon-900">
                    {slot}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Festival Year</label>
              <input
                type="number"
                value={form.festival_year}
                onChange={(e) => setForm({ ...form, festival_year: Number(e.target.value) })}
                className="input-field text-sm"
              />
            </div>
          </div>

          <div className="glass-panel p-3 text-xs text-gold-200">
            Gujarati Preview: <strong>{form.aarti_slot}</strong> •{' '}
            <strong>{formatDateGujarati(form.visit_date)}</strong> •{' '}
            <strong>{formatTimeGujarati(form.visit_time)}</strong>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-amber-100/90 cursor-pointer">
            <input
              type="checkbox"
              checked={form.auto_generate_and_send}
              onChange={(e) => setForm({ ...form, auto_generate_and_send: e.target.checked })}
              className="rounded accent-gold-400 w-4 h-4"
            />
            <span>Auto-Generate 1080×1920 PNG &amp; Send to Telegram Bot</span>
          </label>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-gold-400/15">
            <button
              type="button"
              onClick={() => setForm({ ...createEmptyVisit(), guest_id: guests[0]?.id || '' })}
              className="text-xs text-amber-100/65 hover:text-gold-200 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Draft
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-outline">
                Close
              </button>
              <button type="submit" disabled={submitting} className="btn-gold">
                {submitting
                  ? form.auto_generate_and_send
                    ? 'Rendering & Sending...'
                    : 'Creating...'
                  : form.auto_generate_and_send
                  ? 'Generate & Send'
                  : 'Create Draft'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
