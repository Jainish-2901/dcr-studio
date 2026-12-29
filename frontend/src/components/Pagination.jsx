import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ page, pageSize = 10, totalItems, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="glass-panel px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
      <p className="text-xs text-amber-100/70">
        Showing <strong className="text-gold-200">{start}–{end}</strong> of{' '}
        <strong className="text-gold-200">{totalItems}</strong>
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          className="btn-outline text-xs py-1.5 px-3"
        >
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>

        <span className="px-3 py-1.5 rounded-lg bg-black/35 border border-gold-400/20 text-xs font-bold text-gold-200">
          {safePage} / {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          className="btn-outline text-xs py-1.5 px-3"
        >
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
