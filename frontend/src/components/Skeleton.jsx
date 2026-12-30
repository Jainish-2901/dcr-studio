import React from 'react';

export function SkeletonBlock({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-gradient-to-r from-white/5 via-gold-300/10 to-white/5 ${className}`}
    />
  );
}

export function ListSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="glass-panel px-4 py-3 flex items-center justify-between gap-3"
        >
          <div className="flex-1 space-y-2">
            <SkeletonBlock className="h-3.5 w-2/5" />
            <SkeletonBlock className="h-2.5 w-1/4" />
          </div>
          <SkeletonBlock className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="glass-panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-5 w-5 rounded-lg" />
            <SkeletonBlock className="h-3 w-12" />
          </div>
          <SkeletonBlock className="h-8 w-14" />
          <SkeletonBlock className="h-3 w-24" />
        </div>
      ))}
    </div>
  );
}
