import React from 'react';
import {
  Download,
  FolderSync,
  LogOut,
  Settings,
  Shirt,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { getLevelProgress } from '../game/profile';
import { PlayerProfile } from '../game/types';
import { DeltaDiff, formatBytes } from './UpdateModal';

interface MainMenuScreenProps {
  playerName: string;
  profile: PlayerProfile;
  availableUpdate?: DeltaDiff | null;
  onSingleplayer: () => void;
  onMultiplayer: () => void;
  onWardrobe: () => void;
  onOptions: () => void;
  onOpenUpdates: () => void;
  onQuit: () => void;
}

export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  playerName,
  profile,
  availableUpdate,
  onSingleplayer,
  onMultiplayer,
  onWardrobe,
  onOptions,
  onOpenUpdates,
  onQuit,
}) => {
  const hasUpdate = Boolean(availableUpdate?.hasUpdate);
  const changedCount = availableUpdate
    ? availableUpdate.added.length + availableUpdate.modified.length
    : 0;
  const isDesktop = Boolean(window.orbitUpdater?.isDesktop);
  const levelInfo = getLevelProgress(profile.exp);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-6 md:p-10">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl md:text-5xl font-extrabold tracking-tight text-slate-50">
            Orbit Breach
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            3D Social Deduction · Orbital Station Skeld-9 · Crewmate {playerName}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Level & EXP Card */}
          <div className="pointer-events-auto rounded-lg border border-slate-800 bg-[#0b111e]/95 px-3.5 py-2 shadow-lg min-w-[168px]">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="flex items-center gap-1 font-bold text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Lv.{levelInfo.level}</span>
              </span>
              <span className="font-mono-num text-[11px] text-slate-400">
                {levelInfo.currentLevelExp}/{levelInfo.neededForNext} XP
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${levelInfo.pct}%` }}
              />
            </div>
          </div>

          {isDesktop && (
            <button
              type="button"
              onClick={onOpenUpdates}
              className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                hasUpdate
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30 shadow-lg'
                  : 'border-slate-700 bg-[#0b111e]/95 text-slate-200 hover:border-slate-500'
              }`}
            >
              {hasUpdate ? (
                <Download className="h-4 w-4 text-emerald-400" />
              ) : (
                <FolderSync className="h-4 w-4 text-cyan-400" />
              )}
              <span>
                {hasUpdate && availableUpdate
                  ? `Update Available · ${changedCount} file${changedCount === 1 ? '' : 's'} (${formatBytes(availableUpdate.downloadBytes)})`
                  : 'Updates'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Left-docked Main Menu Panel leaving 3D Crewmate & Cafeteria clear */}
      <div className="pointer-events-auto w-full max-w-sm rounded-xl border border-slate-800 bg-[#0b111e]/95 p-5 shadow-2xl">
        <div className="mb-4 border-b border-slate-800 pb-3">
          <h2 className="font-display text-lg font-bold text-slate-100">
            Main Menu
          </h2>
          <p className="text-xs text-slate-400">
            Solo bots, Hotspot LAN, or online rooms · {profile.wins} Wins · {profile.tasksCompleted} Tasks
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onSingleplayer}
            className="flex w-full items-center justify-between rounded-lg bg-cyan-500 px-4 py-3 text-left font-display text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <span className="flex items-center gap-3">
              <User className="h-4 w-4" />
              <span>Singleplayer</span>
            </span>
            <span className="text-xs font-sans font-semibold text-slate-900">
              Solo vs Smart AI
            </span>
          </button>

          <button
            type="button"
            onClick={onMultiplayer}
            className="flex w-full items-center justify-between rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-left font-display text-sm font-bold text-slate-100 transition-colors hover:border-cyan-400 hover:bg-slate-800"
          >
            <span className="flex items-center gap-3">
              <Users className="h-4 w-4 text-cyan-400" />
              <span>Multiplayer</span>
            </span>
            <span className="text-xs font-sans font-medium text-slate-400">
              Online & Hotspot
            </span>
          </button>

          <button
            type="button"
            onClick={onWardrobe}
            className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-left text-sm font-semibold text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800"
          >
            <span className="flex items-center gap-3">
              <Shirt className="h-4 w-4 text-amber-400" />
              <span>Wardrobe & Pets</span>
            </span>
            <span className="text-xs font-normal text-slate-400">
              Clothes, Hats & Pets
            </span>
          </button>

          <button
            type="button"
            onClick={onOptions}
            className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-left text-sm font-semibold text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800"
          >
            <span className="flex items-center gap-3">
              <Settings className="h-4 w-4 text-slate-300" />
              <span>Options</span>
            </span>
            <span className="text-xs font-normal text-slate-400">
              Audio & Controls
            </span>
          </button>

          <button
            type="button"
            onClick={onQuit}
            className="flex w-full items-center justify-between rounded-lg border border-rose-900/60 bg-rose-950/30 px-4 py-2.5 text-left text-sm font-semibold text-rose-200 transition-colors hover:border-rose-500/60 hover:bg-rose-950/60"
          >
            <span className="flex items-center gap-3">
              <LogOut className="h-4 w-4 text-rose-400" />
              <span>Quit</span>
            </span>
            <span className="text-xs font-normal text-rose-300/70">
              Exit Game
            </span>
          </button>
        </div>
      </div>

      {/* Subtle Bottom Controls Hint */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
        <span>Drag screen to orbit camera</span>
        <span aria-hidden="true">·</span>
        <span>Map: Tab · Special Ability: Q · Interact: E</span>
      </div>
    </div>
  );
};
