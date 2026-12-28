import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

const DISMISS_KEY = 'dcr_pwa_prompt_dismissed';

export default function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Already installed as standalone PWA
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    if (isStandalone) return;

    // Already dismissed previously
    if (localStorage.getItem(DISMISS_KEY)) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(iosDevice);

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setVisible(true);
    };

    const handleInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
      localStorage.setItem(DISMISS_KEY, 'installed');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    // Show manual Share -> Add to Home Screen guide on iOS Safari
    let iosTimer;
    if (iosDevice) {
      iosTimer = setTimeout(() => setVisible(true), 1200);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      if (iosTimer) clearTimeout(iosTimer);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      localStorage.setItem(DISMISS_KEY, 'installed');
    }
    setDeferredPrompt(null);
    setVisible(false);
  };

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, 'dismissed');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 z-50 sm:w-96 animate-fade-in">
      <div className="glass-card p-4 border-gold-400/35 flex items-center gap-3.5 shadow-2xl shadow-black/60">
        <img
          src="/assets/dcr-logo.png"
          alt="DCR Studio"
          className="w-12 h-12 rounded-full object-contain shrink-0 bg-black/30 border border-gold-400/30"
        />
        <div className="min-w-0 flex-1">
          <p className="font-display font-bold text-sm text-gold-200 leading-tight">
            Install DCR Studio
          </p>
          {isIos && !deferredPrompt ? (
            <p className="text-[11px] text-amber-100/75 mt-1 flex items-center gap-1 flex-wrap">
              Tap <Share className="w-3.5 h-3.5 inline text-gold-300" /> then{' '}
              <strong className="text-gold-200">Add to Home Screen</strong>
            </p>
          ) : (
            <p className="text-[11px] text-amber-100/75 mt-0.5">
              Quick app access &amp; instant birthday alerts on your phone.
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="btn-gold text-xs py-1.5 px-3"
            >
              <Download className="w-3.5 h-3.5" /> Install
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close install prompt"
            className="p-1.5 rounded-lg text-amber-100/65 hover:text-gold-200 hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
