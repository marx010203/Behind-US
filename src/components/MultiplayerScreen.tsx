import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Globe,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Server,
  Shirt,
  Users,
  Wifi,
} from 'lucide-react';
import {
  DEFAULT_CLOUD_SERVER,
  NetworkAddressInfo,
  fetchLocalNetworkInfo,
} from '../game/multiplayerClient';
import {
  EnabledRolesConfig,
  HATS,
  HatId,
  MpPublicRoomInfo,
  MpRoomState,
  OUTFITS,
  OutfitId,
  PETS,
  PetId,
  SUIT_COLORS,
} from '../game/types';

interface MultiplayerScreenProps {
  playerName: string;
  colorId: string;
  hatId: HatId;
  outfitId: OutfitId;
  petId: PetId;
  status: 'disconnected' | 'connecting' | 'connected';
  serverUrl: string;
  room: MpRoomState | null;
  localPlayerId: string | null;
  publicRooms: MpPublicRoomInfo[];
  roomsLoading: boolean;
  error: string | null;
  onChangeName: (name: string) => void;
  onChangeServerUrl: (url: string) => void;
  onConnect: (overrideUrl?: string) => void;
  onRefreshRooms: () => void;
  onCreateRoom: (isPublic: boolean) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onUpdateSettings: (
    impostorCount: number,
    enabledRoles: EnabledRolesConfig,
    isPublic?: boolean
  ) => void;
  onStartMatch: () => void;
  onOpenWardrobe: () => void;
  onBack: () => void;
}

const HOTSPOT_PRESETS = [
  { label: 'Global Server', url: DEFAULT_CLOUD_SERVER },
  { label: 'Android Hotspot', url: 'http://192.168.43.1:3000' },
  { label: 'Windows Hotspot', url: 'http://192.168.137.1:3000' },
  { label: 'iPhone Hotspot', url: 'http://172.20.10.1:3000' },
];

export const MultiplayerScreen: React.FC<MultiplayerScreenProps> = ({
  playerName,
  hatId,
  outfitId,
  petId,
  status,
  serverUrl,
  room,
  localPlayerId,
  publicRooms,
  roomsLoading,
  error,
  onChangeName,
  onChangeServerUrl,
  onConnect,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateSettings,
  onStartMatch,
  onOpenWardrobe,
  onBack,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [createPublic, setCreatePublic] = useState(true);
  const [showHotspotPanel, setShowHotspotPanel] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lanAddrs, setLanAddrs] = useState<NetworkAddressInfo[]>([]);

  useEffect(() => {
    if (!showHotspotPanel) return;
    fetchLocalNetworkInfo().then(setLanAddrs).catch(() => {});
  }, [showHotspotPanel]);

  const isHost = Boolean(room && localPlayerId && room.hostId === localPlayerId);
  const equippedHat = HATS.find((h) => h.id === hatId)?.name ?? 'No Hat';
  const equippedOutfit =
    OUTFITS.find((o) => o.id === outfitId)?.name ?? 'EVA Standard';
  const equippedPet = PETS.find((p) => p.id === petId)?.name ?? 'No Pet';

  const handleCopyText = (val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const toggleRole = (key: keyof EnabledRolesConfig) => {
    if (!room) return;
    const next: EnabledRolesConfig = {
      ...room.enabledRoles,
      [key]: !room.enabledRoles[key],
    };
    onUpdateSettings(room.impostorCount, next, room.isPublic);
  };

  const openLobbyCount = publicRooms.filter((r) => r.phase === 'lobby').length;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 md:p-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight text-slate-50">
            Behind US
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Worldwide & Hotspot LAN Multiplayer · MARX GAMES · v1.0
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowHotspotPanel((v) => !v)}
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0b111e]/95 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400"
        >
          <Wifi className="h-3.5 w-3.5 text-cyan-400" />
          <span>
            {status === 'connected'
              ? 'Global / LAN Connected'
              : status === 'connecting'
                ? 'Connecting...'
                : 'Hotspot & Server'}
          </span>
        </button>
      </div>

      {/* Left-docked Multiplayer Panel leaving 3D character showcase visible */}
      <div className="pointer-events-auto w-full max-w-md overflow-hidden rounded-xl border border-slate-700/85 bg-[#070c16]/94 shadow-[0_24px_60px_rgba(0,0,0,0.75)] max-h-[82vh] flex flex-col">
        <div className="h-0.5 w-full shrink-0 bg-gradient-to-r from-rose-500 via-cyan-400 to-transparent" />
        <div className="p-5 overflow-y-auto thin-scroll">
          <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
            <button
              type="button"
              onClick={() => {
                if (room) onLeaveRoom();
                onBack();
              }}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Main Menu</span>
            </button>
            <span className="text-xs font-semibold text-cyan-400">
              {room ? `Room ${room.code}` : 'Global & Hotspot · v1.0'}
            </span>
          </div>

          {showHotspotPanel && (
            <div className="mb-4 rounded-lg border border-slate-800 bg-slate-900 p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                <Server className="h-3.5 w-3.5" />
                <span>Global Server / Hotspot / Wi-Fi LAN</span>
              </div>

              {lanAddrs.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] text-slate-400">
                    This Device Hotspot / LAN IPs (same Wi-Fi/Hotspot):
                  </div>
                  {lanAddrs.map((addr) => (
                    <div
                      key={addr.ip}
                      className="flex items-center justify-between rounded bg-slate-950 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="font-mono text-emerald-300 truncate pr-2">
                        {addr.url} {addr.isHotspot ? '· Hotspot' : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onChangeServerUrl(addr.url);
                          onConnect(addr.url);
                        }}
                        className="rounded bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-200 hover:bg-emerald-500/30 shrink-0"
                      >
                        Use
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                {HOTSPOT_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => {
                      onChangeServerUrl(preset.url);
                      onConnect(preset.url);
                    }}
                    className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                      serverUrl === preset.url
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={serverUrl}
                  onChange={(e) => onChangeServerUrl(e.target.value)}
                  placeholder="http://192.168.43.1:3000"
                  className="flex-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onConnect()}
                  className="rounded-md bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                >
                  Connect
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="space-y-4">
            {/* Player Callsign + Wardrobe */}
            <div className="grid grid-cols-1 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Callsign
                </label>
                <input
                  type="text"
                  maxLength={14}
                  value={playerName}
                  onChange={(e) => onChangeName(e.target.value)}
                  placeholder="Commander"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={onOpenWardrobe}
                className="flex w-full items-center justify-between rounded-lg border border-cyan-500/40 bg-slate-900 px-3 py-2 text-left transition-colors hover:border-cyan-400"
              >
                <div className="flex items-center gap-2.5">
                  <Shirt className="h-4 w-4 text-cyan-300" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Wardrobe · Clothes, Hats & Pets
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {equippedHat} · {equippedOutfit} · {equippedPet}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-cyan-300">Edit</span>
              </button>
            </div>

            {!room ? (
              <div className="space-y-3 border-t border-slate-800 pt-3">
                {/* Room Visibility Toggle + Create Button */}
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCreatePublic(true)}
                      className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        createPublic
                          ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400'
                      }`}
                    >
                      <Globe className="h-3.5 w-3.5" />
                      <span>Public (Worldwide)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreatePublic(false)}
                      className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        !createPublic
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400'
                      }`}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>Private (Code Only)</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={status === 'connecting'}
                    onClick={() => onCreateRoom(createPublic)}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      {createPublic ? 'Create Global Public Room' : 'Create Private Room'}
                    </span>
                  </button>
                </div>

                {/* Join by Room Code */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (joinCode.trim().length >= 3) {
                      onJoinRoom(joinCode.trim().toUpperCase());
                    }
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Enter Room Code (AB12C)"
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-sm uppercase tracking-wider text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={joinCode.trim().length < 3 || status === 'connecting'}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-100 hover:border-cyan-400 disabled:opacity-40"
                  >
                    <span>Join</span>
                  </button>
                </form>

                {/* Worldwide Live Public Rooms Browser */}
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                      <Globe className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Global Live Rooms ({openLobbyCount} open)</span>
                    </div>
                    <button
                      type="button"
                      onClick={onRefreshRooms}
                      disabled={roomsLoading}
                      className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:border-cyan-400 hover:text-white disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${roomsLoading ? 'animate-spin' : ''}`}
                      />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {publicRooms.length === 0 ? (
                    <div className="rounded-md border border-dashed border-slate-800 px-3 py-4 text-center text-xs text-slate-400">
                      No public rooms live right now. Create a Public room above so players
                      worldwide can see and join!
                    </div>
                  ) : (
                    <div className="max-h-40 space-y-1.5 overflow-y-auto thin-scroll">
                      {publicRooms.map((r) => {
                        const isOpen = r.phase === 'lobby' && r.playerCount < r.maxPlayers;
                        return (
                          <div
                            key={r.code}
                            className="flex items-center justify-between rounded-md border border-slate-800 bg-slate-900/90 px-2.5 py-2"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-xs font-bold text-slate-100">
                                  {r.hostName}&apos;s Room
                                </span>
                                <span className="font-mono text-[11px] text-cyan-300">
                                  #{r.code}
                                </span>
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                                <span className="font-mono tabular-nums text-slate-200">
                                  {r.playerCount}/{r.maxPlayers} Players
                                </span>
                                <span>·</span>
                                <span
                                  className={
                                    r.phase === 'lobby'
                                      ? 'font-semibold text-emerald-400'
                                      : 'font-semibold text-amber-400'
                                  }
                                >
                                  {r.phase === 'lobby' ? 'Open Lobby' : 'In Match'}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={!isOpen || status === 'connecting'}
                              onClick={() => onJoinRoom(r.code)}
                              className="shrink-0 rounded-md bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500"
                            >
                              {r.phase !== 'lobby'
                                ? 'Playing'
                                : r.playerCount >= r.maxPlayers
                                  ? 'Full'
                                  : 'Join'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3 border-t border-slate-800 pt-3">
                {/* Room Code Header */}
                <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2.5">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span>Share Room Code</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-semibold ${
                          room.isPublic
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {room.isPublic ? 'Public Worldwide' : 'Private'}
                      </span>
                    </div>
                    <div className="font-mono text-xl font-bold tracking-widest text-cyan-300">
                      {room.code}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isHost && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings(
                            room.impostorCount,
                            room.enabledRoles,
                            !room.isPublic
                          )
                        }
                        title="Toggle Public Worldwide visibility"
                        className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-400"
                      >
                        {room.isPublic ? 'Set Private' : 'Set Public'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyText(room.code)}
                      className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Connected Players List */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      <span>Crew in Lobby</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {room.players.length}/9
                    </span>
                  </div>
                  <div className="max-h-32 space-y-1.5 overflow-y-auto thin-scroll">
                    {room.players.map((p) => {
                      const suit =
                        SUIT_COLORS.find((c) => c.id === p.colorId) ?? SUIT_COLORS[0];
                      const pHat = HATS.find((h) => h.id === p.hatId)?.name ?? 'No Hat';
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-md border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-3.5 w-3.5 rounded-sm border border-white/20"
                              style={{ backgroundColor: suit.hex }}
                            />
                            <span className="font-semibold text-slate-100">
                              {p.name}
                              {p.id === localPlayerId ? ' (You)' : ''}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {p.isHost ? 'Host · ' : ''}
                            {pHat}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Host Controls: Impostor count & Special Roles */}
                {isHost ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">Impostors</span>
                      <div className="flex gap-1.5">
                        {[1, 2].map((n) => {
                          const disabled = n === 2 && room.players.length < 4;
                          return (
                            <button
                              key={n}
                              type="button"
                              disabled={disabled}
                              onClick={() =>
                                onUpdateSettings(n, room.enabledRoles, room.isPublic)
                              }
                              className={`rounded-md border px-3 py-1 font-mono text-xs font-semibold ${
                                disabled
                                  ? 'border-slate-800 text-slate-600 cursor-not-allowed'
                                  : room.impostorCount === n
                                    ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                                    : 'border-slate-800 bg-slate-900 text-slate-400'
                              }`}
                            >
                              {n}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs text-slate-400">Host Role Pool</div>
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
                          const on = Boolean(room.enabledRoles[r.key]);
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
                          const on = Boolean(room.enabledRoles[r.key]);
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
                          const on = Boolean(room.enabledRoles[r.key]);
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

                    <button
                      type="button"
                      disabled={room.players.length < 2}
                      onClick={onStartMatch}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-3 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>
                        {room.players.length < 2
                          ? 'Need 2+ Players to Start'
                          : 'Launch Multiplayer Match'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2.5 text-center text-xs text-slate-300">
                    Waiting for Host to launch the match...
                  </div>
                )}

                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Leave Room
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
