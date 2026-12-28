import React from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, title, onClose, children, maxWidth = 'max-w-xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className={`glass-card w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gold-400/15">
          <h3 className="font-display font-bold text-lg text-gold-200">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-amber-100/70 hover:text-gold-200 hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
