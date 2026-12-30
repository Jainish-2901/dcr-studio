import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowUpDown, CalendarDays, CalendarHeart, ChevronDown, Download, Edit2, Edit3, ExternalLink, FileSpreadsheet, FileText, List, Plus, RotateCcw, Search, Send, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { getCloudinaryDownloadUrl, optimizeCloudinaryUrl } from '../lib/cloudinary';
import { AARTI_SLOTS, formatDateGujarati, formatTimeGujarati } from '../lib/gujarati';
import { usePersistedState } from '../lib/usePersistedState';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import YearPicker from '../components/YearPicker';
import { ListSkeleton } from '../components/Skeleton';

const PAGE_SIZE = 10;

const HOURS_12 = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTES_LIST = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function to12HourParts(time24) {
  const [hhStr = '21', mmStr = '30'] = String(time24 || '21:30').split(':');
  const h24 = Number(hhStr) || 0;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    hour: String(h12).padStart(2, '0'),
    minute: String(mmStr).slice(0, 2).padStart(2, '0'),
    period,
  };
}

function to24HourString(hour12, minute, period) {
  let h = Number(hour12) % 12;
  if (period === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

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
  const [visits, setVisits] = useState(() => api.getCached('/api/visits') || []);
  const [guests, setGuests] = useState(() => api.getCached('/api/guests') || []);
  const [selectedYear, setSelectedYear] = usePersistedState(
    'dcr_visits_year',
    String(new Date().getFullYear())
  );
  const [sortOrder, setSortOrder] = usePersistedState('dcr_visits_sort', 'desc'); // 'desc' | 'asc'
  const [viewMode, setViewMode] = usePersistedState('dcr_visits_view', 'list'); // 'list' | 'calendar'
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(() => !api.getCached('/api/visits'));
  const [modalOpen, setModalOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState(null);
  const [editForm, setEditForm] = useState(createEmptyVisit());
  const [guestSearch, setGuestSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [renderingId, setRenderingId] = useState(null);
  const [batchProgress, setBatchProgress] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const [form, setForm] = usePersistedState('dcr_draft_visit_form', createEmptyVisit());
  const activeForm = editingVisit ? editForm : form;
  const setActiveForm = (next) => {
    if (editingVisit) setEditForm(next);
    else setForm(next);
  };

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

  const filteredGuestsForSelect = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    if (!q) return guests;
    return guests.filter(
      (g) =>
        g.name_gujarati?.toLowerCase().includes(q) ||
        g.name_english?.toLowerCase().includes(q) ||
        g.role_gujarati?.toLowerCase().includes(q)
    );
  }, [guests, guestSearch]);

  const filteredVisits = useMemo(() => {
    const base =
      selectedYear === 'all'
        ? [...visits]
        : visits.filter((v) => String(v.festival_year) === String(selectedYear));

    base.sort((a, b) => {
      const dateA = `${a.visit_date || ''} ${a.visit_time || ''}`;
      const dateB = `${b.visit_date || ''} ${b.visit_time || ''}`;
      return sortOrder === 'asc' ? dateA.localeCompare(dateB) : dateB.localeCompare(dateA);
    });
    return base;
  }, [visits, selectedYear, sortOrder]);

  const getSortedForExport = () => {
    const list = [...filteredVisits];
    list.sort((a, b) => {
      const dateA = `${a.visit_date || ''} ${a.visit_time || ''}`;
      const dateB = `${b.visit_date || ''} ${b.visit_time || ''}`;
      return dateA.localeCompare(dateB); // Always Old -> New for reports
    });
    return list;
  };

  const handleExportExcel = () => {
    const exportList = getSortedForExport();
    if (!exportList.length) {
      toast.error('No visits to export.');
      return;
    }
    const headers = [
      'Sr No',
      'Festival Year',
      'Date',
      'Time',
      'Aarti Slot',
      'Guest Name (Gujarati)',
      'Guest Name (English)',
      'Role (Gujarati)',
    ];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = exportList.map((v, i) => [
      i + 1,
      v.festival_year || '',
      formatDateGujarati(v.visit_date),
      formatTimeGujarati(v.visit_time),
      v.aarti_slot || '',
      v.guests?.name_gujarati || '',
      v.guests?.name_english || '',
      v.guests?.role_gujarati || '',
    ]);
    // UTF-8 BOM ensures Excel opens Gujarati script cleanly without garbled text
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dcr-visits-${selectedYear}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Exported visit list (Old → New) for Excel!');
  };

  const handleExportPdf = () => {
    const exportList = getSortedForExport();
    if (!exportList.length) {
      toast.error('No visits to export.');
      return;
    }
    const esc = (s) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const logoUrl = `${window.location.origin}/assets/dcr-logo.png`;
    const rowsHtml = exportList
      .map(
        (v, i) => `
        <tr>
          <td style="text-align:center;">${i + 1}</td>
          <td style="white-space:nowrap;">${esc(formatDateGujarati(v.visit_date))}</td>
          <td style="white-space:nowrap;">${esc(formatTimeGujarati(v.visit_time))}</td>
          <td>${esc(v.aarti_slot)}</td>
          <td><strong>${esc(v.guests?.name_gujarati || '')}</strong><br/><span style="color:#555;font-size:10px;">${esc(v.guests?.name_english || '')}</span></td>
          <td>${esc(v.guests?.role_gujarati || '')}</td>
        </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="gu">
<head>
  <meta charset="UTF-8" />
  <title>DCR Studio — Visit List (${esc(selectedYear)})</title>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Noto Sans Gujarati', sans-serif; margin: 0; padding: 12px; color: #1f0a0d; background: #fff; }
    .header { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid #5c101c; padding-bottom: 10px; margin-bottom: 14px; }
    .logo { width: 58px; height: 58px; object-fit: contain; }
    .title-wrap h1 { margin: 0; color: #5c101c; font-size: 19px; line-height: 1.25; }
    .title-wrap p { margin: 3px 0 0; color: #555; font-size: 11px; }
    .print-btn { margin-left: auto; padding: 7px 14px; background: #3b0912; color: #ffe08a; border: none; border-radius: 8px; cursor: pointer; font-weight: bold; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 11.5px; }
    th, td { border: 1px solid #c9ad7c; padding: 6px 8px; text-align: left; vertical-align: middle; word-wrap: break-word; }
    th { background: #3b0912; color: #ffe08a; font-weight: 700; font-size: 11px; }
    tr:nth-child(even) { background: #faf5ec; }
    tr { page-break-inside: avoid; }
    @media print { .print-btn { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <img src="${logoUrl}" class="logo" alt="DCR Logo" />
    <div class="title-wrap">
      <h1>ડબગરવાડ ચા રાજા — અતિથિ વિશેષ યાદી (${esc(selectedYear === 'all' ? 'All Years' : selectedYear)})</h1>
      <p>શ્રી ડબગર યુવક મિત્ર મંડળ સાર્વજનિક ગણેશમહોત્સવ, અમદાવાદ • કુલ અતિથિ: ${exportList.length} • Date: Old → New</p>
    </div>
    <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
  </div>
  <table>
    <colgroup>
      <col style="width: 7%;" />
      <col style="width: 15%;" />
      <col style="width: 16%;" />
      <col style="width: 16%;" />
      <col style="width: 28%;" />
      <col style="width: 18%;" />
    </colgroup>
    <thead>
      <tr>
        <th style="text-align:center;">#</th>
        <th>તારીખ</th>
        <th>સમય</th>
        <th>આરતી</th>
        <th>અતિથિ નામ</th>
        <th>પરિચય</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;

    const win = window.open('', '_blank');
    if (!win) {
      toast.error('Please allow pop-ups to export PDF.');
      return;
    }
    win.document.write(html);
    win.document.close();
    win.focus();
  };

  useEffect(() => {
    setPage(1);
  }, [selectedYear]);

  const pendingDrafts = useMemo(
    () => filteredVisits.filter((v) => !v.generated_poster_url),
    [filteredVisits]
  );

  const groupedByDate = useMemo(() => {
    const map = new Map();
    for (const v of filteredVisits) {
      const d = v.visit_date || 'Unknown';
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(v);
    }
    const entries = Array.from(map.entries());
    entries.sort(([da], [db]) => (sortOrder === 'asc' ? da.localeCompare(db) : db.localeCompare(da)));
    return entries;
  }, [filteredVisits, sortOrder]);

  const openCreateModalForSlot = (dateIso, slot) => {
    setEditingVisit(null);
    setGuestSearch('');
    setForm((prev) => ({
      ...prev,
      visit_date: dateIso,
      aarti_slot: slot,
      festival_year: Number(dateIso.slice(0, 4)) || prev.festival_year,
    }));
    setModalOpen(true);
  };

  const handleBatchGeneratePending = async () => {
    if (!pendingDrafts.length || batchProgress) return;
    if (
      !window.confirm(
        `Generate HD posters for all ${pendingDrafts.length} pending Draft visit(s) and send to Telegram?`
      )
    ) {
      return;
    }

    let okCount = 0;
    setBatchProgress({ done: 0, total: pendingDrafts.length });
    for (let i = 0; i < pendingDrafts.length; i++) {
      const v = pendingDrafts[i];
      setBatchProgress({ done: i + 1, total: pendingDrafts.length });
      try {
        await api.post(`/api/visits/${v.id}/render`, { send_telegram: true });
        okCount += 1;
      } catch {
        // Continue remaining queue even if one fails
      }
    }
    setBatchProgress(null);
    toast.success(`Batch finished: ${okCount}/${pendingDrafts.length} posters generated!`);
    loadData();
  };
  const totalPages = Math.max(1, Math.ceil(filteredVisits.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedVisits = filteredVisits.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openCreateModal = () => {
    setEditingVisit(null);
    setModalOpen(true);
  };

  const openEditModal = (visit) => {
    setEditingVisit(visit);
    setEditForm({
      guest_id: visit.guest_id,
      festival_year: visit.festival_year || new Date().getFullYear(),
      visit_date: visit.visit_date || new Date().toISOString().slice(0, 10),
      visit_time: visit.visit_time || '21:30',
      aarti_slot: visit.aarti_slot || 'સંધ્યા આરતી',
      auto_generate_and_send: false,
      send_telegram: false,
    });
    setModalOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!editingVisit && !form.guest_id) {
      toast.error('Please select a guest first.');
      return;
    }
    setSubmitting(true);
    try {
      if (editingVisit) {
        await api.put(`/api/visits/${editingVisit.id}`, {
          festival_year: Number(editForm.festival_year),
          visit_date: editForm.visit_date,
          visit_time: editForm.visit_time,
          aarti_slot: editForm.aarti_slot,
        });
        toast.success('Visit updated!');
        setEditingVisit(null);
        setModalOpen(false);
        loadData();
        return;
      }

      const created = await api.post('/api/visits', form);
      if (form.auto_generate_and_send) {
        if (created.telegram_sent) {
          toast.success('HD 1080×1920 poster rendered, saved & sent to Telegram!');
        } else {
          toast.error('Poster saved, but notification delivery failed.');
        }
      } else {
        toast.success('Visit created! Open in Editor to customize.');
      }
      setForm({ ...createEmptyVisit(), guest_id: guests[0]?.id || '' });
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Could not save visit story.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickRenderSend = async (visit) => {
    setRenderingId(visit.id);
    try {
      const res = await api.post(`/api/visits/${visit.id}/render`, { send_telegram: true });
      if (res.telegram_sent) {
        toast.success('Rendered & sent to Telegram!');
      } else {
        toast.error('Poster saved, but notification delivery failed.');
      }
      loadData();
    } catch (err) {
      toast.error(err.message || 'Render failed.');
    } finally {
      setRenderingId(null);
    }
  };

  const handleDeletePosterOnly = async (visit) => {
    if (!window.confirm('Delete the generated poster image and revert this visit back to Draft?')) return;
    try {
      await api.delete(`/api/visits/${visit.id}/poster`);
      toast.success('Poster deleted. Status reverted to Draft!');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Could not delete poster.');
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
            Auto-converts date/time to Gujarati numerals and generates ready-to-share HD posters.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pendingDrafts.length > 0 && (
            <button
              type="button"
              onClick={handleBatchGeneratePending}
              disabled={Boolean(batchProgress)}
              className="btn-outline text-xs sm:text-sm"
              title="Sequentially generate all Draft visit posters and send to Telegram"
            >
              <Sparkles className={`w-4 h-4 ${batchProgress ? 'animate-spin' : ''}`} />
              {batchProgress
                ? `Generating ${batchProgress.done}/${batchProgress.total}...`
                : `Generate All Pending (${pendingDrafts.length})`}
            </button>
          )}
          <button onClick={openCreateModal} className="btn-gold">
            <Plus className="w-4 h-4" /> New Visit Story
          </button>
        </div>
      </div>

      {/* Right-aligned Calendar Year Selector + Sort + Export (Excel/PDF) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-amber-100/70">
          Showing <strong className="text-gold-200">{filteredVisits.length}</strong> visit story(ies)
          {selectedYear === 'all' ? ' across all years' : ` for ${selectedYear}`}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-xl bg-black/35 border border-gold-400/20">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'list' ? 'bg-gold-400 text-maroon-950' : 'text-amber-100/75 hover:text-gold-200'
              }`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'calendar' ? 'bg-gold-400 text-maroon-950' : 'text-amber-100/75 hover:text-gold-200'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" /> Day-by-Day
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSortOrder((s) => (s === 'desc' ? 'asc' : 'desc'))}
            className="btn-outline text-xs py-2 px-3"
            title="Toggle date sort order"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            {sortOrder === 'asc' ? 'Date: Old → New' : 'Date: New → Old'}
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="btn-outline text-xs py-2 px-3"
            title="Export list to Excel (CSV)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" /> Excel
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="btn-outline text-xs py-2 px-3"
            title="Export printable PDF list"
          >
            <FileText className="w-3.5 h-3.5 text-gold-300" /> PDF
          </button>
          <YearPicker value={selectedYear} onChange={setSelectedYear} allowAll />
        </div>
      </div>

      {loading ? (
        <ListSkeleton rows={6} />
      ) : filteredVisits.length === 0 ? (
        <div className="glass-card p-10 text-center text-amber-100/65">
          No visit stories found for {selectedYear === 'all' ? 'any year' : selectedYear}.
        </div>
      ) : viewMode === 'calendar' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groupedByDate.map(([dateIso, dayVisits], dayIdx) => {
            const bookedSlots = new Set(dayVisits.map((v) => v.aarti_slot));
            const freeSlots = AARTI_SLOTS.slice(0, 3).filter((s) => !bookedSlots.has(s));

            return (
              <div key={dateIso} className="glass-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gold-400/15">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-gold-400/20 text-gold-200 border border-gold-400/35">
                      Day {sortOrder === 'asc' ? dayIdx + 1 : groupedByDate.length - dayIdx}
                    </span>
                    <span className="font-bold text-sm text-amber-50">
                      {formatDateGujarati(dateIso)}
                    </span>
                  </div>
                  <span className="text-[11px] text-amber-100/65">
                    {dayVisits.length} guest(s)
                  </span>
                </div>

                <div className="space-y-2">
                  {dayVisits.map((v) => (
                    <div
                      key={v.id}
                      className="p-2.5 rounded-xl bg-black/30 border border-gold-400/15 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-amber-50 truncate">
                          {v.guests?.name_gujarati || 'Guest'}
                        </p>
                        <p className="text-[11px] text-gold-300/85 truncate">
                          {v.aarti_slot} • {formatTimeGujarati(v.visit_time)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            v.generated_poster_url
                              ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35'
                              : 'bg-white/10 text-amber-100/65 border-white/10'
                          }`}
                        >
                          {v.generated_poster_url ? 'Ready' : 'Draft'}
                        </span>
                        <Link to={`/visits/${v.id}/edit`} className="btn-outline text-[11px] py-1 px-2">
                          <Edit3 className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>

                {freeSlots.length > 0 && (
                  <div className="pt-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-amber-100/50 mr-1">
                      Free slots:
                    </span>
                    {freeSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => openCreateModalForSlot(dateIso, slot)}
                        className="text-[11px] px-2.5 py-1 rounded-lg border border-dashed border-gold-400/30 text-gold-200/85 hover:bg-gold-400/15 transition"
                      >
                        + {slot}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {paginatedVisits.map((v) => {
              const isOpen = expandedId === v.id;
              return (
                <div
                  key={v.id}
                  className={`glass-panel overflow-hidden transition-all ${
                    isOpen ? 'border-gold-400/45 bg-[#26060b]/90' : 'hover:border-gold-400/30'
                  }`}
                >
                  {/* Compact Row (no poster loaded until expanded!) */}
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : v.id)}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-3">
                      <span className="font-bold text-sm text-amber-50 truncate">
                        {v.guests?.name_gujarati || 'Guest'}
                      </span>
                      <span className="text-xs text-gold-300/85 truncate">{v.aarti_slot}</span>
                      <span className="text-xs text-amber-100/60 truncate">
                        {formatDateGujarati(v.visit_date)} • {formatTimeGujarati(v.visit_time)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gold-400/15 text-gold-300 border border-gold-400/30">
                        {v.festival_year}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          v.generated_poster_url
                            ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35'
                            : 'bg-white/10 text-amber-100/65 border-white/10'
                        }`}
                      >
                        {v.generated_poster_url ? 'Ready' : 'Draft'}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-gold-300/75 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </div>
                  </button>

                  {/* Expanded Drawer: Reveals Poster + All Action Buttons */}
                  {isOpen && (
                    <div className="px-4 pb-3.5 pt-2.5 border-t border-gold-400/15 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      {v.generated_poster_url ? (
                        <a href={v.generated_poster_url} target="_blank" rel="noreferrer" className="shrink-0">
                          <img
                            src={optimizeCloudinaryUrl(v.generated_poster_url, 260)}
                            alt="Visit poster"
                            className="w-20 aspect-[9/16] rounded-xl object-cover border border-gold-400/40"
                          />
                        </a>
                      ) : (
                        <div className="w-20 aspect-[9/16] rounded-xl bg-black/40 border border-dashed border-gold-400/30 flex items-center justify-center text-[11px] text-gold-300/60 shrink-0">
                          Draft
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 flex-1">
                        {v.generated_poster_url && (
                          <>
                            <a
                              href={v.generated_poster_url}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-outline text-xs py-1.5 px-3"
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> Poster
                            </a>
                            <a
                              href={getCloudinaryDownloadUrl(v.generated_poster_url)}
                              download={`visit_${v.id}_${v.festival_year}.png`}
                              className="btn-outline text-xs py-1.5 px-3"
                              title="Download HD PNG"
                            >
                              <Download className="w-3.5 h-3.5" /> Download
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeletePosterOnly(v)}
                              className="btn-outline text-xs py-1.5 px-3 text-amber-200 hover:border-amber-400/50"
                              title="Remove Poster (Revert to Draft)"
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Draft
                            </button>
                          </>
                        )}
                        <Link to={`/visits/${v.id}/edit`} className="btn-outline text-xs py-1.5 px-3">
                          <Edit3 className="w-3.5 h-3.5" /> Edit Poster
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditModal(v)}
                          className="btn-outline text-xs py-1.5 px-3"
                        >
                          <Edit2 className="w-3.5 h-3.5" /> Details
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickRenderSend(v)}
                          disabled={renderingId === v.id}
                          className="btn-gold text-xs py-1.5 px-3"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {renderingId === v.id ? 'Sending...' : 'Send'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(v.id)}
                          className="btn-danger text-xs py-1.5 px-3"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
            totalItems={filteredVisits.length}
            onPageChange={setPage}
          />
        </>
      )}

      <Modal
        open={modalOpen}
        title={editingVisit ? 'Edit Visit Details' : 'Create Event Visit Story'}
        onClose={() => {
          setEditingVisit(null);
          setModalOpen(false);
        }}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {!editingVisit && (
            <div className="space-y-2">
              <label className="label-text">Select Guest</label>
              <div className="relative">
                <Search className="w-4 h-4 text-gold-300/60 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={guestSearch}
                  onChange={(e) => setGuestSearch(e.target.value)}
                  placeholder="Search guest by Gujarati / English name..."
                  className="input-field pl-9 py-2 text-xs"
                />
              </div>
              <select
                required
                value={activeForm.guest_id}
                onChange={(e) => setActiveForm({ ...activeForm, guest_id: e.target.value })}
                className="input-field text-sm"
              >
                <option value="" className="bg-maroon-900">
                  {filteredGuestsForSelect.length
                    ? `Choose guest (${filteredGuestsForSelect.length} found)...`
                    : 'No matching guests found'}
                </option>
                {filteredGuestsForSelect.map((g) => (
                  <option key={g.id} value={g.id} className="bg-maroon-900">
                    {g.name_gujarati} ({g.name_english})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-text">Visit Date</label>
              <input
                type="date"
                required
                value={activeForm.visit_date}
                onChange={(e) => setActiveForm({ ...activeForm, visit_date: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-text">Visit Time (12-Hour Format)</label>
              {(() => {
                const t = to12HourParts(activeForm.visit_time);
                return (
                  <div className="grid grid-cols-3 gap-1.5">
                    <select
                      value={t.hour}
                      onChange={(e) =>
                        setActiveForm({
                          ...activeForm,
                          visit_time: to24HourString(e.target.value, t.minute, t.period),
                        })
                      }
                      className="input-field text-sm px-2"
                    >
                      {HOURS_12.map((h) => (
                        <option key={h} value={h} className="bg-maroon-900">{h}</option>
                      ))}
                    </select>
                    <select
                      value={t.minute}
                      onChange={(e) =>
                        setActiveForm({
                          ...activeForm,
                          visit_time: to24HourString(t.hour, e.target.value, t.period),
                        })
                      }
                      className="input-field text-sm px-2"
                    >
                      {MINUTES_LIST.map((m) => (
                        <option key={m} value={m} className="bg-maroon-900">{m}</option>
                      ))}
                    </select>
                    <select
                      value={t.period}
                      onChange={(e) =>
                        setActiveForm({
                          ...activeForm,
                          visit_time: to24HourString(t.hour, t.minute, e.target.value),
                        })
                      }
                      className="input-field text-sm px-2 font-bold text-gold-200"
                    >
                      <option value="AM" className="bg-maroon-900">AM</option>
                      <option value="PM" className="bg-maroon-900">PM</option>
                    </select>
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-text">Aarti Slot</label>
              <select
                value={activeForm.aarti_slot}
                onChange={(e) => setActiveForm({ ...activeForm, aarti_slot: e.target.value })}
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
                value={activeForm.festival_year}
                onChange={(e) => setActiveForm({ ...activeForm, festival_year: Number(e.target.value) })}
                className="input-field text-sm"
              />
            </div>
          </div>

          <div className="glass-panel p-3 text-xs text-gold-200">
            Gujarati Preview: <strong>{activeForm.aarti_slot}</strong> •{' '}
            <strong>{formatDateGujarati(activeForm.visit_date)}</strong> •{' '}
            <strong>{formatTimeGujarati(activeForm.visit_time)}</strong>
          </div>

          {!editingVisit && (
            <label className="flex items-center gap-2.5 text-sm text-amber-100/90 cursor-pointer">
              <input
                type="checkbox"
                checked={activeForm.auto_generate_and_send}
                onChange={(e) => setActiveForm({ ...activeForm, auto_generate_and_send: e.target.checked })}
                className="rounded accent-gold-400 w-4 h-4"
              />
              <span>Auto-Generate 1080×1920 PNG &amp; Send to Telegram Bot</span>
            </label>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-gold-400/15">
            {!editingVisit ? (
              <button
                type="button"
                onClick={() => setForm({ ...createEmptyVisit(), guest_id: guests[0]?.id || '' })}
                className="text-xs text-amber-100/65 hover:text-gold-200 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Draft
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingVisit(null);
                  setModalOpen(false);
                }}
                className="btn-outline"
              >
                Close
              </button>
              <button type="submit" disabled={submitting} className="btn-gold">
                {submitting
                  ? editingVisit
                    ? 'Updating...'
                    : form.auto_generate_and_send
                    ? 'Rendering & Sending...'
                    : 'Creating...'
                  : editingVisit
                  ? 'Save Changes'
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
