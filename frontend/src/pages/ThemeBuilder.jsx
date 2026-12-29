import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Eye, Palette, Plus, RefreshCw, Save, Star, Trash2, User } from 'lucide-react';
import { api } from '../lib/api';
import { DEFAULT_ASSETS, DEFAULT_FOOTER, THEME_PRESETS } from '../lib/gujarati';
import { usePersistedState } from '../lib/usePersistedState';
import CanvasEditor from '../components/CanvasEditor';
import ThemeControls from '../components/ThemeControls';

export default function ThemeBuilder() {
  const [templates, setTemplates] = useState([]);
  const [activeTab, setActiveTab] = usePersistedState('dcr_theme_tab', 'event'); // 'event' | 'birthday'
  const [guests, setGuests] = useState([]);
  const [previewGuestId, setPreviewGuestId] = usePersistedState('dcr_theme_preview_guest', '');
  const [selectedId, setSelectedId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const [name, setName] = useState('New Theme Preset');
  const [type, setType] = useState('event');
  const [festivalYear, setFestivalYear] = useState(2026);
  const [theme, setTheme] = useState({ ...THEME_PRESETS[0] });
  const [assets, setAssets] = useState({ ...DEFAULT_ASSETS });
  const [footer, setFooter] = useState({ ...DEFAULT_FOOTER });
  const [layers, setLayers] = useState([]);

  const loadTemplates = async (tabOverride, skipCache = false) => {
    try {
      const data = await api.get('/api/templates', skipCache ? { skipCache: true } : undefined);
      const list = data || [];
      setTemplates(list);
      const targetTab = tabOverride || activeTab;
      const tabItems = list.filter((t) => t.type === targetTab);
      if (tabItems.length && !tabItems.some((t) => t.id === selectedId)) {
        selectTemplate(tabItems.find((t) => t.is_default) || tabItems[0]);
      }
    } catch (err) {
      toast.error(err.message || 'Could not load templates.');
    }
  };

  const handleTabSwitch = (nextTab) => {
    setActiveTab(nextTab);
    setType(nextTab);
    const tabItems = templates.filter((t) => t.type === nextTab);
    if (tabItems.length) {
      selectTemplate(tabItems.find((t) => t.is_default) || tabItems[0]);
    } else {
      setSelectedId(null);
      setName(nextTab === 'birthday' ? 'New Birthday Theme' : 'New Event Theme');
      setAssets({ ...DEFAULT_ASSETS, show_year_row: nextTab === 'event' });
      setFooter({
        ...DEFAULT_FOOTER,
        show_bhakt_line: nextTab === 'event',
        show_live_badge: nextTab === 'event',
        show_youtube: nextTab === 'event',
        show_instagram: nextTab === 'event',
        show_facebook: nextTab === 'event',
        show_website: false,
      });
    }
  };

  const filteredTemplates = templates.filter((t) => t.type === activeTab);

  useEffect(() => {
    loadTemplates();
    api.get('/api/guests').then((g) => setGuests(g || [])).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const previewGuest = guests.find((g) => g.id === previewGuestId) || null;

  // Apply selected person's photo, name & role for live preview / personal download
  const displayLayers = previewGuest
    ? layers.map((l) => {
        if (l.role === 'guest_photo') return { ...l, src: previewGuest.photo_url || '' };
        if (l.role === 'guest_name') return { ...l, text: previewGuest.name_gujarati || l.text };
        if (l.role === 'guest_role') return { ...l, text: previewGuest.role_gujarati || l.text };
        return l;
      })
    : layers;

  // Keep layout edits (drag/resize/style) synced back to template without overwriting photo src
  const handleLayersChange = (nextLayers) => {
    if (!previewGuest) {
      setLayers(nextLayers);
      return;
    }
    const existingById = Object.fromEntries(layers.map((l) => [l.id, l]));
    setLayers(
      nextLayers.map((l) => {
        const orig = existingById[l.id];
        if (!orig) return l;
        if (l.role === 'guest_photo') return { ...l, src: orig.src || '' };
        if (l.role === 'guest_name') return { ...l, text: orig.text };
        if (l.role === 'guest_role') return { ...l, text: orig.text };
        return l;
      })
    );
  };

  const selectTemplate = (tpl) => {
    setSelectedId(tpl.id);
    setName(tpl.name);
    setType(tpl.type);
    setFestivalYear(tpl.festival_year || 2026);
    setTheme(tpl.theme_json || { ...THEME_PRESETS[0] });
    setAssets(tpl.assets_json || { ...DEFAULT_ASSETS });
    setFooter(tpl.footer_toggles_json || { ...DEFAULT_FOOTER });
    setLayers(tpl.layout_json || []);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        name: name.trim() || 'Untitled Theme',
        type,
        festival_year: Number(festivalYear) || 2026,
        theme_json: theme,
        assets_json: assets,
        footer_toggles_json: footer,
        layout_json: layers,
      };
      if (selectedId) {
        const updated = await api.put(`/api/templates/${selectedId}`, payload);
        setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        toast.success('Theme preset saved!');
      } else {
        const created = await api.post('/api/templates', payload);
        setTemplates((prev) => [created, ...prev]);
        setSelectedId(created.id);
        toast.success('New theme preset created!');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to save theme.');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncLatestMedia = async () => {
    setRefreshing(true);
    try {
      const [allTpls, allGuests] = await Promise.all([
        api.get('/api/templates', { skipCache: true }),
        api.get('/api/guests', { skipCache: true }),
      ]);
      const ts = Date.now();
      const bust = (u) => {
        if (!u) return '';
        const clean = String(u).split('?')[0];
        return clean.startsWith('http') ? `${clean}?t=${ts}` : clean;
      };

      const tplList = allTpls || [];
      setTemplates(tplList);

      const guestList = (allGuests || []).map((g) => ({
        ...g,
        photo_url: bust(g.photo_url),
      }));
      setGuests(guestList);

      const tabItems = tplList.filter((t) => t.type === activeTab);
      const latestTpl =
        tabItems.find((t) => t.id === selectedId) ||
        tabItems.find((t) => t.is_default) ||
        tabItems[0] ||
        null;

      if (latestTpl) {
        const tplAssets = latestTpl.assets_json || {};
        setAssets((prev) => ({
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

      toast.success('Synced latest Logo, Ganpati Murti & Guest photos from DB!');
    } catch (err) {
      toast.error(err.message || 'Could not sync latest media.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleNewTheme = () => {
    const tabItems = templates.filter((t) => t.type === activeTab);
    const baseTpl = tabItems.find((t) => t.is_default) || tabItems[0] || null;
    setSelectedId(null);
    setType(activeTab);
    setName(activeTab === 'birthday' ? 'New Birthday Theme' : 'New Event Theme');
    setFestivalYear(baseTpl?.festival_year || new Date().getFullYear());
    setTheme(baseTpl?.theme_json ? { ...baseTpl.theme_json } : { ...THEME_PRESETS[0] });
    setAssets(
      baseTpl?.assets_json
        ? { ...baseTpl.assets_json }
        : { ...DEFAULT_ASSETS, show_year_row: activeTab === 'event' }
    );
    setFooter(
      baseTpl?.footer_toggles_json
        ? { ...baseTpl.footer_toggles_json }
        : {
            ...DEFAULT_FOOTER,
            show_bhakt_line: activeTab === 'event',
            show_live_badge: activeTab === 'event',
            show_youtube: activeTab === 'event',
            show_instagram: activeTab === 'event',
            show_facebook: activeTab === 'event',
            show_website: false,
          }
    );
    setLayers(baseTpl?.layout_json ? baseTpl.layout_json.map((l) => ({ ...l })) : []);
    toast('New blank theme ready! Customize and click Save Theme Preset.');
  };

  const handleDuplicateNew = () => {
    setSelectedId(null);
    setName(`${name} (Copy)`);
    toast('Duplicated as a new preset. Click Save Theme Preset to store.');
  };

  const handleDeleteTemplate = async (tpl) => {
    const target = tpl || templates.find((t) => t.id === selectedId);
    if (!target) return;
    const sameTypeCount = templates.filter((t) => t.type === target.type).length;
    const msg =
      sameTypeCount <= 1
        ? `Delete "${target.name}"? This is the only ${target.type} theme preset.`
        : `Delete theme preset "${target.name}"? This cannot be undone.`;
    if (!window.confirm(msg)) return;

    setDeletingId(target.id);
    try {
      await api.delete(`/api/templates/${target.id}`);
      const remainingAll = templates.filter((t) => t.id !== target.id);
      setTemplates(remainingAll);
      toast.success(`Deleted "${target.name}"`);

      if (selectedId === target.id) {
        const nextTabItems = remainingAll.filter((t) => t.type === activeTab);
        if (nextTabItems.length) {
          selectTemplate(nextTabItems.find((t) => t.is_default) || nextTabItems[0]);
        } else {
          setSelectedId(null);
          setName(activeTab === 'birthday' ? 'New Birthday Theme' : 'New Event Theme');
        }
      }
      // Re-sync so promoted default (if any) reflects immediately
      loadTemplates(activeTab, true);
    } catch (err) {
      toast.error(err.message || 'Could not delete theme preset.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSetDefault = async (tplId) => {
    try {
      await api.post(`/api/templates/${tplId}/set-default`, {});
      toast.success('Default template updated!');
      loadTemplates(activeTab, true);
    } catch (err) {
      toast.error(err.message || 'Could not update default.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-gold-200 flex items-center gap-2">
            <Palette className="w-6 h-6" /> Dynamic Theme & Template Builder
          </h1>
          <p className="text-sm text-amber-100/70">
            Update colors, logos, Ganpati murti PNG, footer toggles, and reusable extra layers for 1080×1920 posters.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSyncLatestMedia}
            disabled={refreshing}
            className="btn-outline text-sm"
            title="Fetch latest Logo, Ganpati Murti, Header details & Guest photos from database"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Syncing...' : 'Sync Latest Media'}
          </button>
          <button type="button" onClick={handleNewTheme} className="btn-outline text-sm">
            <Plus className="w-4 h-4" /> New Theme
          </button>
          <button type="button" onClick={handleDuplicateNew} className="btn-outline text-sm">
            <Copy className="w-4 h-4" /> Duplicate
          </button>
        </div>
      </div>

      {/* Separate Tabs: Event Visit Story vs Birthday Wish */}
      <div className="inline-flex p-1 rounded-xl bg-black/40 border border-gold-400/20 gap-1">
        <button
          type="button"
          onClick={() => handleTabSwitch('event')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'event'
              ? 'bg-gradient-to-r from-gold-300 to-gold-500 text-maroon-950 shadow'
              : 'text-amber-100/75 hover:text-gold-200'
          }`}
        >
          🎉 Event Visit Themes ({templates.filter((t) => t.type === 'event').length})
        </button>
        <button
          type="button"
          onClick={() => handleTabSwitch('birthday')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'birthday'
              ? 'bg-gradient-to-r from-gold-300 to-gold-500 text-maroon-950 shadow'
              : 'text-amber-100/75 hover:text-gold-200'
          }`}
        >
          🎂 Birthday Themes ({templates.filter((t) => t.type === 'birthday').length})
        </button>
      </div>

      {/* Preset Selector Bar */}
      <div className="flex gap-2.5 overflow-x-auto pb-2">
        {filteredTemplates.map((tpl) => (
          <div
            key={tpl.id}
            onClick={() => selectTemplate(tpl)}
            className={`shrink-0 px-4 py-2.5 rounded-xl border cursor-pointer transition-all flex items-center gap-2.5 ${
              selectedId === tpl.id
                ? 'bg-gold-400/20 border-gold-400 text-gold-200'
                : 'bg-black/30 border-gold-400/20 text-amber-100/80 hover:border-gold-400/45'
            }`}
          >
            <div>
              <p className="text-xs font-bold leading-tight">{tpl.name}</p>
              <p className="text-[10px] uppercase tracking-wider text-gold-300/80">
                {tpl.type} • {tpl.festival_year}
              </p>
            </div>
            {tpl.is_default ? (
              <Star className="w-4 h-4 fill-gold-400 text-gold-400 shrink-0" title="Default Template" />
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSetDefault(tpl.id);
                }}
                className="text-[10px] px-2 py-0.5 rounded bg-white/10 hover:bg-gold-400/20 shrink-0"
              >
                Set Default
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteTemplate(tpl);
              }}
              disabled={deletingId === tpl.id}
              title={`Delete ${tpl.name}`}
              className="p-1 rounded-lg text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/20 transition shrink-0 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {filteredTemplates.length === 0 && (
          <div className="text-xs text-amber-100/60 py-2 px-3 rounded-xl border border-dashed border-gold-400/25">
            No saved {activeTab} presets yet. Customize below and click Save Theme Preset.
          </div>
        )}
      </div>

      {/* Name / Type / Year + Quick Save/Delete */}
      <div className="glass-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
              selectedId
                ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                : 'bg-amber-500/15 border-amber-400/30 text-amber-200'
            }`}
          >
            {selectedId ? `Editing Saved Preset: ${name}` : 'New Unsaved Preset'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="btn-gold text-xs py-1.5 px-3"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : selectedId ? 'Save Changes' : 'Save New Theme'}
            </button>
            {selectedId && (
              <button
                type="button"
                onClick={() => handleDeleteTemplate()}
                disabled={deletingId === selectedId}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-rose-400/35 text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 transition disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deletingId === selectedId ? 'Deleting...' : 'Delete Theme'}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="label-text">Preset Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="input-field text-sm" />
          </div>
          <div>
            <label className="label-text">Template Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              disabled={Boolean(selectedId)}
              className="input-field text-sm"
            >
              <option value="event" className="bg-maroon-900">Event Visit Story</option>
              <option value="birthday" className="bg-maroon-900">Birthday Wish</option>
            </select>
          </div>
          <div>
            <label className="label-text">Festival Year</label>
            <input
              type="number"
              value={festivalYear}
              onChange={(e) => setFestivalYear(e.target.value)}
              className="input-field text-sm"
            />
          </div>
        </div>
      </div>

      {/* Live Person Preview Toggle */}
      <div className="glass-panel p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gold-400/15 border border-gold-400/30 flex items-center justify-center text-gold-300 shrink-0">
            <Eye className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-gold-200">Preview with Guest / Person</p>
            <p className="text-[11px] text-amber-100/65">
              Toggle any guest to preview this theme &amp; download their 1080×1920 PNG directly without modifying the saved template.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <User className="w-4 h-4 text-gold-300/70 shrink-0" />
          <select
            value={previewGuestId}
            onChange={(e) => setPreviewGuestId(e.target.value)}
            className="input-field text-xs py-2 sm:w-64"
          >
            <option value="" className="bg-maroon-900">Template Default (No Guest)</option>
            {guests.map((g) => (
              <option key={g.id} value={g.id} className="bg-maroon-900">
                {g.name_gujarati} ({g.name_english})
              </option>
            ))}
          </select>
          {previewGuestId && (
            <button
              type="button"
              onClick={() => setPreviewGuestId('')}
              className="btn-outline text-xs py-2 shrink-0"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Poster Sticky Left + Controls Right (Laptop) / Poster Top + Controls Below (Mobile) */}
      <CanvasEditor
        theme={theme}
        assets={assets}
        footer={footer}
        layers={displayLayers}
        onLayersChange={handleLayersChange}
        onAssetsChange={setAssets}
        onSave={handleSave}
        saving={saving}
        saveLabel="Save Theme Preset"
        sideControls={
          <ThemeControls
            theme={theme}
            onThemeChange={setTheme}
            assets={assets}
            onAssetsChange={setAssets}
            footer={footer}
            onFooterChange={setFooter}
          />
        }
      />
    </div>
  );
}
