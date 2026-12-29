import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Eye, Palette, Plus, Star, User } from 'lucide-react';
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

  const [name, setName] = useState('New Theme Preset');
  const [type, setType] = useState('event');
  const [festivalYear, setFestivalYear] = useState(2026);
  const [theme, setTheme] = useState({ ...THEME_PRESETS[0] });
  const [assets, setAssets] = useState({ ...DEFAULT_ASSETS });
  const [footer, setFooter] = useState({ ...DEFAULT_FOOTER });
  const [layers, setLayers] = useState([]);

  const loadTemplates = async (tabOverride) => {
    try {
      const data = await api.get('/api/templates');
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

  const handleDuplicateNew = () => {
    setSelectedId(null);
    setName(`${name} (Copy)`);
    toast('Editing as a new preset. Click Save Theme Preset to store.');
  };

  const handleSetDefault = async (tplId) => {
    try {
      await api.post(`/api/templates/${tplId}/set-default`, {});
      toast.success('Default template updated!');
      loadTemplates();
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
        <button type="button" onClick={handleDuplicateNew} className="btn-outline text-sm">
          <Plus className="w-4 h-4" /> Save as New Preset
        </button>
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
              <Star className="w-4 h-4 fill-gold-400 text-gold-400" title="Default Template" />
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSetDefault(tpl.id);
                }}
                className="text-[10px] px-2 py-0.5 rounded bg-white/10 hover:bg-gold-400/20"
              >
                Set Default
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Name / Type / Year */}
      <div className="glass-panel p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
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

      <ThemeControls
        theme={theme}
        onThemeChange={setTheme}
        assets={assets}
        onAssetsChange={setAssets}
        footer={footer}
        onFooterChange={setFooter}
      />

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

      <CanvasEditor
        theme={theme}
        assets={assets}
        footer={footer}
        layers={displayLayers}
        onLayersChange={handleLayersChange}
        onSave={handleSave}
        saving={saving}
        saveLabel="Save Theme Preset"
      />
    </div>
  );
}
