import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Upload } from 'lucide-react';
import { uploadImageToCloudinary } from '../lib/api';
import { THEME_PRESETS } from '../lib/gujarati';

export default function ThemeControls({
  theme,
  onThemeChange,
  assets,
  onAssetsChange,
  footer,
  onFooterChange,
}) {
  const [uploadingKey, setUploadingKey] = useState(null);

  const handleAssetUpload = async (key, file) => {
    if (!file) return;
    setUploadingKey(key);
    try {
      const res = await uploadImageToCloudinary(file, 'templates');
      onAssetsChange({ ...assets, [key]: res.url });
      toast.success('Template asset uploaded to Cloudinary!');
    } catch (err) {
      toast.error(err.message || 'Asset upload failed.');
    } finally {
      setUploadingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Theme Presets & Colors */}
      <div className="glass-panel p-4 space-y-3">
        <h3 className="font-display font-bold text-sm text-gold-200">Color Theme & Gradient</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                onThemeChange({
                  mode: preset.mode,
                  preset: preset.id,
                  primary_color: preset.primary_color,
                  glow_color: preset.glow_color,
                  accent_color: preset.accent_color,
                  murti_glow_color: preset.murti_glow_color || '#FFE8A8',
                  murti_glow_intensity: preset.murti_glow_intensity ?? 55,
                  murti_glow_radius: preset.murti_glow_radius ?? 460,
                })
              }
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-2 ${
                theme.preset === preset.id
                  ? 'border-gold-400 bg-gold-400/15 text-gold-200'
                  : 'border-gold-400/15 bg-black/25 text-amber-100/80 hover:border-gold-400/40'
              }`}
            >
              <span
                className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                style={{
                  background: `radial-gradient(circle, ${preset.glow_color}, ${preset.primary_color})`,
                }}
              />
              <span className="truncate">{preset.label}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div>
            <label className="label-text">Mode</label>
            <select
              value={theme.mode || 'radial'}
              onChange={(e) => onThemeChange({ ...theme, mode: e.target.value })}
              className="input-field text-xs"
            >
              <option value="radial" className="bg-maroon-900">Radial Gradient</option>
              <option value="solid" className="bg-maroon-900">Solid Color</option>
            </select>
          </div>
          <div>
            <label className="label-text">Primary</label>
            <input
              type="color"
              value={theme.primary_color || '#2A060B'}
              onChange={(e) => onThemeChange({ ...theme, primary_color: e.target.value, preset: 'custom' })}
              className="w-full h-10 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
            />
          </div>
          <div>
            <label className="label-text">Glow</label>
            <input
              type="color"
              value={theme.glow_color || '#7F1422'}
              onChange={(e) => onThemeChange({ ...theme, glow_color: e.target.value, preset: 'custom' })}
              className="w-full h-10 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
            />
          </div>
          <div>
            <label className="label-text">Accent</label>
            <input
              type="color"
              value={theme.accent_color || '#F5C451'}
              onChange={(e) => onThemeChange({ ...theme, accent_color: e.target.value, preset: 'custom' })}
              className="w-full h-10 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Header Assets & Text */}
      <div className="glass-panel p-4 space-y-3">
        <h3 className="font-display font-bold text-sm text-gold-200">
          Header Logo, Current Year Ganpati Murti &amp; Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-black/30 border border-gold-400/20">
            <img
              src={assets.logo_url || '/assets/dcr-logo.png'}
              alt="Mandal Logo"
              className="w-16 h-16 rounded-xl object-contain bg-black/40 border border-gold-400/25 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-xs font-semibold text-amber-50">Mandal Logo PNG</p>
              <label className="btn-outline text-[11px] py-1.5 px-2.5 cursor-pointer w-full">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingKey === 'logo_url' ? 'Uploading...' : 'Change Logo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleAssetUpload('logo_url', e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-xl bg-black/30 border border-gold-400/20">
            <img
              src={assets.murti_url || '/assets/murti-2026.png'}
              alt="Current Year Ganpati Murti"
              className="w-16 h-16 rounded-xl object-contain bg-black/40 border border-gold-400/25 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-xs font-semibold text-amber-50">
                Ganpati Dada Murti ({assets.festival_year || '૨૦૨૬'})
              </p>
              <label className="btn-gold text-[11px] py-1.5 px-2.5 cursor-pointer w-full">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingKey === 'murti_url' ? 'Uploading...' : 'Upload Yearly Murti'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleAssetUpload('murti_url', e.target.files?.[0])}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label-text">Title</label>
            <input
              value={assets.title || ''}
              onChange={(e) => onAssetsChange({ ...assets, title: e.target.value })}
              className="input-field text-sm"
            />
          </div>
          <div>
            <label className="label-text">Subtitle</label>
            <input
              value={assets.subtitle || ''}
              onChange={(e) => onAssetsChange({ ...assets, subtitle: e.target.value })}
              className="input-field text-sm"
            />
          </div>
          <div>
            <label className="label-text">City</label>
            <input
              value={assets.city || ''}
              onChange={(e) => onAssetsChange({ ...assets, city: e.target.value })}
              className="input-field text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label-text">Festival Year</label>
              <input
                value={assets.festival_year || ''}
                onChange={(e) => onAssetsChange({ ...assets, festival_year: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-text">Year Count</label>
              <input
                value={assets.year_count || ''}
                onChange={(e) => onAssetsChange({ ...assets, year_count: e.target.value })}
                className="input-field text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Divine Glow / Roshni Behind Ganpati Dada + Murti Scale */}
      <div className="glass-panel p-4 space-y-3">
        <h3 className="font-display font-bold text-sm text-gold-200">
          Ganpati Dada Size &amp; Divine Glow (રોશની)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="label-text">Roshni Color</label>
            <input
              type="color"
              value={theme.murti_glow_color || '#FFE8A8'}
              onChange={(e) => onThemeChange({ ...theme, murti_glow_color: e.target.value })}
              className="w-full h-10 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
            />
          </div>
          <div>
            <label className="label-text">Glow Intensity ({theme.murti_glow_intensity ?? 55}%)</label>
            <input
              type="range"
              min={0}
              max={100}
              value={theme.murti_glow_intensity ?? 55}
              onChange={(e) => onThemeChange({ ...theme, murti_glow_intensity: Number(e.target.value) })}
              className="w-full accent-gold-400 mt-2"
            />
          </div>
          <div>
            <label className="label-text">Glow Spread ({theme.murti_glow_radius ?? 460}px)</label>
            <input
              type="range"
              min={220}
              max={700}
              step={10}
              value={theme.murti_glow_radius ?? 460}
              onChange={(e) => onThemeChange({ ...theme, murti_glow_radius: Number(e.target.value) })}
              className="w-full accent-gold-400 mt-2"
            />
          </div>
          <div>
            <label className="label-text">Murti Size ({Math.round((assets.murti_scale ?? 1) * 100)}%)</label>
            <input
              type="range"
              min={0.7}
              max={1.3}
              step={0.02}
              value={assets.murti_scale ?? 1}
              onChange={(e) => onAssetsChange({ ...assets, murti_scale: Number(e.target.value) })}
              className="w-full accent-gold-400 mt-2"
            />
          </div>
          <div>
            <label className="label-text">Murti Up/Down ({assets.murti_offset_y ?? 0}px)</label>
            <input
              type="range"
              min={-160}
              max={160}
              step={4}
              value={assets.murti_offset_y ?? 0}
              onChange={(e) => onAssetsChange({ ...assets, murti_offset_y: Number(e.target.value) })}
              className="w-full accent-gold-400 mt-2"
            />
          </div>
          <div>
            <label className="label-text">Murti Left/Right ({assets.murti_offset_x ?? 0}px)</label>
            <input
              type="range"
              min={-140}
              max={140}
              step={4}
              value={assets.murti_offset_x ?? 0}
              onChange={(e) => onAssetsChange({ ...assets, murti_offset_x: Number(e.target.value) })}
              className="w-full accent-gold-400 mt-2"
            />
          </div>
        </div>
      </div>

      {/* Logo Border & Glow Controls */}
      <div className="glass-panel p-4 space-y-3">
        <h3 className="font-display font-bold text-sm text-gold-200">
          Logo Border, Radius &amp; Glow
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label className="label-text">Border W</label>
            <input
              type="number"
              min={0}
              max={16}
              value={assets.logo_border_width ?? 0}
              onChange={(e) => onAssetsChange({ ...assets, logo_border_width: Number(e.target.value) })}
              className="input-field text-xs"
            />
          </div>
          <div>
            <label className="label-text">Border Color</label>
            <input
              type="color"
              value={assets.logo_border_color || '#F5C451'}
              onChange={(e) => onAssetsChange({ ...assets, logo_border_color: e.target.value })}
              className="w-full h-9 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
            />
          </div>
          <div>
            <label className="label-text">Radius</label>
            <input
              type="number"
              min={0}
              max={100}
              value={assets.logo_radius ?? 0}
              onChange={(e) => onAssetsChange({ ...assets, logo_radius: Number(e.target.value) })}
              className="input-field text-xs"
            />
          </div>
          <div>
            <label className="label-text">Glow Color</label>
            <input
              type="color"
              value={assets.logo_glow_color || '#F5C451'}
              onChange={(e) => onAssetsChange({ ...assets, logo_glow_color: e.target.value })}
              className="w-full h-9 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
            />
          </div>
          <div>
            <label className="label-text">Glow ({assets.logo_glow_blur ?? 14}px)</label>
            <input
              type="range"
              min={0}
              max={40}
              value={assets.logo_glow_blur ?? 14}
              onChange={(e) => onAssetsChange({ ...assets, logo_glow_blur: Number(e.target.value) })}
              className="w-full accent-gold-400 mt-2"
            />
          </div>
        </div>
      </div>

      {/* Footer Checkboxes */}
      <div className="glass-panel p-4 space-y-3">
        <h3 className="font-display font-bold text-sm text-gold-200">Footer Toggles</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs text-amber-100/90">
          {[
            ['show_bhakt_line', 'Bhakt Line'],
            ['show_live_badge', 'LIVE Badge'],
            ['show_youtube', 'YouTube'],
            ['show_instagram', 'Instagram'],
            ['show_facebook', 'Facebook'],
            ['show_website', 'Show Website'],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(footer[key])}
                onChange={(e) => onFooterChange({ ...footer, [key]: e.target.checked })}
                className="rounded accent-gold-400 w-4 h-4"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="label-text">Bhakt Line Text</label>
            <input
              value={footer.bhakt_line_text || ''}
              onChange={(e) => onFooterChange({ ...footer, bhakt_line_text: e.target.value })}
              className="input-field text-sm"
            />
          </div>
          <div>
            <label className="label-text">Social Handle</label>
            <input
              value={footer.social_handle || ''}
              onChange={(e) => onFooterChange({ ...footer, social_handle: e.target.value })}
              className="input-field text-sm"
            />
          </div>
          {footer.show_website && (
            <div className="sm:col-span-2">
              <label className="label-text">Website URL</label>
              <input
                value={footer.website_url || ''}
                onChange={(e) => onFooterChange({ ...footer, website_url: e.target.value })}
                className="input-field text-sm"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
