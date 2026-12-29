import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Image as ImageIcon, Save, Sparkles, Upload } from 'lucide-react';
import { api, uploadImageToCloudinary } from '../lib/api';
import { DEFAULT_ASSETS } from '../lib/gujarati';

export default function Assets() {
  const [templates, setTemplates] = useState([]);
  const [assets, setAssets] = useState({ ...DEFAULT_ASSETS });
  const [selectedYear, setSelectedYear] = useState(String(new Date().getFullYear()));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState(null);

  useEffect(() => {
    api
      .get('/api/templates', { skipCache: true })
      .then((data) => {
        const list = data || [];
        setTemplates(list);
        const def = list.find((t) => t.type === 'event' && t.is_default) || list[0];
        if (def?.assets_json) {
          setAssets({ ...DEFAULT_ASSETS, ...def.assets_json });
        }
      })
      .catch((err) => toast.error(err.message || 'Could not load global assets.'))
      .finally(() => setLoading(false));
  }, []);

  const handleUploadAsset = async (key, file, publicId) => {
    if (!file) return;
    setUploadingKey(key);
    try {
      const res = await uploadImageToCloudinary(file, 'templates', publicId);
      const freshUrl = `${res.url}?v=${Date.now()}`;
      setAssets((prev) => ({ ...prev, [key]: freshUrl }));
      toast.success(key === 'logo_url' ? 'Official logo uploaded & overwritten!' : `Murti (${selectedYear}) uploaded!`);
    } catch (err) {
      toast.error(err.message || 'Upload failed.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleApplyGlobally = async (e) => {
    e.preventDefault();
    if (!templates.length) {
      toast.error('No templates found to update.');
      return;
    }
    setSaving(true);
    try {
      await Promise.all(
        templates.map((tpl) => {
          const mergedAssets = {
            ...(tpl.assets_json || {}),
            ...assets,
            // Preserve Event vs Birthday year row toggle
            show_year_row: tpl.type === 'event' ? assets.show_year_row !== false : false,
          };
          return api.put(`/api/templates/${tpl.id}`, {
            festival_year: Number(selectedYear) || tpl.festival_year || 2026,
            assets_json: mergedAssets,
          });
        })
      );
      toast.success(`Global assets applied to all ${templates.length} template(s)!`);
    } catch (err) {
      toast.error(err.message || 'Could not update templates.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-gold-200 flex items-center gap-2">
            <ImageIcon className="w-6 h-6" /> Global Assets &amp; Yearly Murti
          </h1>
          <p className="text-sm text-amber-100/70">
            Update the official Mandal Logo, current year Ganpati Dada Murti, Festival Year &amp; Header details once — applies everywhere.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-amber-100/60">Loading global assets...</div>
      ) : (
        <form onSubmit={handleApplyGlobally} className="space-y-5">
          {/* Logo & Yearly Murti Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Mandal Logo Card */}
            <div className="glass-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-gold-200">Official Mandal Logo</h2>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-gold-400/15 text-gold-300 border border-gold-400/30">
                  Overwrites
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div className="w-32 h-32 rounded-2xl bg-black/40 border border-gold-400/25 flex items-center justify-center p-2 shrink-0">
                  <img
                    src={assets.logo_url || '/assets/dcr-logo.png'}
                    alt="Official Logo"
                    className="w-full h-full object-contain"
                    style={{
                      borderRadius: `${assets.logo_radius ?? 0}px`,
                      border:
                        Number(assets.logo_border_width ?? 0) > 0
                          ? `${assets.logo_border_width}px solid ${assets.logo_border_color || '#F5C451'}`
                          : 'none',
                      filter:
                        Number(assets.logo_glow_blur ?? 0) > 0
                          ? `drop-shadow(0 0 ${Math.min(Number(assets.logo_glow_blur), 16)}px ${assets.logo_glow_color || '#F5C451'})`
                          : 'none',
                    }}
                  />
                </div>
                <div className="flex-1 w-full space-y-3 text-center sm:text-left">
                  <p className="text-xs text-amber-100/70">
                    Used on every Event Visit Story, Birthday poster, and header.
                  </p>
                  <label className="btn-outline text-xs cursor-pointer">
                    <Upload className="w-4 h-4" />
                    {uploadingKey === 'logo_url' ? 'Uploading...' : 'Upload / Replace Logo PNG'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleUploadAsset('logo_url', e.target.files?.[0], 'dcr_logo_official')}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Yearly Ganpati Dada Murti Card */}
            <div className="glass-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-base text-gold-200">
                  Ganpati Dada Murti ({selectedYear})
                </h2>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="input-field py-1 px-2.5 text-xs w-28"
                >
                  {[2025, 2026, 2027, 2028, 2029, 2030].map((yr) => (
                    <option key={yr} value={yr} className="bg-maroon-900">
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div className="w-32 h-40 rounded-2xl bg-black/40 border border-gold-400/25 flex items-center justify-center p-2 shrink-0">
                  <img
                    src={assets.murti_url || '/assets/murti-2026.png'}
                    alt="Ganpati Murti"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="flex-1 w-full space-y-3 text-center sm:text-left">
                  <p className="text-xs text-amber-100/70">
                    Upload a transparent PNG of this year&apos;s Bappa Murti. Saved under{' '}
                    <code className="text-gold-300">murti_{selectedYear}</code>.
                  </p>
                  <label className="btn-gold text-xs cursor-pointer">
                    <Sparkles className="w-4 h-4" />
                    {uploadingKey === 'murti_url' ? 'Uploading...' : `Upload ${selectedYear} Murti PNG`}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        handleUploadAsset('murti_url', e.target.files?.[0], `murti_${selectedYear}`)
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Global Mandal Header Details */}
          <div className="glass-card p-5 space-y-4">
            <h2 className="font-display font-bold text-base text-gold-200">
              Global Header Text &amp; Festival Year
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="label-text">Mandal Title</label>
                <input
                  value={assets.title || ''}
                  onChange={(e) => setAssets({ ...assets, title: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="label-text">Subtitle</label>
                <input
                  value={assets.subtitle || ''}
                  onChange={(e) => setAssets({ ...assets, subtitle: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="label-text">City</label>
                <input
                  value={assets.city || ''}
                  onChange={(e) => setAssets({ ...assets, city: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="label-text">Festival Year (Gujarati)</label>
                <input
                  value={assets.festival_year || ''}
                  onChange={(e) => setAssets({ ...assets, festival_year: e.target.value })}
                  placeholder="૨૦૨૬"
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="label-text">Year Count (Gujarati)</label>
                <input
                  value={assets.year_count || ''}
                  onChange={(e) => setAssets({ ...assets, year_count: e.target.value })}
                  placeholder="૧૯ મું"
                  className="input-field text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-gold-400/15">
              <button type="submit" disabled={saving || Boolean(uploadingKey)} className="btn-gold">
                <Save className="w-4 h-4" />
                {saving ? 'Applying to All Templates...' : 'Save & Apply to All Templates'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
