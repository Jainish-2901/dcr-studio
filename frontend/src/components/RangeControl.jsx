import React from 'react';
import { Minus, Plus } from 'lucide-react';

export default function RangeControl({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}) {
  const numericVal = Number(value ?? 0);

  const nudge = (delta) => {
    const raw = numericVal + delta;
    const rounded = step < 1 ? Number(raw.toFixed(2)) : Math.round(raw);
    const clamped = Math.max(min, Math.min(max, rounded));
    onChange(clamped);
  };

  return (
    <div>
      <label className="label-text mb-1.5">{label}</label>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => nudge(-step)}
          disabled={numericVal <= min}
          aria-label={`Decrease ${label}`}
          className="w-7 h-7 rounded-lg bg-black/40 border border-gold-400/25 hover:border-gold-400/60 text-gold-200 flex items-center justify-center shrink-0 disabled:opacity-40 transition-colors"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={numericVal}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full accent-gold-400"
        />
        <button
          type="button"
          onClick={() => nudge(step)}
          disabled={numericVal >= max}
          aria-label={`Increase ${label}`}
          className="w-7 h-7 rounded-lg bg-black/40 border border-gold-400/25 hover:border-gold-400/60 text-gold-200 flex items-center justify-center shrink-0 disabled:opacity-40 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
