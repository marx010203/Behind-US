import React from 'react';
import { Coins, RotateCcw, ShieldCheck, Skull, Sparkles } from 'lucide-react';
import { ExpRewardSummary, getLevelProgress } from '../game/profile';
import {
  HudSnapshot,
  ROLE_META,
  WinnerFaction,
  isCrewRole,
  isImpostorRole,
} from '../game/types';

interface GameOverModalProps {
  winner: WinnerFaction;
  winReason: string;
  hud: HudSnapshot;
  expReward?: ExpRewardSummary | null;
  totalExp?: number;
  canPlayAgain?: boolean;
  backLabel?: string;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  winner,
  winReason,
  hud,
  expReward,
  totalExp = 0,
  canPlayAgain = true,
  backLabel = 'Lobby Setup',
  onPlayAgain,
  onBackToLobby,
}) => {
  const playerWon =
    (winner === 'crewmate' && isCrewRole(hud.playerRole)) ||
    (winner === 'impostor' && isImpostorRole(hud.playerRole)) ||
    (winner === 'jester' && hud.playerRole === 'jester') ||
    (winner === 'executioner' && hud.playerRole === 'executioner');
  const levelInfo = getLevelProgress(totalExp);

  const headline =
    winner === 'jester'
      ? 'Jester Wins!'
      : winner === 'executioner'
        ? 'Executioner Wins!'
        : winner === 'crewmate'
          ? 'Crewmates Prevail'
          : 'Impostors Take the Station';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0b111e] p-6 shadow-2xl text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl border border-slate-700 bg-slate-900">
          {winner === 'crewmate' ? (
            <ShieldCheck className="h-8 w-8 text-cyan-400" />
          ) : winner === 'jester' || winner === 'executioner' ? (
            <Sparkles className="h-8 w-8 text-fuchsia-400" />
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
        <p className="mt-1 text-sm font-semibold text-slate-200">{headline}</p>
        <p className="mt-1.5 text-xs text-slate-400">{winReason}</p>

        {/* Match EXP Earned Card */}
        {expReward && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-950/20 p-3.5 text-left">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Sparkles className="h-4 w-4" />
                <span>Level {levelInfo.level} · +{expReward.earnedExp} EXP Earned</span>
              </span>
              {expReward.leveledUp && (
                <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
                  LEVEL UP!
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-300 mb-2">
              <span className="flex items-center gap-1 font-bold text-amber-300">
                <Coins className="h-3 w-3" />
                <span>+{expReward.earnedCredits} Credits</span>
              </span>
              <span>Match: +{expReward.matchBonus} XP</span>
              {expReward.winBonus > 0 && <span>Win: +{expReward.winBonus} XP</span>}
              {expReward.taskExp > 0 && <span>Tasks: +{expReward.taskExp} XP</span>}
              {expReward.killExp > 0 && <span>Kills: +{expReward.killExp} XP</span>}
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${levelInfo.pct}%` }}
              />
            </div>

            <div className="mt-2 text-[11px] text-slate-300">
              Spend Credits in the Wardrobe & Pet Shop to unlock new outfits and pets!
            </div>
          </div>
        )}

        {/* Crew Role Breakdown */}
        <div className="mt-4 grid grid-cols-2 gap-2 text-left max-h-48 overflow-y-auto thin-scroll">
          {hud.actorsSummary.map((a) => {
            const meta = ROLE_META[a.role];
            return (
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
                  className="text-[11px] font-semibold shrink-0"
                  style={{ color: meta.accent }}
                >
                  {meta.name}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex gap-3">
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
