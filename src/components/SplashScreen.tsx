import React, { useEffect, useState } from 'react';
import { ChevronRight, ShieldAlert } from 'lucide-react';
import splashArtUrl from '../assets/images/marx_games_splash_1797596766465.jpg';

interface SplashScreenProps {
  onContinue: () => void;
}

const SPLASH_DURATION_MS = 3200;

export const SplashScreen: React.FC<SplashScreenProps> = ({ onContinue }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);

  const triggerContinue = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(onContinue, 200);
  };

  useEffect(() => {
    const start = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const pct = Math.min(1, (now - start) / SPLASH_DURATION_MS);
      setProgress(pct);
      if (pct < 1) {
        raf = requestAnimationFrame(step);
      } else {
        setExiting(true);
        window.setTimeout(onContinue, 220);
      }
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [onContinue]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        triggerContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div
      onClick={triggerContinue}
      className={`fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#04070e] select-none transition-opacity duration-200 cursor-pointer ${
        exiting ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Dramatic Dual-Player Backdrop: Unsuspecting Crewmate & Devil Impostor */}
      <div className="absolute inset-0">
        {!imgFailed ? (
          <img
            src={splashArtUrl}
            alt="MARX GAMES Orbit Breach — Devil Impostor stalking a Crewmate"
            onError={() => setImgFailed(true)}
            className="animate-splash-bg h-full w-full object-cover object-center"
          />
        ) : (
          /* Clean inline SVG silhouette fallback so visual presentation never breaks */
          <svg
            viewBox="0 0 1600 900"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="impGlow" cx="38%" cy="46%" r="48%">
                <stop offset="0%" stopColor="#dc2626" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#04070e" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="crewGlow" cx="72%" cy="56%" r="40%">
                <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#04070e" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="1600" height="900" fill="#050811" />
            <rect width="1600" height="900" fill="url(#impGlow)" />
            <rect width="1600" height="900" fill="url(#crewGlow)" />
            {/* Devil Impostor silhouette on left */}
            <g transform="translate(520,250)">
              <path d="M85,35 L42,-42 L118,5 Z" fill="#991b1b" />
              <path d="M215,35 L258,-42 L182,5 Z" fill="#991b1b" />
              <rect x="65" y="15" width="170" height="270" rx="80" fill="#b91c1c" />
              <ellipse cx="165" cy="115" rx="68" ry="44" fill="#0f172a" stroke="#ef4444" strokeWidth="4" />
              <polygon points="135,108 160,116 140,124" fill="#fca5a5" />
              <polygon points="205,108 180,116 200,124" fill="#fca5a5" />
              <path d="M245,165 L350,70 L322,195 Z" fill="#f97316" opacity="0.9" />
            </g>
            {/* Cyan Crewmate silhouette on right */}
            <g transform="translate(960,310)">
              <rect x="55" y="15" width="165" height="250" rx="76" fill="#0891b2" />
              <ellipse cx="150" cy="108" rx="64" ry="42" fill="#bae6fd" />
            </g>
          </svg>
        )}

        {/* Cinematic dark gradient scrims preserving character visibility while locking text contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#04070e] via-[#04070e]/35 to-[#04070e]/70" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_38%,rgba(4,7,14,0.85)_100%)]" />
      </div>

      {/* Top Studio Tag & Version */}
      <div className="relative z-10 flex items-center justify-between px-6 py-5 md:px-10">
        <div className="flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#070c16]/90 px-3.5 py-1.5 shadow-lg">
          <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
          <span className="font-display text-xs font-bold tracking-[0.2em] text-slate-200 uppercase">
            MARX GAMES STUDIO
          </span>
        </div>

        <div className="rounded-lg border border-cyan-500/40 bg-[#070c16]/90 px-3 py-1.5 font-mono-num text-xs font-bold text-cyan-300 shadow-lg">
          VERSION 1.0
        </div>
      </div>

      {/* Bottom-Centered Crisp Showcase Panel: MARX GAMES presents */}
      <div className="relative z-10 mx-auto mb-7 w-full max-w-xl px-4 md:mb-10">
        <div
          onClick={(e) => {
            e.stopPropagation();
            triggerContinue();
          }}
          className="animate-splash-panel overflow-hidden rounded-xl border border-slate-700/90 bg-[#070c16]/92 shadow-[0_24px_70px_rgba(0,0,0,0.88)]"
        >
          {/* Crisp accent rule */}
          <div className="h-0.5 w-full bg-gradient-to-r from-rose-500 via-amber-400 to-cyan-400" />

          <div className="px-6 py-5 text-center md:px-8 md:py-6">
            <div className="font-display text-3xl font-extrabold tracking-[0.18em] text-white sm:text-5xl">
              MARX GAMES
            </div>
            <div className="mt-1.5 font-display text-xs font-bold tracking-[0.46em] text-rose-400 uppercase sm:text-sm">
              PRESENTS
            </div>

            <div className="my-4 h-px w-full bg-slate-800/90" />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-left">
                <div className="font-display text-base font-bold tracking-wide text-slate-100 sm:text-lg">
                  ORBIT BREACH
                </div>
                <div className="text-xs text-slate-400">
                  3D Social Deduction · Version 1.0
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerContinue();
                }}
                className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 font-display text-xs font-bold tracking-wide text-slate-950 transition-colors hover:bg-cyan-400"
              >
                <span>Enter Station</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Compositor-scaled loading bar */}
            <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full w-full origin-left bg-gradient-to-r from-rose-500 via-amber-400 to-cyan-400"
                style={{ transform: `scaleX(${progress})` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
