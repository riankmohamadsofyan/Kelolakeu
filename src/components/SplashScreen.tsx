import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  ready: boolean;
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ ready, onFinish }) => {
  const [minElapsed, setMinElapsed] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const minDuration = prefersReduced ? 450 : 1750;
    const timer = window.setTimeout(() => setMinElapsed(true), minDuration);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!minElapsed || !ready) return;
    setFading(true);
    const doneTimer = window.setTimeout(onFinish, 420);
    return () => window.clearTimeout(doneTimer);
  }, [minElapsed, ready, onFinish]);

  const handleSkip = () => {
    if (fading) return;
    setFading(true);
    window.setTimeout(onFinish, 260);
  };

  return (
    <div
      role="status"
      aria-label="Membuka KelolaKeu"
      onClick={handleSkip}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer transition-opacity duration-400 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 20% 18%, rgba(56, 189, 248, 0.28) 0%, transparent 45%), radial-gradient(circle at 82% 82%, rgba(52, 211, 153, 0.22) 0%, transparent 46%), linear-gradient(150deg, #072646 0%, #0B3B69 48%, #0E6070 100%)',
      }}
    >
      {/* Ambient soft glow rings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[360px] h-[360px] sm:w-[460px] sm:h-[460px] rounded-full bg-sky-400/12 blur-3xl splash-glow"
      />
      <img
        src="/batik-wm-left.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute -left-6 top-10 w-44 sm:w-56 opacity-80"
      />
      <img
        src="/batik-wm-hero.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute -right-8 bottom-8 w-64 sm:w-80 opacity-85"
      />

      <div className="relative flex flex-col items-center text-center px-6">
        {/* Transparent K logo mark with subtle drop shadow (no white box) */}
        <div className="splash-logo-in relative mb-4">
          <img
            src="/logo-k.png"
            alt="Logo KelolaKeu"
            className="w-24 h-24 sm:w-28 sm:h-28 object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.32)]"
            draggable={false}
          />
        </div>

        {/* KelolaKeu Wordmark (matching brand lockup: Kelola + Keu emerald) */}
        <div className="splash-text-in">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-none">
            <span className="text-white">Kelola</span>
            <span className="text-[#34D399]">Keu</span>
          </h1>
          <p className="mt-2.5 text-xs sm:text-sm font-medium text-sky-100/80 tracking-wide">
            Catat &amp; atur keuangan pribadi dengan tenang
          </p>
        </div>

        {/* Minimal animated progress bar */}
        <div className="splash-text-in mt-8 w-36 h-1 rounded-full bg-white/15 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-sky-300 via-teal-300 to-emerald-400 splash-bar" />
        </div>
      </div>

      <span className="absolute bottom-7 text-[11px] font-medium text-sky-100/50">
        Ketuk untuk melewati
      </span>
    </div>
  );
};
