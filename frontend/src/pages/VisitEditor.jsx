import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, RefreshCw, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import { DEFAULT_ASSETS, DEFAULT_FOOTER, mergeVisitLayers, THEME_PRESETS } from '../lib/gujarati';
import CanvasEditor from '../components/CanvasEditor';

export default function VisitEditor() {
  const { id } = useParams();
  const [visit, setVisit] = useState(null);
  const [template, setTemplate] = useState(null);
  const [customTheme, setCustomTheme] = useState(null);
  const [layers, setLayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const activeTheme = customTheme || template?.theme_json || THEME_PRESETS[0];

  const handleRefetchLatestGuest = async () => {
    if (!visit?.guest_id) return;
    setRefreshing(true);
    try {
      const latestGuest = await api.get(`/api/guests/${visit.guest_id}`);
      const freshPhoto = latestGuest.photo_url
        ? `${latestGuest.photo_url.split('?')[0]}?v=${Date.now()}`
        : '';
      setVisit((prev) => ({ ...prev, guests: latestGuest }));
      setLayers((prev) =>
        prev.map((l) => {
          if (l.role === 'guest_photo') return { ...l, src: freshPhoto };
          if (l.role === 'guest_name') return { ...l, text: latestGuest.name_gujarati || l.text };
          if (l.role === 'guest_role') return { ...l, text: latestGuest.role_gujarati || l.text };
          return l;
        })
      );
      toast.success('Fetched latest photo & guest info from DB!');
    } catch (err) {
      toast.error(err.message || 'Could not re-fetch guest data.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleResetEntireTheme = () => {
    setCustomTheme({ ...(template?.theme_json || THEME_PRESETS[0]) });
    toast.success('Reset entire theme colors & glow to global default!');
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get(`/api/visits/${id}`),
      api.get('/api/templates?type=event'),
    ])
      .then(([v, tpls]) => {
        if (!active) return;
        const defaultTpl = tpls?.find((t) => t.is_default) || tpls?.[0] || null;
        setVisit(v);
        setTemplate(defaultTpl);
        if (v.custom_layers_json && v.custom_layers_json.length > 0) {
          setLayers(v.custom_layers_json);
        } else if (defaultTpl) {
          setLayers(mergeVisitLayers(defaultTpl.layout_json || [], v.guests || {}, v));
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err.message || 'Could not load visit editor.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put(`/api/visits/${id}`, { custom_layers_json: layers });
      toast.success('Layout saved to Supabase!');
    } catch (err) {
      toast.error(err.message || 'Failed to save layout.');
    } finally {
      setSaving(false);
    }
  };

  const handleRenderAndSend = async () => {
    setRendering(true);
    try {
      const res = await api.post(`/api/visits/${id}/render`, {
        template_id: template?.id,
        theme_json: activeTheme,
        custom_layers_json: layers,
        send_telegram: true,
      });
      setVisit((prev) => ({ ...prev, generated_poster_url: res.poster_url }));
      toast.success(
        res.telegram_sent
          ? 'HD PNG overwritten in Cloudinary & sent to Telegram!'
          : 'HD PNG overwritten in Cloudinary!'
      );
    } catch (err) {
      toast.error(err.message || 'Render failed.');
    } finally {
      setRendering(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-amber-100/70">Loading Canvas Editor...</div>;
  }

  if (!visit) {
    return <div className="py-16 text-center text-red-200">Visit not found.</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <Link to="/visits" className="text-xs text-gold-300 hover:underline inline-flex items-center gap-1 mb-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Visit Stories
          </Link>
          <h1 className="font-display text-xl md:text-2xl font-extrabold text-gold-200">
            Edit Visit Poster — {visit.guests?.name_gujarati}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefetchLatestGuest}
            disabled={refreshing}
            className="btn-outline text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Fetching...' : 'Re-fetch Latest Pic'}
          </button>
          {visit.generated_poster_url && (
            <a
              href={visit.generated_poster_url}
              target="_blank"
              rel="noreferrer"
              className="btn-outline text-xs"
            >
              View Latest Cloudinary PNG
            </a>
          )}
        </div>
      </div>

      {/* Per-Poster Theme Color Combination Picker */}
      <div className="glass-panel p-3.5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-gold-200 mr-1">Poster Theme:</span>
        {THEME_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => setCustomTheme({ ...preset })}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-all flex items-center gap-1.5 ${
              activeTheme.preset === preset.id
                ? 'border-gold-400 bg-gold-400/20 text-gold-200'
                : 'border-gold-400/15 bg-black/30 text-amber-100/75 hover:border-gold-400/40'
            }`}
          >
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/30"
              style={{ background: `radial-gradient(circle, ${preset.glow_color}, ${preset.primary_color})` }}
            />
            {preset.label}
          </button>
        ))}
        <div className="flex items-center gap-2 ml-auto">
          <input
            type="color"
            title="Custom Roshni Glow Color"
            value={activeTheme.murti_glow_color || '#FFE8A8'}
            onChange={(e) => setCustomTheme({ ...activeTheme, murti_glow_color: e.target.value })}
            className="w-8 h-7 rounded bg-transparent border border-gold-400/30 cursor-pointer"
          />
          <button
            type="button"
            onClick={handleResetEntireTheme}
            className="btn-outline text-[11px] py-1 px-2.5"
            title="Reset entire theme to global default"
          >
            <RotateCcw className="w-3 h-3" /> Reset Theme
          </button>
        </div>
      </div>

      <CanvasEditor
        theme={activeTheme}
        assets={template?.assets_json || DEFAULT_ASSETS}
        footer={template?.footer_toggles_json || DEFAULT_FOOTER}
        layers={layers}
        onLayersChange={setLayers}
        onSave={handleSave}
        onRenderAndSend={handleRenderAndSend}
        saving={saving}
        rendering={rendering}
        showSendTelegram
      />
    </div>
  );
}
