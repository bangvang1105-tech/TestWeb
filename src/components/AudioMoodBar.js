'use client';

import { useState, useEffect } from 'react';
import { soundEngine } from '@/utils/soundEffects';

export default function AudioMoodBar() {
  const [sfxOn, setSfxOn] = useState(true);
  const [lofiOn, setLofiOn] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedSfx = localStorage.getItem('arenaSfxEnabled');
      if (savedSfx !== null) setSfxOn(savedSfx === 'true');
    }
    return () => {
      soundEngine.stopLofiAmbience();
    };
  }, []);

  const handleToggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    localStorage.setItem('arenaSfxEnabled', String(next));
    if (next) soundEngine.playCorrect(1);
  };

  const handleToggleLofi = () => {
    const next = !lofiOn;
    setLofiOn(next);
    if (next) {
      soundEngine.startLofiAmbience();
    } else {
      soundEngine.stopLofiAmbience();
    }
  };

  return (
    <div className="fixed bottom-16 md:bottom-5 right-4 z-40 flex items-center gap-1.5 p-1.5 rounded-2xl bg-slate-900/85 border border-white/15 backdrop-blur-xl shadow-xl">
      <button
        type="button"
        onClick={handleToggleLofi}
        title="Bật / Tắt nhạc nền Lo-fi tập trung"
        className={`px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1.5 transition cursor-pointer ${
          lofiOn
            ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-sm'
            : 'bg-white/5 text-slate-300 hover:bg-white/15'
        }`}
      >
        <span>{lofiOn ? '🎵' : '🎧'}</span>
        <span className="hidden sm:inline">{lofiOn ? 'Lo-fi ON' : 'Nhạc tập trung'}</span>
      </button>

      <button
        type="button"
        onClick={handleToggleSfx}
        title="Bật / Tắt hiệu ứng âm thanh trò chơi"
        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer ${
          sfxOn
            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
            : 'bg-white/5 text-slate-500'
        }`}
      >
        {sfxOn ? '🔔 SFX' : '🔕'}
      </button>
    </div>
  );
}