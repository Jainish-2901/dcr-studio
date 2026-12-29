import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { DEFAULT_ASSETS, DEFAULT_FOOTER, mergeBirthdayLayers, THEME_PRESETS } from '../lib/gujarati';
import CanvasEditor from '../components/CanvasEditor';

export default function BirthdayEditor() {
  const { guestId } = useParams();
  const [guest, setGuest] = useState(null);
  const [template, setTemplate] = useState(null);
  const [layers, setLayers] = useState([]);
  const [wishText, setWishText] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [wishBusy, setWishBusy] = useState(false);

  const currentYear = new Date().getFullYear();

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get(`/api/guests/${guestId}`),
      api.get('/api/templates?type=birthday'),
    ])
      .then(([g, tpls]) => {
        if (!active) return;
        const defaultTpl = tpls?.find((t) => t.is_default) || tpls?.[0] || null;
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

  const handleRenderAndSend = async () => {
    setRendering(true);
    try {
      const res = await api.post(`/api/birthdays/${guestId}/render`, {
        template_id: template?.id,
        custom_layers_json: layers,
        ai_wish_text: wishText,
        send_telegram: true,
      });
      setPosterUrl(res.poster_url);
      toast.success(
        res.telegram_sent
          ? 'Birthday PNG overwritten in Cloudinary & sent to Telegram!'
          : 'Birthday PNG overwritten in Cloudinary!'
      );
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
        <div className="flex items-center gap-2">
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
