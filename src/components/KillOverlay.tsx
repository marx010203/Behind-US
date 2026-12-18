import React, { useEffect, useRef } from 'react';
import { Shield, Skull } from 'lucide-react';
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
    }, 1650);
    return () => window.clearTimeout(t);
  }, [event.id]);

  const blocked = Boolean(event.shieldBlocked);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center px-4">
      <div
        className={`relative overflow-hidden rounded-2xl border px-7 py-5 shadow-2xl transition-all duration-300 ${
          blocked
            ? 'border-emerald-400/70 bg-emerald-950/92 text-emerald-50'
            : 'border-rose-500/80 bg-[#18070e]/95 text-rose-50'
        }`}
      >
        {/* Diagonal Slash Streak */}
        <div
          className={`pointer-events-none absolute -inset-x-10 top-1/2 h-1.5 -translate-y-1/2 -rotate-6 ${
            blocked ? 'bg-emerald-400/80' : 'bg-rose-500/90'
          }`}
        />

        <div className="relative flex items-center gap-5">
          {/* Killer Avatar */}
          <div className="flex flex-col items-center">
            <div
              className="h-12 w-12 rounded-xl border-2 border-white/25 flex items-center justify-center shadow-lg"
              style={{ backgroundColor: event.killerColor.hex }}
            >
              <span className="h-3 w-6 rounded-full bg-sky-100/90 translate-x-1 -translate-y-1" />
            </div>
            <span className="mt-1 text-[11px] font-bold text-slate-200">
              {event.killerName}
            </span>
          </div>

          <div className="flex flex-col items-center text-center px-2">
            {blocked ? (
              <Shield className="h-7 w-7 text-emerald-300" />
            ) : (
              <Skull className="h-7 w-7 text-rose-400" />
            )}
            <span className="mt-1 font-display text-sm md:text-base font-extrabold uppercase tracking-wider">
              {blocked
                ? 'Shield Absorbed Strike!'
                : event.playerIsVictim
                  ? 'You Were Eliminated'
                  : 'Elimination'}
            </span>
          </div>

          {/* Victim Avatar */}
          <div className="flex flex-col items-center">
            <div
              className={`h-12 w-12 rounded-xl border-2 flex items-center justify-center shadow-lg ${
                blocked ? 'border-emerald-300' : 'border-rose-400 opacity-75'
              }`}
              style={{ backgroundColor: event.victimColor.hex }}
            >
              <span className="h-3 w-6 rounded-full bg-sky-100/90 translate-x-1 -translate-y-1" />
            </div>
            <span className="mt-1 text-[11px] font-bold text-slate-200">
              {event.victimName}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
