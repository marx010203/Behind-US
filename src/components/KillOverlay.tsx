import React, { useEffect, useRef } from 'react';
import { Shield, ShieldCheck, Skull } from 'lucide-react';
import { KillCinematicEvent } from '../game/types';

interface KillOverlayProps {
  event: KillCinematicEvent;
  onDone: () => void;
}

export const KillOverlay: React.FC<KillOverlayProps> = ({ event, onDone }) => {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const t = window.setTimeout(() => {
      onDoneRef.current();
    }, 1750);
    return () => window.clearTimeout(t);
  }, [event.id]);

  const blocked = Boolean(event.shieldBlocked);
  const immortal = event.blockedReason === 'immortal';

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center px-4">
      <style>{`
        @keyframes behindUsKnifeLunge {
          0% { transform: translate(-110px, 34px) rotate(-38deg) scale(0.85); opacity: 0; }
          22% { transform: translate(-24px, -4px) rotate(-14deg) scale(1.1); opacity: 1; }
          48% { transform: translate(38px, -22px) rotate(12deg) scale(1.18); opacity: 1; }
          100% { transform: translate(135px, -36px) rotate(28deg) scale(0.95); opacity: 0; }
        }
        @keyframes behindUsSlashArc {
          0% { transform: scaleX(0) rotate(-12deg); opacity: 0; }
          26% { transform: scaleX(1.05) rotate(-12deg); opacity: 1; }
          100% { transform: scaleX(1.35) rotate(-12deg); opacity: 0; }
        }
        @keyframes behindUsKillShake {
          0%, 100% { transform: translate(0, 0); }
          18% { transform: translate(-8px, 4px) rotate(-1deg); }
          32% { transform: translate(7px, -5px) rotate(1deg); }
          48% { transform: translate(-4px, 2px); }
          65% { transform: translate(3px, -2px); }
        }
        @keyframes behindUsSpark {
          0% { transform: scale(0.4); opacity: 1; }
          100% { transform: scale(1.8); opacity: 0; }
        }
      `}</style>

      {/* Brief screen edge vignette flash */}
      <div
        className={`fixed inset-0 transition-opacity duration-300 ${
          blocked
            ? immortal
              ? 'bg-[radial-gradient(circle,transparent_45%,rgba(34,211,238,0.28)_100%)]'
              : 'bg-[radial-gradient(circle,transparent_45%,rgba(16,185,129,0.26)_100%)]'
            : 'bg-[radial-gradient(circle,transparent_36%,rgba(190,18,60,0.42)_100%)]'
        }`}
      />

      <div
        className={`relative overflow-hidden rounded-2xl border px-7 py-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)] ${
          blocked
            ? immortal
              ? 'border-cyan-400/80 bg-[#051a26]/95 text-cyan-50'
              : 'border-emerald-400/75 bg-emerald-950/94 text-emerald-50'
            : 'border-rose-500/85 bg-[#17060d]/96 text-rose-50'
        }`}
        style={!blocked ? { animation: 'behindUsKillShake 0.45s ease-out' } : undefined}
      >
        {/* Dynamic Crimson / Barrier Slash Trail */}
        <div
          className={`pointer-events-none absolute -inset-x-12 top-1/2 h-2 -translate-y-1/2 rounded-full ${
            blocked
              ? immortal
                ? 'bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_24px_#22d3ee]'
                : 'bg-gradient-to-r from-transparent via-emerald-300 to-transparent shadow-[0_0_20px_#10b981]'
              : 'bg-gradient-to-r from-transparent via-rose-500 to-amber-100 shadow-[0_0_32px_#f43f5e]'
          }`}
          style={{ animation: 'behindUsSlashArc 0.72s ease-out forwards' }}
        />

        {/* Metallic Combat Knife SVG Lunge (for real kills) */}
        {!blocked && (
          <svg
            viewBox="0 0 180 56"
            className="pointer-events-none absolute left-1/2 top-1/2 z-20 -ml-20 -mt-7 h-14 w-44 drop-shadow-[0_6px_14px_rgba(244,63,94,0.65)]"
            style={{ animation: 'behindUsKnifeLunge 0.88s cubic-bezier(0.22,1,0.36,1) forwards' }}
          >
            {/* Steel Blade */}
            <path
              d="M68 20 L166 26 L146 37 L68 37 Z"
              fill="url(#behindUsBladeGrad)"
              stroke="#e2e8f0"
              strokeWidth="1.2"
            />
            {/* Crimson edge glint */}
            <path d="M98 35 L162 27 L146 37 L98 37 Z" fill="#e11d48" opacity="0.88" />
            {/* Handguard */}
            <rect x="59" y="13" width="10" height="30" rx="3" fill="#334155" stroke="#94a3b8" strokeWidth="1" />
            {/* Grip Handle */}
            <rect x="16" y="21" width="44" height="14" rx="4" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
            <line x1="25" y1="22" x2="25" y2="34" stroke="#0f172a" strokeWidth="2.5" />
            <line x1="35" y1="22" x2="35" y2="34" stroke="#0f172a" strokeWidth="2.5" />
            <line x1="45" y1="22" x2="45" y2="34" stroke="#0f172a" strokeWidth="2.5" />
            <defs>
              <linearGradient id="behindUsBladeGrad" x1="68" y1="20" x2="166" y2="37" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#94a3b8" />
                <stop offset="45%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {/* Impact Burst Ring */}
        <div
          className={`pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
            blocked
              ? immortal
                ? 'border-cyan-300/70'
                : 'border-emerald-300/70'
              : 'border-rose-400/80'
          }`}
          style={{ animation: 'behindUsSpark 0.65s ease-out forwards' }}
        />

        <div className="relative z-10 flex items-center gap-6">
          {/* Killer Avatar */}
          <div className="flex flex-col items-center">
            <div
              className="h-14 w-14 rounded-2xl border-2 border-white/25 flex items-center justify-center shadow-lg"
              style={{ backgroundColor: event.killerColor.hex }}
            >
              <span className="h-3.5 w-7 rounded-full bg-sky-100/90 translate-x-1 -translate-y-1" />
            </div>
            <span className="mt-1.5 text-[11px] font-bold text-slate-100">
              {event.killerName}
            </span>
          </div>

          <div className="flex flex-col items-center text-center px-2 min-w-[140px]">
            {blocked ? (
              immortal ? (
                <ShieldCheck className="h-8 w-8 text-cyan-300 drop-shadow-[0_0_12px_rgba(34,211,238,0.65)]" />
              ) : (
                <Shield className="h-8 w-8 text-emerald-300 drop-shadow-[0_0_12px_rgba(16,185,129,0.65)]" />
              )
            ) : (
              <Skull className="h-8 w-8 text-rose-400 drop-shadow-[0_0_14px_rgba(244,63,94,0.8)]" />
            )}
            <span className="mt-1.5 font-display text-sm md:text-base font-extrabold uppercase tracking-wider">
              {blocked
                ? immortal
                  ? 'Guardian Immortal!'
                  : 'Attack Blocked!'
                : event.playerIsVictim
                  ? 'You Were Eliminated'
                  : 'Elimination'}
            </span>
          </div>

          {/* Victim Avatar */}
          <div className="flex flex-col items-center">
            <div
              className={`h-14 w-14 rounded-2xl border-2 flex items-center justify-center shadow-lg transition-all ${
                blocked
                  ? immortal
                    ? 'border-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.5)]'
                    : 'border-emerald-300 shadow-[0_0_18px_rgba(16,185,129,0.5)]'
                  : 'border-rose-500 opacity-75 rotate-12 translate-y-1'
              }`}
              style={{ backgroundColor: event.victimColor.hex }}
            >
              <span className="h-3.5 w-7 rounded-full bg-sky-100/90 translate-x-1 -translate-y-1" />
            </div>
            <span className="mt-1.5 text-[11px] font-bold text-slate-100">
              {event.victimName}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
