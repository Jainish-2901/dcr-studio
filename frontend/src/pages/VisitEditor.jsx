import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';
import { DEFAULT_ASSETS, DEFAULT_FOOTER, mergeVisitLayers, THEME_PRESETS } from '../lib/gujarati';
import CanvasEditor from '../components/CanvasEditor';

export default function VisitEditor() {
  const { id } = useParams();
  const [visit, setVisit] = useState(null);
  const [template, setTemplate] = useState(null);
  const [layers, setLayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rendering, setRendering] = useState(false);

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

      <CanvasEditor
        theme={template?.theme_json || THEME_PRESETS[0]}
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
