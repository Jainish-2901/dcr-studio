import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Palette, Shield, Sliders, Sparkles, Type, Upload } from 'lucide-react';
import { uploadImageToCloudinary } from '../lib/api';
import { THEME_PRESETS } from '../lib/gujarati';
import RangeControl from './RangeControl';

const TABS = [
  { id: 'colors', label: 'Colors', icon: Palette },
  { id: 'dada', label: 'Dada & Roshni', icon: Sparkles },
  { id: 'logo', label: 'Logo', icon: Shield },
  { id: 'footer', label: 'Footer', icon: Type },
];

export default function ThemeControls({
  theme,
  onThemeChange,
  assets,
  onAssetsChange,
  footer,
  onFooterChange,
}) {
  const [section, setSection] = useState('colors');
  const [uploadingKey, setUploadingKey] = useState(null);

  const handleAssetUpload = async (key, file) => {
    if (!file) return;
    setUploadingKey(key);
    try {
      const res = await uploadImageToCloudinary(
        file,
        'templates',
        key === 'logo_url' ? 'dcr_logo_official' : undefined
      );
      onAssetsChange({ ...assets, [key]: `${res.url}?v=${Date.now()}` });
      toast.success('Template asset uploaded!');
    } catch (err) {
      toast.error(err.message || 'Asset upload failed.');
    } finally {
      setUploadingKey(null);
    }
  };

  return (
    <div className="glass-card p-4 space-y-4">
      {/* Compact Friendly Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gold-400/15">
        <div className="inline-flex flex-wrap gap-1.5">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                section === id
                  ? 'bg-gradient-to-r from-gold-300 to-gold-500 text-maroon-950 shadow'
                  : 'bg-black/30 text-amber-100/75 border border-gold-400/15 hover:border-gold-400/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-amber-100/55">
          <Sliders className="w-3.5 h-3.5" /> Manage theme easily
        </span>
      </div>

      {/* Tab 1: Colors & Background Gradient */}
      {section === 'colors' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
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

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
              <label className="label-text">Center Glow</label>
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
      )}

      {/* Tab 2: Ganpati Dada Size, X/Y Position & Roshni Glow */}
      {section === 'dada' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-3 p-3 rounded-xl bg-black/30 border border-gold-400/20">
            <img
              src={assets.murti_url || '/assets/murti-2026.png'}
              alt="Ganpati Murti"
              className="w-16 h-20 rounded-xl object-contain bg-black/40 border border-gold-400/25 shrink-0"
            />
            <div className="flex-1 text-center sm:text-left">
              <p className="text-xs font-semibold text-amber-50">
                Ganpati Dada Murti ({assets.festival_year || '૨૦૨૬'})
              </p>
              <p className="text-[11px] text-amber-100/60 mt-0.5">
                Tip: Manage yearly murti photos globally from the <strong>Assets</strong> tab too!
              </p>
            </div>
            <label className="btn-gold text-xs py-2 px-3 cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              {uploadingKey === 'murti_url' ? 'Uploading...' : 'Change Murti'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleAssetUpload('murti_url', e.target.files?.[0])}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="label-text">Glow Color</label>
              <input
                type="color"
                value={theme.murti_glow_color || '#FFE8A8'}
                onChange={(e) => onThemeChange({ ...theme, murti_glow_color: e.target.value })}
                className="w-full h-10 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
              />
            </div>
            <RangeControl
              label={`Glow Intensity (${theme.murti_glow_intensity ?? 55}%)`}
              value={theme.murti_glow_intensity ?? 55}
              min={0}
              max={100}
              step={2}
              onChange={(val) => onThemeChange({ ...theme, murti_glow_intensity: val })}
            />
            <RangeControl
              label={`Glow Spread (${theme.murti_glow_radius ?? 460}px)`}
              value={theme.murti_glow_radius ?? 460}
              min={220}
              max={700}
              step={10}
              onChange={(val) => onThemeChange({ ...theme, murti_glow_radius: val })}
            />
            <RangeControl
              label={`Murti Size (${Math.round((assets.murti_scale ?? 1) * 100)}%)`}
              value={assets.murti_scale ?? 1}
              min={0.7}
              max={1.3}
              step={0.02}
              onChange={(val) => onAssetsChange({ ...assets, murti_scale: val })}
            />
            <RangeControl
              label={`Up / Down Y (${assets.murti_offset_y ?? 0}px)`}
              value={assets.murti_offset_y ?? 0}
              min={-160}
              max={160}
              step={4}
              onChange={(val) => onAssetsChange({ ...assets, murti_offset_y: val })}
            />
            <RangeControl
              label={`Left / Right X (${assets.murti_offset_x ?? 0}px)`}
              value={assets.murti_offset_x ?? 0}
              min={-140}
              max={140}
              step={4}
              onChange={(val) => onAssetsChange({ ...assets, murti_offset_x: val })}
            />
          </div>

          {/* Independent Roshni Rays Controls */}
          <div className="pt-3 border-t border-gold-400/15 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-gold-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Roshni Rays Controls
              </p>
              <label className="inline-flex items-center gap-2 text-xs text-amber-100/90 cursor-pointer">
                <input
                  type="checkbox"
                  checked={theme.rays_enabled !== false}
                  onChange={(e) => onThemeChange({ ...theme, rays_enabled: e.target.checked })}
                  className="rounded accent-gold-400 w-4 h-4"
                />
                <span>Show Rays</span>
              </label>
            </div>

            {theme.rays_enabled !== false && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="label-text">Rays Color</label>
                  <input
                    type="color"
                    value={theme.rays_color || theme.murti_glow_color || '#FFE8A8'}
                    onChange={(e) => onThemeChange({ ...theme, rays_color: e.target.value })}
                    className="w-full h-10 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
                  />
                </div>
                <RangeControl
                  label={`Rays Intensity (${theme.rays_intensity ?? theme.murti_glow_intensity ?? 55}%)`}
                  value={theme.rays_intensity ?? theme.murti_glow_intensity ?? 55}
                  min={0}
                  max={100}
                  step={2}
                  onChange={(val) => onThemeChange({ ...theme, rays_intensity: val })}
                />
                <RangeControl
                  label={`Rays Count (${theme.rays_count ?? 24})`}
                  value={theme.rays_count ?? 24}
                  min={8}
                  max={48}
                  step={2}
                  onChange={(val) => onThemeChange({ ...theme, rays_count: val })}
                />
                <RangeControl
                  label={`Rays Length (${theme.rays_length ?? Math.round((theme.murti_glow_radius ?? 460) * 1.3)}px)`}
                  value={theme.rays_length ?? Math.round((theme.murti_glow_radius ?? 460) * 1.3)}
                  min={250}
                  max={900}
                  step={10}
                  onChange={(val) => onThemeChange({ ...theme, rays_length: val })}
                />
                <RangeControl
                  label={`Rays Width (${theme.rays_width ?? 28}px)`}
                  value={theme.rays_width ?? 28}
                  min={8}
                  max={60}
                  step={2}
                  onChange={(val) => onThemeChange({ ...theme, rays_width: val })}
                />
                <RangeControl
                  label={`Rays Rotate (${theme.rays_rotation ?? 0}°)`}
                  value={theme.rays_rotation ?? 0}
                  min={0}
                  max={360}
                  step={5}
                  onChange={(val) => onThemeChange({ ...theme, rays_rotation: val })}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Logo Border, Radius & Glow + Header Text */}
      {section === 'logo' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-3 p-3 rounded-xl bg-black/30 border border-gold-400/20">
            <img
              src={assets.logo_url || '/assets/dcr-logo.png'}
              alt="Logo"
              className="w-16 h-16 rounded-xl object-contain bg-black/40 border border-gold-400/25 shrink-0"
            />
            <div className="flex-1 text-center sm:text-left">
              <p className="text-xs font-semibold text-amber-50">Official Mandal Logo PNG</p>
              <p className="text-[11px] text-amber-100/60 mt-0.5">Adjust border, corner radius &amp; outer glow below.</p>
            </div>
            <label className="btn-outline text-xs py-2 px-3 cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              {uploadingKey === 'logo_url' ? 'Uploading...' : 'Change Logo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleAssetUpload('logo_url', e.target.files?.[0])}
              />
            </label>
          </div>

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
            <RangeControl
              label={`Glow (${assets.logo_glow_blur ?? 14}px)`}
              value={assets.logo_glow_blur ?? 14}
              min={0}
              max={40}
              step={1}
              onChange={(val) => onAssetsChange({ ...assets, logo_glow_blur: val })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-gold-400/15">
            <RangeControl
              label={`Logo X (${assets.logo_x ?? 44})`}
              value={assets.logo_x ?? 44}
              min={0}
              max={900}
              step={4}
              onChange={(val) => onAssetsChange({ ...assets, logo_x: val })}
            />
            <RangeControl
              label={`Logo Y (${assets.logo_y ?? 36})`}
              value={assets.logo_y ?? 36}
              min={0}
              max={600}
              step={4}
              onChange={(val) => onAssetsChange({ ...assets, logo_y: val })}
            />
            <RangeControl
              label={`Logo Size (${assets.logo_size ?? 175})`}
              value={assets.logo_size ?? 175}
              min={80}
              max={320}
              step={4}
              onChange={(val) => onAssetsChange({ ...assets, logo_size: val })}
            />
            <RangeControl
              label={`Header Y (${assets.header_y ?? 48})`}
              value={assets.header_y ?? 48}
              min={0}
              max={300}
              step={4}
              onChange={(val) => onAssetsChange({ ...assets, header_y: val })}
            />
            <RangeControl
              label={`Title Size (${assets.title_size ?? 72})`}
              value={assets.title_size ?? 72}
              min={42}
              max={110}
              step={2}
              onChange={(val) => onAssetsChange({ ...assets, title_size: val })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-gold-400/15">
            <div>
              <label className="label-text">Title</label>
              <input
                value={assets.title || ''}
                onChange={(e) => onAssetsChange({ ...assets, title: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <div className="lg:col-span-2">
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
      )}

      {/* Tab 4: Footer Checkboxes & Text */}
      {section === 'footer' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs text-amber-100/90">
            {[
              ['show_bhakt_line', 'Bhakt Line'],
              ['show_live_badge', 'LIVE Badge'],
              ['show_youtube', 'YouTube'],
              ['show_instagram', 'Instagram'],
              ['show_facebook', 'Facebook'],
              ['show_website', 'Show Website'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-black/25 border border-gold-400/15">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-text">Bhakt Line Text (multi-line supported)</label>
              <textarea
                rows={2}
                value={footer.bhakt_line_text || ''}
                onChange={(e) => onFooterChange({ ...footer, bhakt_line_text: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <div className="space-y-3">
              <div>
                <label className="label-text">Social Handle</label>
                <input
                  value={footer.social_handle || ''}
                  onChange={(e) => onFooterChange({ ...footer, social_handle: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
              {footer.show_website && (
                <div>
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-gold-400/15">
            <RangeControl
              label={`Footer Up/Down (${footer.footer_offset_y ?? 0}px)`}
              value={footer.footer_offset_y ?? 0}
              min={-140}
              max={40}
              step={2}
              onChange={(val) => onFooterChange({ ...footer, footer_offset_y: val })}
            />
            <RangeControl
              label={`Bhakt Text Size (${footer.bhakt_font_size ?? 26}px)`}
              value={footer.bhakt_font_size ?? 26}
              min={18}
              max={42}
              step={1}
              onChange={(val) => onFooterChange({ ...footer, bhakt_font_size: val })}
            />
            <RangeControl
              label={`Handle Size (${footer.handle_font_size ?? 28}px)`}
              value={footer.handle_font_size ?? 28}
              min={18}
              max={44}
              step={1}
              onChange={(val) => onFooterChange({ ...footer, handle_font_size: val })}
            />
          </div>
        </div>
      )}
    </div>
  );
}
