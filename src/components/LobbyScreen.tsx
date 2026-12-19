import React from 'react';
import {
  ArrowLeft,
  Download,
  FolderSync,
  Play,
  Shirt,
} from 'lucide-react';
import {
  EnabledRolesConfig,
  HATS,
  LobbyConfig,
  OUTFITS,
  PETS,
  Role,
  SUIT_COLORS,
} from '../game/types';
import { DeltaDiff, formatBytes } from './UpdateModal';

interface LobbyScreenProps {
  config: LobbyConfig;
  availableUpdate?: DeltaDiff | null;
  onChange: (next: LobbyConfig) => void;
  onStart: () => void;
  onBack: () => void;
  onOpenUpdates: () => void;
  onOpenWardrobe: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  config,
  availableUpdate,
  onChange,
  onStart,
  onBack,
  onOpenUpdates,
  onOpenWardrobe,
}) => {
  const equippedHat = HATS.find((h) => h.id === config.playerHatId)?.name ?? 'No Hat';
  const equippedOutfit =
    OUTFITS.find((o) => o.id === config.playerOutfitId)?.name ?? 'EVA Standard';
  const equippedPet = PETS.find((p) => p.id === config.playerPetId)?.name ?? 'No Pet';
  const hasUpdate = Boolean(availableUpdate?.hasUpdate);
  const changedCount = availableUpdate
    ? availableUpdate.added.length + availableUpdate.modified.length
    : 0;

  const toggleRole = (key: keyof EnabledRolesConfig) => {
    onChange({
      ...config,
      enabledRoles: {
        ...config.enabledRoles,
        [key]: !config.enabledRoles[key],
      },
    });
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 md:p-8">
      {/* Top Minimal Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight text-slate-50">
            Behind US
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            MARX GAMES · 3D Social Deduction · Version 1.0
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenUpdates}
          className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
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
      </div>

      {/* Left-docked Setup Panel leaving center/right 3D preview clear */}
      <div className="pointer-events-auto w-full max-w-md overflow-hidden rounded-xl border border-slate-700/85 bg-[#070c16]/94 shadow-[0_24px_60px_rgba(0,0,0,0.75)] max-h-[82vh] flex flex-col">
        <div className="h-0.5 w-full shrink-0 bg-gradient-to-r from-rose-500 via-cyan-400 to-transparent" />
        <div className="p-5 overflow-y-auto thin-scroll">
        <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Main Menu</span>
          </button>
          <span className="text-xs font-semibold text-cyan-400">
            Singleplayer Setup · v1.0
          </span>
        </div>

        <div className="space-y-3.5">
          {/* Player Callsign */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Callsign
            </label>
            <input
              type="text"
              maxLength={14}
              value={config.playerName}
              onChange={(e) => onChange({ ...config, playerName: e.target.value })}
              placeholder="Commander"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {/* Suit Color Swatches */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-400">EVA Suit Color</span>
              <span className="text-xs text-slate-300">
                {SUIT_COLORS.find((c) => c.id === config.playerColorId)?.name}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {SUIT_COLORS.map((suit) => {
                const selected = suit.id === config.playerColorId;
                return (
                  <button
                    key={suit.id}
                    type="button"
                    onClick={() => onChange({ ...config, playerColorId: suit.id })}
                    aria-label={suit.name}
                    className={`h-8 rounded-lg border transition-transform flex items-center justify-center ${
                      selected
                        ? 'border-white scale-105 ring-2 ring-cyan-400/60'
                        : 'border-slate-700 hover:border-slate-500'
                    }`}
                    style={{ backgroundColor: suit.hex }}
                  >
                    {selected && (
                      <span className="h-2 w-2 rounded-sm bg-white/90" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wardrobe (Clothes, Hats & Pets) */}
          <button
            type="button"
            onClick={onOpenWardrobe}
            className="flex w-full items-center justify-between rounded-lg border border-cyan-500/40 bg-slate-900/90 px-3.5 py-2.5 text-left transition-colors hover:border-cyan-400 hover:bg-slate-800/90"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-cyan-500/15 text-cyan-300">
                <Shirt className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100">
                  Wardrobe · Clothes, Hats & Pets
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  {equippedHat} · {equippedOutfit} · {equippedPet}
                </div>
              </div>
            </div>
            <span className="rounded-md bg-cyan-500/20 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 shrink-0">
              Change
            </span>
          </button>

          {/* Role Selection */}
          <div>
            <span className="block text-xs font-medium text-slate-400 mb-1.5">
              Your Preferred Role
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800">
              {(
                [
                  { id: 'random', label: 'Random' },
                  { id: 'crewmate', label: 'Crew' },
                  { id: 'engineer', label: 'Engineer' },
                  { id: 'sheriff', label: 'Sheriff' },
                  { id: 'medic', label: 'Medic' },
                  { id: 'scientist', label: 'Scientist' },
                  { id: 'detective', label: 'Detective' },
                  { id: 'snitch', label: 'Snitch' },
                  { id: 'guardian', label: 'Guardian' },
                  { id: 'jester', label: 'Jester' },
                  { id: 'executioner', label: 'Exec.' },
                  { id: 'impostor', label: 'Impostor' },
                  { id: 'viper', label: 'Viper' },
                  { id: 'shapeshifter', label: 'Shifter' },
                  { id: 'phantom', label: 'Phantom' },
                ] as { id: 'random' | Role; label: string }[]
              ).map((opt) => {
                const active = config.preferredRole === opt.id;
                const impSide =
                  opt.id === 'impostor' ||
                  opt.id === 'shapeshifter' ||
                  opt.id === 'viper' ||
                  opt.id === 'phantom';
                const neutralSide = opt.id === 'jester' || opt.id === 'executioner';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ ...config, preferredRole: opt.id })}
                    className={`rounded-md py-1.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? impSide
                          ? 'bg-rose-600 text-white'
                          : neutralSide
                            ? 'bg-fuchsia-600 text-white'
                            : 'bg-cyan-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Enable / Disable Host Roles grouped by Faction */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-400">
              Host Role Pool (Crew · Neutral · Impostor)
            </span>

            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                Crewmate Roles
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { key: 'engineer', label: 'Engineer' },
                    { key: 'scientist', label: 'Scientist' },
                    { key: 'detective', label: 'Detective' },
                    { key: 'snitch', label: 'Snitch' },
                    { key: 'guardian', label: 'Guardian' },
                    { key: 'sheriff', label: 'Sheriff' },
                    { key: 'medic', label: 'Medic' },
                  ] as const
                ).map((r) => {
                  const on = config.enabledRoles[r.key];
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => toggleRole(r.key)}
                      className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 text-[11px] font-semibold ${
                        on
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                          : 'border-slate-800 bg-slate-900 text-slate-500'
                      }`}
                    >
                      <span>{r.label}</span>
                      <span>{on ? 'ON' : 'OFF'}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1 text-[10px] font-semibold uppercase tracking-wider text-fuchsia-400">
                Neutral Roles
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { key: 'jester', label: 'Jester' },
                    { key: 'executioner', label: 'Executioner' },
                  ] as const
                ).map((r) => {
                  const on = config.enabledRoles[r.key];
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => toggleRole(r.key)}
                      className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 text-[11px] font-semibold ${
                        on
                          ? 'border-fuchsia-400 bg-fuchsia-500/15 text-fuchsia-100'
                          : 'border-slate-800 bg-slate-900 text-slate-500'
                      }`}
                    >
                      <span>{r.label}</span>
                      <span>{on ? 'ON' : 'OFF'}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1 text-[10px] font-semibold uppercase tracking-wider text-rose-400">
                Impostor Roles
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: 'viper', label: 'Viper' },
                    { key: 'shapeshifter', label: 'Shapeshifter' },
                    { key: 'phantom', label: 'Phantom' },
                  ] as const
                ).map((r) => {
                  const on = config.enabledRoles[r.key];
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => toggleRole(r.key)}
                      className={`flex items-center justify-between rounded-md border px-2 py-1.5 text-[11px] font-semibold ${
                        on
                          ? 'border-rose-400 bg-rose-500/15 text-rose-100'
                          : 'border-slate-800 bg-slate-900 text-slate-500'
                      }`}
                    >
                      <span className="truncate pr-1">{r.label}</span>
                      <span>{on ? 'ON' : 'OFF'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Crew Size & Impostor Count */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-slate-400">Crew Size</span>
                <span className="font-mono-num text-xs font-semibold text-slate-200">
                  {config.totalPlayers}
                </span>
              </div>
              <div className="flex gap-1">
                {[6, 7, 8, 9].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...config,
                        totalPlayers: n,
                        impostorCount: n < 7 ? 1 : config.impostorCount,
                      })
                    }
                    className={`flex-1 rounded-md py-1.5 font-mono-num text-xs font-semibold border transition-colors ${
                      config.totalPlayers === n
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-slate-400">Impostors</span>
                <span className="font-mono-num text-xs font-semibold text-slate-200">
                  {config.impostorCount}
                </span>
              </div>
              <div className="flex gap-1">
                {[1, 2].map((n) => {
                  const disabled = n === 2 && config.totalPlayers < 7;
                  return (
                    <button
                      key={n}
                      type="button"
                      disabled={disabled}
                      onClick={() => onChange({ ...config, impostorCount: n })}
                      className={`flex-1 rounded-md py-1.5 font-mono-num text-xs font-semibold border transition-colors ${
                        disabled
                          ? 'border-slate-800/50 bg-slate-900/40 text-slate-600 cursor-not-allowed'
                          : config.impostorCount === n
                            ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                            : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onStart}
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-5 py-3 font-display text-sm font-bold tracking-wide text-slate-950 transition-colors hover:bg-cyan-400 active:scale-[0.99]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Launch Match</span>
          </button>
        </div>

        <div className="mt-3.5 border-t border-slate-800/80 pt-2.5 flex flex-wrap gap-x-2.5 gap-y-1 text-[11px] text-slate-400">
          <span>WASD Move</span>
          <span>·</span>
          <span>Tab Map</span>
          <span>·</span>
          <span>E Use</span>
          <span>·</span>
          <span>Q Ability</span>
          <span>·</span>
          <span>F Shoot/Kill</span>
          <span>·</span>
          <span>V Vent</span>
        </div>
        </div>
      </div>
    </div>
  );
};
