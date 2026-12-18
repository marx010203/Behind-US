import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  Flame,
  LightbulbOff,
  Megaphone,
  RotateCcw,
  Skull,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { HudSnapshot, SabotageType, VentNode } from '../game/types';
import { MiniMap } from './MiniMap';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  connectedVents: VentNode[];
  onToggleMute: () => void;
  onResetCamera: () => void;
  onUse: () => void;
  onReport: () => void;
  onKill: () => void;
  onVentToggle: () => void;
  onVentHop: (ventId: string) => void;
  onEmergencyMeeting: () => void;
  onSabotage: (type: Exclude<SabotageType, null>) => void;
  onJoystickMove: (x: number, y: number) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  connectedVents,
  onToggleMute,
  onResetCamera,
  onUse,
  onReport,
  onKill,
  onVentToggle,
  onVentHop,
  onEmergencyMeeting,
  onSabotage,
  onJoystickMove,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(true);
  const [sabotageMenuOpen, setSabotageMenuOpen] = useState(false);
  const [showPad, setShowPad] = useState(false);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const padRef = useRef<HTMLDivElement | null>(null);
  const dragIdRef = useRef<number | null>(null);

  const taskPct =
    hud.tasksTotal > 0 ? Math.round((hud.tasksCompleted / hud.tasksTotal) * 100) : 0;
  const isImpostor = hud.playerRole === 'impostor';

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePad(e.clientX, e.clientY);
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragIdRef.current !== e.pointerId) return;
    updatePad(e.clientX, e.clientY);
  };

  const handlePadPointerUp = () => {
    dragIdRef.current = null;
    setKnobPos({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const updatePad = (cx: number, cy: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 14;
    let dx = cx - centerX;
    let dy = cy - centerY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });
    onJoystickMove(dx / maxR, dy / maxR);
  };

  const canUse =
    hud.playerAlive &&
    !hud.playerInVent &&
    (Boolean(hud.prompts.nearSabotageFix) ||
      hud.prompts.nearWardrobe ||
      (Boolean(hud.prompts.nearestTask) && !isImpostor) ||
      (hud.prompts.nearEmergencyButton && hud.emergencyCooldown <= 0 && !hud.sabotage.type));

  const useLabel = hud.prompts.nearSabotageFix
    ? `Fix ${hud.prompts.nearSabotageFix === 'lights' ? 'Lights' : 'Reactor'}`
    : hud.prompts.nearWardrobe
      ? 'Wardrobe'
      : hud.prompts.nearestTask && !isImpostor
        ? hud.prompts.nearestTask.title
        : hud.prompts.nearEmergencyButton
          ? 'Meeting'
          : 'Use';

  const canReport = hud.playerAlive && !hud.playerInVent && Boolean(hud.prompts.nearestBody);
  const canKill =
    isImpostor &&
    hud.playerAlive &&
    !hud.playerInVent &&
    hud.killCooldown <= 0 &&
    Boolean(hud.prompts.nearestVictim);
  const canVent =
    isImpostor && hud.playerAlive && (hud.playerInVent || Boolean(hud.prompts.nearestVent));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 md:p-5">
      {/* Top Row: Left Task Bar + Center Sabotage Alert + Right MiniMap */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Role, Location & Task Checklist */}
        <div className="pointer-events-auto w-64 md:w-72 space-y-2">
          <div className="rounded-xl border border-slate-800 bg-[#090e1a]/92 p-3 shadow-lg">
            <div className="flex items-center justify-between text-xs">
              <span
                className={`font-display font-bold tracking-wide ${
                  isImpostor ? 'text-rose-400' : 'text-cyan-300'
                }`}
              >
                {isImpostor ? 'Impostor' : 'Crewmate'}
                {!hud.playerAlive ? ' (Ghost)' : ''}
              </span>
              <span className="text-slate-400">{hud.playerRoomName}</span>
            </div>

            <div className="mt-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span>Station Tasks</span>
                <span className="font-mono-num text-slate-200">{taskPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${taskPct}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTasksOpen((v) => !v)}
              className="mt-2 flex w-full items-center justify-between text-[11px] font-medium text-slate-400 hover:text-slate-200"
            >
              <span>{isImpostor ? 'Cover Tasks (Fake)' : 'Your Assignments'}</span>
              {tasksOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {tasksOpen && (
              <ul className="mt-1.5 space-y-1 border-t border-slate-800/80 pt-1.5">
                {hud.playerTasks.map((t) => (
                  <li
                    key={t.id}
                    className={`flex items-center justify-between text-xs ${
                      t.done ? 'text-emerald-400 line-through' : 'text-slate-200'
                    }`}
                  >
                    <span className="truncate pr-2">{t.title}</span>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {t.done ? <Check className="h-3.5 w-3.5 inline" /> : t.roomName}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Center Sabotage Alert */}
        {hud.sabotage.type && (
          <div className="pointer-events-auto rounded-xl border border-rose-500/60 bg-rose-950/92 px-4 py-2.5 text-center shadow-xl">
            <div className="flex items-center justify-center gap-2 font-display text-sm font-bold text-rose-200">
              <AlertTriangle className="h-4 w-4 text-rose-400" />
              <span>
                {hud.sabotage.type === 'reactor'
                  ? `Reactor Meltdown in ${Math.ceil(hud.sabotage.timer)}s — Stabilize in Reactor`
                  : 'Power Grid Sabotaged — Restore Breakers in Electrical'}
              </span>
            </div>
          </div>
        )}

        {/* Top-Right: Tactical Mini-Map */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <MiniMap
            playerPos={hud.playerPos}
            playerTasks={hud.playerTasks}
            isImpostor={isImpostor}
            sabotageType={hud.sabotage.type}
          />
          <div className="text-[11px] text-slate-400 bg-[#090e1a]/90 border border-slate-800 rounded-lg px-2.5 py-1">
            Alive: <span className="font-mono-num text-slate-200">{hud.actorsSummary.filter((a) => a.alive).length}/{hud.actorsSummary.length}</span>
            <span className="mx-1.5">·</span>
            <span>Drag view to orbit</span>
          </div>
        </div>
      </div>

      {/* Vent Travel Selector when inside a Vent */}
      {hud.playerInVent && connectedVents.length > 0 && (
        <div className="pointer-events-auto mx-auto rounded-xl border border-cyan-500/40 bg-[#090e1a]/95 p-3 shadow-2xl">
          <div className="text-xs font-semibold text-cyan-300 mb-2 text-center">
            Vent Network — Jump to Sector
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {connectedVents.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onVentHop(v.id)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-cyan-400 hover:text-cyan-300 transition-colors"
              >
                {v.roomName}
              </button>
            ))}
            <button
              type="button"
              onClick={onVentToggle}
              className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-600"
            >
              Exit Vent [V]
            </button>
          </div>
        </div>
      )}

      {/* Optional On-Screen Virtual Thumbstick (Bottom-Left) */}
      {showPad && (
        <div
          ref={padRef}
          onPointerDown={handlePadPointerDown}
          onPointerMove={handlePadPointerMove}
          onPointerUp={handlePadPointerUp}
          onPointerCancel={handlePadPointerUp}
          className="pointer-events-auto fixed bottom-24 left-5 h-28 w-28 rounded-full border border-slate-700 bg-slate-950/80 flex items-center justify-center touch-none"
        >
          <div
            className="h-11 w-11 rounded-full bg-cyan-400/90 shadow-md"
            style={{
              transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
            }}
          />
        </div>
      )}

      {/* Bottom-Center Collapsible Action Dock */}
      <div className="flex flex-col items-center">
        {/* Sabotage Submenu */}
        {sabotageMenuOpen && isImpostor && !dockCollapsed && (
          <div className="pointer-events-auto mb-2 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-[#0b111e]/95 p-2 shadow-xl">
            <button
              type="button"
              disabled={Boolean(hud.sabotage.type) || hud.sabotageCooldown > 0}
              onClick={() => {
                onSabotage('lights');
                setSabotageMenuOpen(false);
              }}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-40"
            >
              <LightbulbOff className="h-3.5 w-3.5" />
              <span>Cut Lights</span>
            </button>
            <button
              type="button"
              disabled={Boolean(hud.sabotage.type) || hud.sabotageCooldown > 0}
              onClick={() => {
                onSabotage('reactor');
                setSabotageMenuOpen(false);
              }}
              className="flex items-center gap-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 disabled:opacity-40"
            >
              <Flame className="h-3.5 w-3.5" />
              <span>Reactor Meltdown</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto mb-1.5 flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-800 bg-[#090e1a]/92 px-3 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3 w-3" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#090e1a]/95 px-3 py-2.5 shadow-2xl">
            {/* Primary Use / Task / Fix Button */}
            <button
              type="button"
              disabled={!canUse}
              onClick={onUse}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                canUse
                  ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                  : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>{useLabel} [E]</span>
            </button>

            {/* Report Dead Body */}
            <button
              type="button"
              disabled={!canReport}
              onClick={onReport}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                canReport
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Megaphone className="h-3.5 w-3.5" />
              <span>Report [R]</span>
            </button>

            {/* Emergency Meeting */}
            {hud.prompts.nearEmergencyButton && (
              <button
                type="button"
                disabled={hud.emergencyCooldown > 0 || Boolean(hud.sabotage.type)}
                onClick={onEmergencyMeeting}
                className="flex items-center gap-1.5 rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-400 disabled:bg-slate-800 disabled:text-slate-500 whitespace-nowrap"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>
                  {hud.emergencyCooldown > 0
                    ? `Meeting (${Math.ceil(hud.emergencyCooldown)}s)`
                    : 'Call Meeting [M]'}
                </span>
              </button>
            )}

            {/* Impostor-Only Actions */}
            {isImpostor && hud.playerAlive && (
              <>
                <button
                  type="button"
                  disabled={!canKill}
                  onClick={onKill}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    canKill
                      ? 'bg-rose-600 text-white hover:bg-rose-500'
                      : 'bg-slate-800/80 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Skull className="h-3.5 w-3.5" />
                  <span className="font-mono-num">
                    {hud.killCooldown > 0
                      ? `Kill (${Math.ceil(hud.killCooldown)}s)`
                      : 'Kill [F]'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!canVent}
                  onClick={onVentToggle}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    canVent
                      ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                      : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{hud.playerInVent ? 'Exit Vent [V]' : 'Vent [V]'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSabotageMenuOpen((o) => !o)}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    hud.sabotageCooldown > 0 || hud.sabotage.type
                      ? 'bg-slate-800/80 text-slate-400'
                      : 'bg-amber-600 text-white hover:bg-amber-500'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span className="font-mono-num">
                    {hud.sabotage.type
                      ? 'Sabotage Active'
                      : hud.sabotageCooldown > 0
                        ? `Sabotage (${Math.ceil(hud.sabotageCooldown)}s)`
                        : 'Sabotage'}
                  </span>
                </button>
              </>
            )}

            <div className="h-5 w-px bg-slate-800 mx-0.5 hidden sm:block" />

            {/* Utility Controls */}
            <button
              type="button"
              onClick={() => setShowPad((s) => !s)}
              className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                showPad
                  ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              Touch Pad
            </button>

            <button
              type="button"
              onClick={onResetCamera}
              title="Reset Camera"
              className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
              className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white"
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
