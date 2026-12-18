import React from 'react';
import { RotateCcw, ShieldCheck, Skull } from 'lucide-react';
import { HudSnapshot, Role } from '../game/types';

interface GameOverModalProps {
  winner: Role;
  winReason: string;
  hud: HudSnapshot;
  canPlayAgain?: boolean;
  backLabel?: string;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  winner,
  winReason,
  hud,
  canPlayAgain = true,
  backLabel = 'Lobby Setup',
  onPlayAgain,
  onBackToLobby,
}) => {
  const playerWon = winner === hud.playerRole;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0b111e] p-6 shadow-2xl text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl border border-slate-700 bg-slate-900">
          {winner === 'crewmate' ? (
            <ShieldCheck className="h-8 w-8 text-cyan-400" />
          ) : (
            <Skull className="h-8 w-8 text-rose-400" />
          )}
        </div>

        <h2
          className={`font-display text-3xl font-extrabold ${
            playerWon ? 'text-emerald-400' : 'text-rose-400'
          }`}
        >
          {playerWon ? 'Victory' : 'Defeat'}
        </h2>
        <p className="mt-1 text-sm font-semibold text-slate-200">
          {winner === 'crewmate' ? 'Crewmates Prevail' : 'Impostors Take the Station'}
        </p>
        <p className="mt-2 text-xs text-slate-400">{winReason}</p>

        {/* Crew Role Breakdown */}
        <div className="mt-5 grid grid-cols-2 gap-2 text-left">
          {hud.actorsSummary.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: a.color.hex }}
                />
                <span className="truncate text-xs font-semibold text-slate-200">
                  {a.name}
                  {a.isPlayer ? ' (You)' : ''}
                </span>
              </div>
              <span
                className={`text-[11px] font-semibold ${
                  a.role === 'impostor' ? 'text-rose-400' : 'text-cyan-300'
                }`}
              >
                {a.role === 'impostor' ? 'Impostor' : 'Crew'}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onBackToLobby}
            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
          >
            {backLabel}
          </button>
          {canPlayAgain && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Play Again</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
