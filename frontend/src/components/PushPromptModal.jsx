import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BellRing } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getCurrentPushSubscription, subscribeToWebPush } from '../lib/push';
import Modal from './Modal';

export default function PushPromptModal() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const storageKey = user?.id ? `dcr_push_prompt_handled_${user.id}` : null;

  useEffect(() => {
    if (!user?.id || !storageKey) return;
    if (typeof window === 'undefined') return;
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      return;
    }
    if (localStorage.getItem(storageKey)) return;
    if (Notification.permission === 'denied') {
      localStorage.setItem(storageKey, 'denied');
      return;
    }

    let active = true;
    const timer = setTimeout(() => {
      getCurrentPushSubscription()
        .then((sub) => {
          if (!active) return;
          if (sub) {
            localStorage.setItem(storageKey, 'enabled');
          } else {
            setOpen(true);
          }
        })
        .catch(() => {});
    }, 900);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [user?.id, storageKey]);

  const handleEnable = async () => {
    setBusy(true);
    try {
      await subscribeToWebPush();
      if (storageKey) localStorage.setItem(storageKey, 'enabled');
      setOpen(false);
      toast.success('Daily 9 AM IST birthday alerts enabled & saved!');
    } catch (err) {
      if (Notification.permission === 'denied' && storageKey) {
        localStorage.setItem(storageKey, 'denied');
      }
      toast.error(err.message || 'Could not enable notifications.');
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDismiss = () => {
    if (storageKey) localStorage.setItem(storageKey, 'dismissed');
    setOpen(false);
  };

  return (
    <Modal open={open} title="Enable Birthday Alerts" onClose={handleDismiss} maxWidth="max-w-md">
      <div className="space-y-4 text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gold-400/15 border border-gold-400/35 flex items-center justify-center text-gold-300">
          <BellRing className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <h4 className="font-display font-bold text-lg text-amber-50">
            Stay Ready for Every Birthday 🎂
          </h4>
          <p className="text-xs text-amber-100/75 leading-relaxed">
            Allow notifications to receive a daily <strong>9:00 AM IST</strong> alert whenever a guest has a birthday today or tomorrow. Your subscription is securely stored in the database.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button type="button" onClick={handleDismiss} className="btn-outline flex-1 text-xs">
            Not Now
          </button>
          <button type="button" onClick={handleEnable} disabled={busy} className="btn-gold flex-1 text-xs">
            {busy ? 'Enabling...' : 'Enable Notifications'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
