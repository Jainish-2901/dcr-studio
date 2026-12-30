import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowDownUp, Cake, CheckCircle2, ChevronDown, Clock, Download, Edit3, ExternalLink, RefreshCw, RotateCcw, Send, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { getCloudinaryDownloadUrl, optimizeCloudinaryUrl } from '../lib/cloudinary';
import { formatDobGujarati } from '../lib/gujarati';
import { usePersistedState } from '../lib/usePersistedState';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import { ListSkeleton } from '../components/Skeleton';

const PAGE_SIZE = 10;

export default function Birthdays() {
  const navigate = useNavigate();
  const [data, setData] = useState(
    () => api.getCached('/api/birthdays') || { today: [], tomorrow: [], upcoming: [], past: [], all: [], year: 2026 }
  );
  const [tab, setTab] = usePersistedState('dcr_birthdays_tab', 'upcoming');
  const [sortOrder, setSortOrder] = usePersistedState('dcr_birthdays_sort', 'asc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(() => !api.getCached('/api/birthdays'));

  const [wishModalGuest, setWishModalGuest] = useState(null);
  const [wishText, setWishText] = useState('');
  const [wishBusy, setWishBusy] = useState(false);
  const [renderBusy, setRenderBusy] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const loadBirthdays = async () => {
    try {
      const res = await api.get('/api/birthdays');
      setData(res || { today: [], tomorrow: [], upcoming: [], all: [], year: 2026 });
    } catch (err) {
      toast.error(err.message || 'Failed to load birthdays.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBirthdays();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [tab]);

  const openWishModal = (guest) => {
    setWishModalGuest(guest);
    setWishText(guest.current_year_poster?.ai_wish_text || '');
  };

  const handleGenerateWish = async () => {
    if (!wishModalGuest) return;
    setWishBusy(true);
    try {
      const res = await api.post('/api/birthdays/generate-wish', {
        guest_id: wishModalGuest.id,
        name_english: wishModalGuest.name_english,
        name_gujarati: wishModalGuest.name_gujarati,
        role_gujarati: wishModalGuest.role_gujarati || 'સુપ્રસિદ્ધ કલાકાર',
      });
      const text = res.wish_text || '';
      setWishText(text);
      // Persist immediately so clicking "Open in Editor" shows this exact wish
      await api.post(`/api/birthdays/${wishModalGuest.id}/save-poster`, {
        year: data.year || new Date().getFullYear(),
        ai_wish_text: text,
        custom_layers_json: wishModalGuest.current_year_poster?.custom_layers_json || [],
        poster_url: wishModalGuest.current_year_poster?.poster_url || undefined,
      }).catch(() => {});
      toast.success(
        res.source === 'gemini_grounded'
          ? 'AI wish generated & saved!'
          : 'Respectful Gujarati blessing generated & saved!'
      );
      loadBirthdays();
    } catch (err) {
      toast.error(err.message || 'Could not generate AI wish.');
    } finally {
      setWishBusy(false);
    }
  };

  const handleSaveWishAndOpenEditor = async () => {
    if (!wishModalGuest) return;
    if (wishText.trim()) {
      await api.post(`/api/birthdays/${wishModalGuest.id}/save-poster`, {
        year: data.year || new Date().getFullYear(),
        ai_wish_text: wishText.trim(),
        custom_layers_json: wishModalGuest.current_year_poster?.custom_layers_json || [],
        poster_url: wishModalGuest.current_year_poster?.poster_url || undefined,
      }).catch(() => {});
    }
    const targetId = wishModalGuest.id;
    setWishModalGuest(null);
    navigate(`/birthdays/${targetId}/edit`);
  };

  const handleRenderAndSend = async () => {
    if (!wishModalGuest) return;
    setRenderBusy(true);
    try {
      const res = await api.post(`/api/birthdays/${wishModalGuest.id}/render`, {
        ai_wish_text: wishText,
        send_telegram: true,
      });
      if (res.telegram_sent) {
        toast.success('Birthday poster rendered, overwritten & sent to Telegram!');
      } else {
        toast.error('Poster saved, but notification delivery failed.');
      }
      setWishModalGuest(null);
      loadBirthdays();
    } catch (err) {
      toast.error(err.message || 'Render failed.');
    } finally {
      setRenderBusy(false);
    }
  };

  const handleDeletePosterOnly = async (guest) => {
    if (!window.confirm('Delete the generated birthday poster and revert status to Pending? (AI wish will be kept)')) return;
    try {
      await api.delete(`/api/birthdays/${guest.id}/poster?year=${data.year || new Date().getFullYear()}`);
      toast.success('Birthday poster deleted. Status reverted to Pending!');
      loadBirthdays();
    } catch (err) {
      toast.error(err.message || 'Could not delete poster.');
    }
  };

  const handleDeleteGuest = async (guest) => {
    if (!window.confirm(`Delete ${guest.name_gujarati} from guest archive & birthdays?`)) return;
    try {
      await api.delete(`/api/guests/${guest.id}`);
      toast.success('Guest deleted.');
      loadBirthdays();
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    }
  };

  const rawList =
    (tab === 'today'
      ? data.today
      : tab === 'upcoming'
      ? data.upcoming
      : tab === 'past'
      ? data.past
      : data.all) || [];
  const list = [...rawList].sort((a, b) => {
    const da = a.days_until_birthday === null || a.days_until_birthday === undefined ? 999 : a.days_until_birthday;
    const db = b.days_until_birthday === null || b.days_until_birthday === undefined ? 999 : b.days_until_birthday;
    if (da === 999 && db !== 999) return 1;
    if (db === 999 && da !== 999) return -1;
    return sortOrder === 'asc' ? da - db : db - da;
  });
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedList = list.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-gold-200 flex items-center gap-2">
          <Cake className="w-6 h-6" /> Birthday Tracker &amp; AI Gujarati Wishes
        </h1>
        <p className="text-sm text-amber-100/70">
          Automatic 9:00 AM IST reminder prepares tomorrow&apos;s birthday poster with AI wishes.
        </p>
      </div>

      {/* Alert Banners for Today & Tomorrow */}
      {(data.today?.length > 0 || data.tomorrow?.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.today?.length > 0 && (
            <div className="glass-card p-4 border-pink-400/40 bg-pink-500/10">
              <p className="text-xs font-bold uppercase tracking-wider text-pink-300">🎂 Today&apos;s Birthdays</p>
              <p className="text-sm text-amber-50 font-semibold mt-1">
                {data.today.map((g) => g.name_gujarati).join(', ')}
              </p>
            </div>
          )}
          {data.tomorrow?.length > 0 && (
            <div className="glass-card p-4 border-gold-400/40 bg-gold-500/10">
              <p className="text-xs font-bold uppercase tracking-wider text-gold-300">⏳ Tomorrow&apos;s Birthdays</p>
              <p className="text-sm text-amber-50 font-semibold mt-1">
                {data.tomorrow.map((g) => g.name_gujarati).join(', ')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Tabs + Days Count Sort Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-black/35 border border-gold-400/15 gap-1">
          {[
            ['today', `Today (${data.today?.length || 0})`],
            ['upcoming', `Upcoming 30 Days (${data.upcoming?.length || 0})`],
            ['past', `Past This Year (${data.past?.length || 0})`],
            ['all', `All Guests (${data.all?.length || 0})`],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                tab === key ? 'bg-gold-400 text-maroon-950 shadow' : 'text-amber-100/75 hover:text-gold-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
          className="btn-outline text-xs py-2 px-3"
          title="Sort by days remaining"
        >
          <ArrowDownUp className="w-3.5 h-3.5" />
          {sortOrder === 'asc' ? 'Days ↑ (Soonest First)' : 'Days ↓ (Farthest First)'}
        </button>
      </div>

      {loading ? (
        <ListSkeleton rows={6} />
      ) : list.length === 0 ? (
        <div className="glass-card p-10 text-center text-amber-100/65">
          No guests in this birthday view yet.
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {paginatedList.map((g) => {
              const poster = g.current_year_poster;
              const isOpen = expandedId === g.id;
              const badge =
                g.days_until_birthday === 0
                  ? 'TODAY'
                  : g.days_until_birthday === 1
                  ? 'TOMORROW'
                  : g.days_until_birthday !== null
                  ? `In ${g.days_until_birthday}d`
                  : 'No DOB';

              return (
                <div
                  key={g.id}
                  className={`glass-panel overflow-hidden transition-all ${
                    isOpen ? 'border-gold-400/45 bg-[#26060b]/90' : 'hover:border-gold-400/30'
                  }`}
                >
                  {/* Compact Row (no photo loaded until expanded!) */}
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : g.id)}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-3">
                      <span className="font-bold text-sm text-amber-50 truncate">{g.name_gujarati}</span>
                      <span className="text-xs text-amber-100/60 truncate">{g.name_english}</span>
                      <span className="hidden md:inline text-xs text-gold-300/80">
                        {g.dob ? formatDobGujarati(g.dob) : 'DOB missing'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          g.days_until_birthday === 0
                            ? 'bg-pink-500/25 text-pink-200 border border-pink-400/40'
                            : g.days_until_birthday === 1
                            ? 'bg-gold-400/25 text-gold-200 border border-gold-400/40'
                            : 'bg-white/10 text-amber-100/70'
                        }`}
                      >
                        {badge}
                      </span>
                      <span
                        className={`hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          poster?.poster_url
                            ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35'
                            : 'bg-white/10 text-amber-100/60 border-white/10'
                        }`}
                      >
                        {poster?.poster_url ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {poster?.poster_url ? 'Ready' : 'Pending'}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-gold-300/75 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </div>
                  </button>

                  {/* Expanded Drawer: Reveals 3:4 Photo + All Action Buttons */}
                  {isOpen && (
                    <div className="px-4 pb-3.5 pt-2.5 border-t border-gold-400/15 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      {g.photo_url ? (
                        <img
                          src={optimizeCloudinaryUrl(g.photo_url, 220)}
                          alt={g.name_english}
                          className="w-16 aspect-[3/4] rounded-xl object-cover border-2 border-gold-400/40 shrink-0"
                        />
                      ) : (
                        <div className="w-16 aspect-[3/4] rounded-xl bg-gold-400/15 border border-gold-400/30 flex items-center justify-center text-gold-300 text-xl font-bold shrink-0">
                          {(g.name_english || 'G')[0]}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 flex-1">
                        {poster?.poster_url && (
                          <>
                            <a
                              href={poster.poster_url}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-outline text-xs py-1.5 px-3"
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> Poster
                            </a>
                            <a
                              href={getCloudinaryDownloadUrl(poster.poster_url)}
                              download={`bday_${g.id}_${data.year}.png`}
                              className="btn-outline text-xs py-1.5 px-3"
                            >
                              <Download className="w-3.5 h-3.5" /> Download
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeletePosterOnly(g)}
                              className="btn-outline text-xs py-1.5 px-3 text-amber-200 hover:border-amber-400/50"
                              title="Remove Poster (Revert to Pending)"
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Pending
                            </button>
                          </>
                        )}
                        <button onClick={() => openWishModal(g)} className="btn-gold text-xs py-1.5 px-3">
                          <Sparkles className="w-3.5 h-3.5" /> AI Wish
                        </button>
                        <Link to={`/birthdays/${g.id}/edit`} className="btn-outline text-xs py-1.5 px-3">
                          <Edit3 className="w-3.5 h-3.5" /> Editor
                        </Link>
                        <button
                          onClick={() => handleDeleteGuest(g)}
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
            totalItems={list.length}
            onPageChange={setPage}
          />
        </>
      )}

      <Modal
        open={Boolean(wishModalGuest)}
        title={`AI Birthday Wish — ${wishModalGuest?.name_gujarati || ''}`}
        onClose={() => setWishModalGuest(null)}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-amber-100/75">
              Uses smart AI search on <strong>{wishModalGuest?.name_english}</strong>.
            </p>
            <button onClick={handleGenerateWish} disabled={wishBusy} className="btn-outline text-xs py-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${wishBusy ? 'animate-spin' : ''}`} />
              {wishBusy ? 'Researching...' : wishText ? 'Regenerate' : 'Generate AI Wish'}
            </button>
          </div>

          <div>
            <label className="label-text">Editable Gujarati Birthday Blessing</label>
            <textarea
              rows={5}
              value={wishText}
              onChange={(e) => setWishText(e.target.value)}
              placeholder="Click 'Generate AI Wish' or write a custom Gujarati blessing..."
              className="input-field text-sm leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={handleSaveWishAndOpenEditor}
              className="btn-outline text-xs"
            >
              <Edit3 className="w-3.5 h-3.5" /> Open in Editor
            </button>
            <button
              onClick={handleRenderAndSend}
              disabled={renderBusy || !wishText.trim()}
              className="btn-gold text-xs"
            >
              <Send className="w-3.5 h-3.5" />
              {renderBusy ? 'Generating & Sending...' : 'Generate, Save & Send'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
