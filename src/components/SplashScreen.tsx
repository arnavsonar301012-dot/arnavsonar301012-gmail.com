import { useEffect, useState } from 'react';
import { APP_LOGO_SRC } from './BrandMark';

export function SplashScreen({ onComplete }: { onComplete?: () => void }) {
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) return false;
    return true;
  });
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible) {
      onComplete?.();
      return;
    }
    const fadeTimer = setTimeout(() => setFading(true), 450);
    const hideTimer = setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, 750);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [visible, onComplete]);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-6 ags-mesh-dark text-white transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="AGS AI ASSISTANT splash screen"
    >
      <div className="text-center space-y-4">
        <div className="inline-flex items-center justify-center p-2 rounded-3xl bg-white/5 border border-white/10 shadow-2xl">
          <img
            src={APP_LOGO_SRC}
            alt="AGS AI ASSISTANT logo"
            className="w-24 h-24 rounded-2xl object-cover"
          />
        </div>
        <div className="font-display text-xl font-bold tracking-tight text-white">
          AGS AI ASSISTANT
        </div>
        <p className="text-sm sm:text-base text-slate-300 font-medium tracking-wide">
          Your Smart AI. Your Digital World.
        </p>
        <div className="w-36 h-1 rounded-full bg-slate-800 overflow-hidden mx-auto">
          <div className="h-full w-2/3 ags-gradient-primary animate-pulse rounded-full" />
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          setVisible(false);
          onComplete?.();
        }}
        className="mt-8 text-xs text-slate-400 hover:text-white underline underline-offset-4"
      >
        Skip
      </button>
    </div>
  );
}
