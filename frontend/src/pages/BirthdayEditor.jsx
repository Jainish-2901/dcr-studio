import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { DEFAULT_ASSETS, DEFAULT_FOOTER, mergeBirthdayLayers, THEME_PRESETS } from '../lib/gujarati';
import CanvasEditor from '../components/CanvasEditor';

export default function BirthdayEditor() {
  const { guestId } = useParams();
  const [guest, setGuest] = useState(null);
  const [template, setTemplate] = useState(null);
  const [customTheme, setCustomTheme] = useState(null);
  const [customAssets, setCustomAssets] = useState(null);
  const [layers, setLayers] = useState([]);
  const [wishText, setWishText] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [wishBusy, setWishBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const activeTheme = customTheme || template?.theme_json || THEME_PRESETS[0];
  const activeAssets = customAssets || template?.assets_json || DEFAULT_ASSETS;

  const handleRefetchLatestGuest = async () => {
    setRefreshing(true);
    try {
      const [latestGuest, allTpls] = await Promise.all([
        api.get(`/api/guests/${guestId}`, { skipCache: true }),
        api.get('/api/templates', { skipCache: true }),
      ]);
      const ts = Date.now();
      const bust = (u) => {
        if (!u) return '';
        const clean = String(u).split('?')[0];
        return clean.startsWith('http') ? `${clean}?t=${ts}` : clean;
      };

      const freshPhoto = bust(latestGuest.photo_url);
      setGuest(latestGuest);
      setLayers((prev) =>
        prev.map((l) => {
          if (l.role === 'guest_photo') return { ...l, src: freshPhoto };
          if (l.role === 'guest_name') return { ...l, text: latestGuest.name_gujarati || l.text };
          if (l.role === 'guest_role') return { ...l, text: latestGuest.role_gujarati || l.text };
          return l;
        })
      );

      const bdTpls = (allTpls || []).filter((t) => t.type === 'birthday');
      const latestTpl = bdTpls.find((t) => t.is_default) || bdTpls[0] || null;
      if (latestTpl) {
        setTemplate(latestTpl);
        const tplAssets = latestTpl.assets_json || {};
        setCustomAssets((prev) => ({
          ...(prev || tplAssets),
          logo_url: bust(tplAssets.logo_url) || '/assets/dcr-logo.png',
          murti_url: bust(tplAssets.murti_url) || '/assets/murti-2026.png',
          title: tplAssets.title ?? (prev?.title || DEFAULT_ASSETS.title),
          subtitle: tplAssets.subtitle ?? (prev?.subtitle || DEFAULT_ASSETS.subtitle),
          city: tplAssets.city ?? (prev?.city || DEFAULT_ASSETS.city),
          festival_year: tplAssets.festival_year ?? (prev?.festival_year || DEFAULT_ASSETS.festival_year),
          year_count: tplAssets.year_count ?? (prev?.year_count || DEFAULT_ASSETS.year_count),
        }));
      }

      toast.success('Synced latest Guest photo, Logo & Ganpati Murti from DB!');
    } catch (err) {
      toast.error(err.message || 'Could not sync latest media.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleResetEntireTheme = () => {
    setCustomTheme({ ...(template?.theme_json || THEME_PRESETS[0]) });
    setCustomAssets({ ...(template?.assets_json || DEFAULT_ASSETS) });
    if (template?.layout_json && guest) {
      setLayers(mergeBirthdayLayers(template.layout_json, guest, wishText));
    }
    toast.success('Applied latest global Theme Builder preset (colors, glow, Dada position & layout)!');
  };

  const currentYear = new Date().getFullYear();

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get(`/api/guests/${guestId}`),
      api.get('/api/templates', { skipCache: true }),
    ])
      .then(([g, allTpls]) => {
        if (!active) return;
        const tpls = (allTpls || []).filter((t) => t.type === 'birthday');
        const defaultTpl = tpls.find((t) => t.is_default) || tpls[0] || null;
        const currentPoster = (g.birthday_posters || []).find((p) => p.year === currentYear);

        setGuest(g);
        setTemplate(defaultTpl);
        setWishText(currentPoster?.ai_wish_text || '');
        setPosterUrl(currentPoster?.poster_url || '');

        if (currentPoster?.custom_layers_json?.length > 0) {
          const synced = currentPoster.custom_layers_json.map((l) => {
            if (l.role === 'wish_text' && currentPoster.ai_wish_text) {
              return { ...l, text: currentPoster.ai_wish_text };
            }
            return l;
          });
          setLayers(synced);
        } else if (defaultTpl) {
          setLayers(
            mergeBirthdayLayers(defaultTpl.layout_json || [], g, currentPoster?.ai_wish_text || '')
          );
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err.message || 'Could not load birthday editor.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [guestId, currentYear]);

  const handleGenerateWish = async () => {
    if (!guest) return;
    setWishBusy(true);
    try {
      const res = await api.post('/api/birthdays/generate-wish', {
        guest_id: guest.id,
        name_english: guest.name_english,
        name_gujarati: guest.name_gujarati,
        role_gujarati: guest.role_gujarati || 'સુપ્રસિદ્ધ કલાકાર',
      });
      const text = res.wish_text || '';
      setWishText(text);
      const nextLayers = layers.map((l) => (l.role === 'wish_text' ? { ...l, text } : l));
      setLayers(nextLayers);
      await api.post(`/api/birthdays/${guestId}/save-poster`, {
        year: currentYear,
        ai_wish_text: text,
        custom_layers_json: nextLayers,
        poster_url: posterUrl || undefined,
      }).catch(() => {});
      toast.success('AI Gujarati blessing applied & saved!');
    } catch (err) {
      toast.error(err.message || 'AI generation failed.');
    } finally {
      setWishBusy(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.post(`/api/birthdays/${guestId}/save-poster`, {
        year: currentYear,
        ai_wish_text: wishText,
        custom_layers_json: layers,
        poster_url: posterUrl || undefined,
      });
      toast.success('Birthday layout saved!');
    } catch (err) {
      toast.error(err.message || 'Failed to save layout.');
    } finally {
      setSaving(false);
    }
  };

  const handleRenderAndSend = async (posterDataUrl) => {
    setRendering(true);
    try {
      const res = await api.post(`/api/birthdays/${guestId}/render`, {
        template_id: template?.id,
        theme_json: activeTheme,
        assets_json: activeAssets,
        custom_layers_json: layers,
        ai_wish_text: wishText,
        send_telegram: true,
        poster_data_url: typeof posterDataUrl === 'string' ? posterDataUrl : undefined,
      });
      setPosterUrl(res.poster_url);
      if (res.telegram_sent) {
        toast.success('Birthday HD PNG saved & sent to Telegram!');
      } else {
        toast.error('Birthday HD PNG saved, but Telegram notification failed.');
      }
    } catch (err) {
      toast.error(err.message || 'Render failed.');
    } finally {
      setRendering(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-amber-100/70">Loading Birthday Editor...</div>;
  }

  if (!guest) {
    return <div className="py-16 text-center text-red-200">Guest not found.</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <Link to="/birthdays" className="text-xs text-gold-300 hover:underline inline-flex items-center gap-1 mb-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Birthdays
          </Link>
          <h1 className="font-display text-xl md:text-2xl font-extrabold text-gold-200">
            Birthday Poster — {guest.name_gujarati}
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
            {refreshing ? 'Syncing...' : 'Sync Latest Media'}
          </button>
          <button onClick={handleGenerateWish} disabled={wishBusy} className="btn-outline text-xs">
            <Sparkles className="w-3.5 h-3.5" />
            {wishBusy ? 'Generating...' : 'Generate AI Wish'}
          </button>
          {posterUrl && (
            <a href={posterUrl} target="_blank" rel="noreferrer" className="btn-outline text-xs">
              View Latest PNG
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
        <div className="flex flex-wrap items-center gap-3 ml-auto">
          <label className="flex items-center gap-1.5 text-[11px] text-gold-200">
            <span>Size ({Math.round((activeAssets.murti_scale ?? 1) * 100)}%)</span>
            <input
              type="range"
              min={0.7}
              max={1.3}
              step={0.02}
              value={activeAssets.murti_scale ?? 1}
              onChange={(e) => setCustomAssets({ ...activeAssets, murti_scale: Number(e.target.value) })}
              className="w-16 accent-gold-400"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-gold-200">
            <span>Y ({activeAssets.murti_offset_y ?? 0})</span>
            <input
              type="range"
              min={-160}
              max={160}
              step={4}
              value={activeAssets.murti_offset_y ?? 0}
              onChange={(e) => setCustomAssets({ ...activeAssets, murti_offset_y: Number(e.target.value) })}
              className="w-16 accent-gold-400"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-gold-200">
            <span>X ({activeAssets.murti_offset_x ?? 0})</span>
            <input
              type="range"
              min={-140}
              max={140}
              step={4}
              value={activeAssets.murti_offset_x ?? 0}
              onChange={(e) => setCustomAssets({ ...activeAssets, murti_offset_x: Number(e.target.value) })}
              className="w-16 accent-gold-400"
            />
          </label>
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
        assets={activeAssets}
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
