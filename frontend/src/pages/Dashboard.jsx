import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Bell,
  BellOff,
  Cake,
  CalendarHeart,
  Image as ImageIcon,
  Palette,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { optimizeCloudinaryUrl } from '../lib/cloudinary';
import { getCurrentPushSubscription, subscribeToWebPush, unsubscribeFromWebPush } from '../lib/push';
import { formatDateGujarati } from '../lib/gujarati';
import { DashboardSkeleton, ListSkeleton } from '../components/Skeleton';

export default function Dashboard() {
  const cachedGuests = api.getCached('/api/guests');
  const cachedVisits = api.getCached('/api/visits');
  const cachedBirthdays = api.getCached('/api/birthdays');
  const cachedTemplates = api.getCached('/api/templates');
  const hasWarmCache = Boolean(cachedGuests || cachedVisits || cachedBirthdays || cachedTemplates);

  const [guests, setGuests] = useState(cachedGuests || []);
  const [visits, setVisits] = useState(cachedVisits || []);
  const [birthdays, setBirthdays] = useState(cachedBirthdays || { today: [], tomorrow: [], upcoming: [] });
  const [templates, setTemplates] = useState(cachedTemplates || []);
  const [loading, setLoading] = useState(!hasWarmCache);
  const [pushActive, setPushActive] = useState(false);
  const [expandedVisitId, setExpandedVisitId] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/api/guests').catch(() => []),
      api.get('/api/visits').catch(() => []),
      api.get('/api/birthdays').catch(() => ({ today: [], tomorrow: [], upcoming: [] })),
      api.get('/api/templates').catch(() => []),
    ]).then(([g, v, b, t]) => {
      if (!active) return;
      setGuests(g || []);
      setVisits(v || []);
      setBirthdays(b || { today: [], tomorrow: [], upcoming: [] });
      setTemplates(t || []);
      setLoading(false);
    });

    getCurrentPushSubscription()
      .then((sub) => active && setPushActive(Boolean(sub)))
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const togglePush = async () => {
    try {
      if (pushActive) {
        await unsubscribeFromWebPush();
        setPushActive(false);
        toast.success('Birthday push alerts disabled.');
      } else {
        await subscribeToWebPush();
        setPushActive(true);
        toast.success('Daily 9 AM IST birthday push alerts enabled!');
      }
    } catch (err) {
      toast.error(err.message || 'Could not update notification settings.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-card p-6 md:p-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-gold-400/15 text-gold-300 border border-gold-400/30 mb-3">
            <Sparkles className="w-3.5 h-3.5" /> ગણેશોત્સવ ૨૦૨૬ • ૧૯ મું વર્ષ
          </span>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-amber-50">
            ડબગરવાડ ચા રાજા — Poster Studio
          </h1>
          <p className="text-sm text-amber-100/75 mt-1">
            Generate HD 1080×1920 Instagram Stories, manage celebrity visits, themes & automated birthday blessings.
          </p>
        </div>

        <button onClick={togglePush} className={pushActive ? 'btn-outline' : 'btn-gold'}>
          {pushActive ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
          {pushActive ? 'Disable Push Alerts' : 'Enable Push Alerts'}
        </button>
      </div>

      {/* Stats Grid (instant from SWR cache, shimmer skeleton on first-ever load) */}
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-panel p-4">
            <div className="flex items-center justify-between text-gold-300 mb-2">
              <Users className="w-5 h-5" />
              <span className="text-xs uppercase tracking-wider text-amber-100/60">Archive</span>
            </div>
            <p className="text-3xl font-extrabold text-amber-50">{guests.length}</p>
            <p className="text-xs text-amber-100/65 mt-0.5">Celebrity Guests</p>
          </div>

          <div className="glass-panel p-4">
            <div className="flex items-center justify-between text-gold-300 mb-2">
              <CalendarHeart className="w-5 h-5" />
              <span className="text-xs uppercase tracking-wider text-amber-100/60">Stories</span>
            </div>
            <p className="text-3xl font-extrabold text-amber-50">{visits.length}</p>
            <p className="text-xs text-amber-100/65 mt-0.5">Atithi Vishesh Visits</p>
          </div>

          <div className="glass-panel p-4">
            <div className="flex items-center justify-between text-pink-300 mb-2">
              <Cake className="w-5 h-5" />
              <span className="text-xs uppercase tracking-wider text-amber-100/60">30 Days</span>
            </div>
            <p className="text-3xl font-extrabold text-amber-50">
              {birthdays.upcoming?.length || 0}
            </p>
            <p className="text-xs text-amber-100/65 mt-0.5">Upcoming Birthdays</p>
          </div>

          <div className="glass-panel p-4">
            <div className="flex items-center justify-between text-gold-300 mb-2">
              <Palette className="w-5 h-5" />
              <span className="text-xs uppercase tracking-wider text-amber-100/60">Presets</span>
            </div>
            <p className="text-3xl font-extrabold text-amber-50">{templates.length}</p>
            <p className="text-xs text-amber-100/65 mt-0.5">Saved Themes</p>
          </div>
        </div>
      )}

      {/* Today / Tomorrow Birthday Alerts */}
      {(birthdays.today?.length > 0 || birthdays.tomorrow?.length > 0) && (
        <div className="glass-card p-5 border-gold-400/40 bg-gradient-to-r from-gold-500/15 via-maroon-800/70 to-maroon-900/70">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gold-400/20 flex items-center justify-center text-gold-300">
                <Cake className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-gold-200">Birthday Alerts</h2>
                <p className="text-sm text-amber-100/85">
                  {birthdays.today?.length > 0 && `Today: ${birthdays.today.map((g) => g.name_gujarati).join(', ')}`}
                  {birthdays.today?.length > 0 && birthdays.tomorrow?.length > 0 && ' • '}
                  {birthdays.tomorrow?.length > 0 &&
                    `Tomorrow: ${birthdays.tomorrow.map((g) => g.name_gujarati).join(', ')}`}
                </p>
              </div>
            </div>
            <Link to="/birthdays" className="btn-gold text-sm">
              Open Tracker <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/visits" className="glass-panel p-5 hover:border-gold-400/45 transition-all group">
          <CalendarHeart className="w-6 h-6 text-gold-300 mb-3" />
          <h3 className="font-display font-bold text-amber-50 group-hover:text-gold-200">
            Create Visit Story
          </h3>
          <p className="text-xs text-amber-100/65 mt-1">
            Atithi Vishesh posters with auto Gujarati numerals &amp; Telegram alerts.
          </p>
        </Link>

        <Link to="/birthdays" className="glass-panel p-5 hover:border-gold-400/45 transition-all group">
          <Cake className="w-6 h-6 text-gold-300 mb-3" />
          <h3 className="font-display font-bold text-amber-50 group-hover:text-gold-200">
            AI Birthday Wishes
          </h3>
          <p className="text-xs text-amber-100/65 mt-1">
            Smart AI Gujarati blessings &amp; instant birthday posters.
          </p>
        </Link>

        <Link to="/assets" className="glass-panel p-5 hover:border-gold-400/45 transition-all group">
          <ImageIcon className="w-6 h-6 text-gold-300 mb-3" />
          <h3 className="font-display font-bold text-amber-50 group-hover:text-gold-200">
            Global Assets &amp; Murti
          </h3>
          <p className="text-xs text-amber-100/65 mt-1">
            Upload yearly Ganpati Dada Murti PNG, logo &amp; festival year in 1 place.
          </p>
        </Link>

        <Link to="/themes" className="glass-panel p-5 hover:border-gold-400/45 transition-all group">
          <Palette className="w-6 h-6 text-gold-300 mb-3" />
          <h3 className="font-display font-bold text-amber-50 group-hover:text-gold-200">
            Theme Builder
          </h3>
          <p className="text-xs text-amber-100/65 mt-1">
            Simple tabbed controls for Colors, Dada &amp; Roshni, Logo, Footer &amp; Layers.
          </p>
        </Link>
      </div>

      {/* Recent Posters */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-bold text-lg text-gold-200">Recent Visit Posters</h2>
          <Link to="/visits" className="text-xs text-gold-300 hover:underline">
            View All
          </Link>
        </div>

        {loading ? (
          <ListSkeleton rows={4} />
        ) : visits.length === 0 ? (
          <p className="text-sm text-amber-100/60 py-6 text-center">
            No visit stories yet. Add a guest and create your first Atithi Vishesh poster!
          </p>
        ) : (
          <div className="space-y-2">
            {visits.slice(0, 6).map((v) => {
              const isOpen = expandedVisitId === v.id;
              return (
                <div
                  key={v.id}
                  className={`glass-panel overflow-hidden transition-all ${
                    isOpen ? 'border-gold-400/45 bg-[#26060b]/90' : 'hover:border-gold-400/30'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedVisitId(isOpen ? null : v.id)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-3">
                      <span className="font-bold text-sm text-amber-50 truncate">
                        {v.guests?.name_gujarati || 'Guest'}
                      </span>
                      <span className="text-xs text-gold-300/80 truncate">{v.aarti_slot}</span>
                      <span className="text-[11px] text-amber-100/60">
                        {formatDateGujarati(v.visit_date)}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                        v.generated_poster_url
                          ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35'
                          : 'bg-white/10 text-amber-100/60 border-white/10'
                      }`}
                    >
                      {v.generated_poster_url ? 'Ready' : 'Draft'}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-3.5 pb-3 pt-2 border-t border-gold-400/15 flex items-center gap-3">
                      {v.generated_poster_url ? (
                        <img
                          src={optimizeCloudinaryUrl(v.generated_poster_url, 220)}
                          alt="Poster"
                          className="w-14 aspect-[9/16] rounded-lg object-cover border border-gold-400/35 shrink-0"
                        />
                      ) : (
                        <div className="w-14 aspect-[9/16] rounded-lg bg-black/40 border border-dashed border-gold-400/25 flex items-center justify-center text-[10px] text-gold-300/60 shrink-0">
                          Draft
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Link to={`/visits/${v.id}/edit`} className="btn-gold text-xs py-1.5 px-3">
                          Open in Editor →
                        </Link>
                        {v.generated_poster_url && (
                          <a
                            href={v.generated_poster_url}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-outline text-xs py-1.5 px-3"
                          >
                            View PNG
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
