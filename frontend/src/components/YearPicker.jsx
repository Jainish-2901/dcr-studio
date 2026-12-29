import React, { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

export default function YearPicker({ value, onChange, allowAll = true }) {
  const currentYear = new Date().getFullYear();
  const [open, setOpen] = useState(false);
  const [decadeStart, setDecadeStart] = useState(
    Math.floor((value && value !== 'all' ? Number(value) : currentYear) / 10) * 10
  );
  const wrapRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const years = Array.from({ length: 12 }, (_, i) => decadeStart - 1 + i);

  const displayLabel = value === 'all' ? 'All Years' : String(value || currentYear);

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => {
          const base = value && value !== 'all' ? Number(value) : currentYear;
          setDecadeStart(Math.floor(base / 10) * 10);
          setOpen((prev) => !prev);
        }}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-black/40 border border-gold-400/30 hover:border-gold-400/60 text-xs font-bold text-gold-200 transition-all shadow-inner"
      >
        <Calendar className="w-4 h-4 text-gold-300" />
        <span>Year: {displayLabel}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30 sm:hidden bg-black/40" onClick={() => setOpen(false)} />
          <div className="fixed left-4 right-4 bottom-24 sm:bottom-auto sm:left-auto sm:right-0 sm:absolute sm:mt-2 sm:w-64 glass-card p-3.5 border-gold-400/35 z-40 shadow-2xl shadow-black/70">
          {/* Decade Header */}
          <div className="flex items-center justify-between mb-2.5 px-1">
            <button
              type="button"
              onClick={() => setDecadeStart((d) => d - 10)}
              className="p-1 rounded-lg hover:bg-white/10 text-gold-200"
              aria-label="Previous decade"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-gold-200 tracking-wide">
              {decadeStart} – {decadeStart + 9}
            </span>
            <button
              type="button"
              onClick={() => setDecadeStart((d) => d + 10)}
              className="p-1 rounded-lg hover:bg-white/10 text-gold-200"
              aria-label="Next decade"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* 3x4 Year Calendar Grid */}
          <div className="grid grid-cols-3 gap-1.5">
            {years.map((yr) => {
              const isSelected = String(value) === String(yr);
              const isCurrent = yr === currentYear;
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => {
                    onChange(String(yr));
                    setOpen(false);
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-gradient-to-r from-gold-300 to-gold-500 text-maroon-950 shadow'
                      : isCurrent
                      ? 'bg-gold-400/15 text-gold-200 border border-gold-400/40'
                      : 'text-amber-100/80 hover:bg-white/10'
                  }`}
                >
                  {yr}
                </button>
              );
            })}
          </div>

          {/* Quick Actions */}
          <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-gold-400/15">
            <button
              type="button"
              onClick={() => {
                onChange(String(currentYear));
                setOpen(false);
              }}
              className="text-[11px] font-semibold text-gold-300 hover:underline"
            >
              This Year ({currentYear})
            </button>
            {allowAll && (
              <button
                type="button"
                onClick={() => {
                  onChange('all');
                  setOpen(false);
                }}
                className="text-[11px] font-semibold text-amber-100/75 hover:text-gold-200"
              >
                All Years
              </button>
            )}
          </div>
          </div>
        </>
      )}
    </div>
  );
}
