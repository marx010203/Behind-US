import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Globe,
  Play,
  Plus,
  Server,
  Shirt,
  Users,
} from 'lucide-react';
import { HATS, HatId, MpRoomState, OUTFITS, OutfitId, SUIT_COLORS } from '../game/types';

interface MultiplayerScreenProps {
  playerName: string;
  colorId: string;
  hatId: HatId;
  outfitId: OutfitId;
  status: 'disconnected' | 'connecting' | 'connected';
  serverUrl: string;
  room: MpRoomState | null;
  localPlayerId: string | null;
  error: string | null;
  onChangeName: (name: string) => void;
  onChangeServerUrl: (url: string) => void;
  onConnect: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onUpdateImpostors: (count: number) => void;
  onStartMatch: () => void;
  onOpenWardrobe: () => void;
  onBack: () => void;
}

export const MultiplayerScreen: React.FC<MultiplayerScreenProps> = ({
  playerName,
  hatId,
  outfitId,
  status,
  serverUrl,
  room,
  localPlayerId,
  error,
  onChangeName,
  onChangeServerUrl,
  onConnect,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateImpostors,
  onStartMatch,
  onOpenWardrobe,
  onBack,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [showServerInput, setShowServerInput] = useState(false);
  const [copied, setCopied] = useState(false);

  const isHost = Boolean(room && localPlayerId && room.hostId === localPlayerId);
  const equippedHat = HATS.find((h) => h.id === hatId)?.name ?? 'No Hat';
  const equippedOutfit =
    OUTFITS.find((o) => o.id === outfitId)?.name ?? 'EVA Standard';

  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 md:p-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight text-slate-50">
            Orbit Breach
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Online Multiplayer · Real-Time Crew Rooms
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowServerInput((v) => !v)}
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0b111e]/95 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400"
        >
          <Server className="h-3.5 w-3.5 text-cyan-400" />
          <span>
            {status === 'connected'
              ? 'Server Connected'
              : status === 'connecting'
                ? 'Connecting...'
                : 'Server Settings'}
          </span>
        </button>
      </div>

      {/* Left-docked Multiplayer Panel leaving 3D character showcase visible */}
      <div className="pointer-events-auto w-full max-w-md rounded-xl border border-slate-800 bg-[#0b111e]/95 p-5 shadow-2xl">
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
            {room ? `Room ${room.code}` : 'Lobby Browser'}
          </span>
        </div>

        {showServerInput && (
          <div className="mb-4 rounded-lg border border-slate-800 bg-slate-900 p-3 space-y-2">
            <label className="block text-[11px] font-medium text-slate-400">
              Multiplayer Server URL
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={serverUrl}
                onChange={(e) => onChangeServerUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={onConnect}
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
                    Wardrobe · Clothes & Hats
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {equippedHat} · {equippedOutfit}
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-cyan-300">Edit</span>
            </button>
          </div>

          {!room ? (
            <div className="space-y-3 border-t border-slate-800 pt-3">
              <button
                type="button"
                disabled={status === 'connecting'}
                onClick={onCreateRoom}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-3 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                <span>Create Online Room</span>
              </button>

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
                  placeholder="Room Code (e.g. AB12C)"
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 font-mono text-sm uppercase tracking-wider text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={joinCode.trim().length < 3 || status === 'connecting'}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-100 hover:border-cyan-400 disabled:opacity-40"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Join</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-3 border-t border-slate-800 pt-3">
              {/* Room Code Header */}
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2.5">
                <div>
                  <div className="text-[11px] text-slate-400">Share Room Code</div>
                  <div className="font-mono text-xl font-bold tracking-widest text-cyan-300">
                    {room.code}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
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
                <div className="max-h-36 space-y-1.5 overflow-y-auto thin-scroll">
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

              {/* Host Controls */}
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
                            onClick={() => onUpdateImpostors(n)}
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
  );
};
