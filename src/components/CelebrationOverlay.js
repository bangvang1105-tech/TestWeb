'use client';

import { useMemo } from 'react';

const CONFETTI_COLORS = ['#10b981', '#38bdf8', '#fbbf24', '#a78bfa', '#f43f5e', '#34d399'];

export function ConfettiBurst({ active }) {
  const pieces = useMemo(() => {
    return Array.from({ length: 36 }, (_, i) => ({
      id: i,
      left: `${Math.round((i / 36) * 100 + Math.sin(i) * 4)}%`,
      delay: `${(i % 9) * 0.08}s`,
      duration: `${1.8 + (i % 5) * 0.25}s`,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      size: i % 3 === 0 ? 'w-2.5 h-2.5 rounded-full' : 'w-2 h-3.5 rounded-xs',
    }));
  }, []);

  if (!active) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-[130] overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.id}
          style={{
            left: p.left,
            backgroundColor: p.color,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
          className={`absolute -top-4 ${p.size} animate-confetti shadow-sm`}
        />
      ))}
    </div>
  );
}

export function FloatingXpBadge({ text }) {
  if (!text) return null;
  return (
    <div className="fixed top-24 right-8 z-[125] pointer-events-none animate-float-xp">
      <span className="px-3.5 py-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-xs sm:text-sm shadow-xl">
        {text}
      </span>
    </div>
  );
}