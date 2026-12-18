import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { LobbyScreen } from './components/LobbyScreen';
import { MeetingModal } from './components/MeetingModal';
import { TaskModal } from './components/TaskModal';
import { DeltaDiff, UpdateModal } from './components/UpdateModal';
import { WardrobeModal } from './components/WardrobeModal';
import { ThirdPersonEngine } from './game/ThirdPersonEngine';
import { generateAiMeetingChat } from './game/ai';
import { soundEngine } from './game/audio';
import { TASK_STATIONS } from './game/mapData';
import {
  HATS,
  HatId,
  HudSnapshot,
  LobbyConfig,
  MeetingState,
  OUTFITS,
  OutfitId,
  Role,
  SUIT_COLORS,
  TaskStation,
} from './game/types';

const APPEARANCE_STORAGE_KEY = 'orbit_breach_appearance_v1';

function loadSavedAppearance(): {
  colorId: string;
  hatId: HatId;
  outfitId: OutfitId;
} {
  try {
    const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<{
        colorId: string;
        hatId: HatId;
        outfitId: OutfitId;
      }>;
      const colorId = SUIT_COLORS.some((c) => c.id === parsed.colorId)
        ? (parsed.colorId as string)
        : 'crimson';
      const hatId = HATS.some((h) => h.id === parsed.hatId)
        ? (parsed.hatId as HatId)
        : 'none';
      const outfitId = OUTFITS.some((o) => o.id === parsed.outfitId)
        ? (parsed.outfitId as OutfitId)
        : 'standard';
      return { colorId, hatId, outfitId };
    }
  } catch {
    // ignore storage errors
  }
  return { colorId: 'crimson', hatId: 'none', outfitId: 'standard' };
}

function saveAppearance(colorId: string, hatId: HatId, outfitId: OutfitId) {
  try {
    localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({ colorId, hatId, outfitId })
    );
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThirdPersonEngine | null>(null);

  const [lobbyConfig, setLobbyConfig] = useState<LobbyConfig>(() => {
    const saved = loadSavedAppearance();
    return {
      playerName: 'Commander',
      playerColorId: saved.colorId,
      playerHatId: saved.hatId,
      playerOutfitId: saved.outfitId,
      preferredRole: 'random',
      totalPlayers: 7,
      impostorCount: 1,
    };
  });

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [activeTask, setActiveTask] = useState<TaskStation | null>(null);
  const [meeting, setMeeting] = useState<MeetingState | null>(null);
  const [gameOver, setGameOver] = useState<{ winner: Role; reason: string } | null>(null);
  const [roleBanner, setRoleBanner] = useState<Role | null>(null);
  const [muted, setMuted] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<DeltaDiff | null>(null);

  useEffect(() => {
    const updater = window.orbitUpdater;
    if (!updater?.isDesktop) return;

    const checkQuietly = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      updater
        .checkForUpdates()
        .then((diff) => {
          setAvailableUpdate(diff.hasUpdate ? diff : null);
        })
        .catch(() => {});
    };

    checkQuietly();
    window.addEventListener('online', checkQuietly);
    const intervalId = window.setInterval(checkQuietly, 45000);

    return () => {
      window.removeEventListener('online', checkQuietly);
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new ThirdPersonEngine(mount, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onOpenTask: (taskId) => {
        const station = TASK_STATIONS.find((t) => t.id === taskId) ?? null;
        setWardrobeOpen(false);
        setActiveTask(station);
      },
      onOpenWardrobe: () => {
        setActiveTask(null);
        setWardrobeOpen(true);
      },
      onTriggerMeeting: (reason, caller, body) => {
        const initialMeeting: MeetingState = {
          reason,
          callerId: caller.id,
          callerName: caller.name,
          victimName: body?.victimName,
          victimColor: body?.color,
          phase: 'discussing',
          timer: 18,
          votes: {},
          chat: [],
          ejectedId: null,
          wasTie: false,
        };
        initialMeeting.chat = generateAiMeetingChat(engine.actors, initialMeeting);
        setActiveTask(null);
        setWardrobeOpen(false);
        setMeeting(initialMeeting);
      },
      onGameOver: (winner, reason) => {
        setActiveTask(null);
        setWardrobeOpen(false);
        setMeeting(null);
        setGameOver({ winner, reason });
      },
    });

    const initialSaved = loadSavedAppearance();
    engine.rebuildLobbyPreview(
      initialSaved.colorId,
      initialSaved.hatId,
      initialSaved.outfitId
    );

    engineRef.current = engine;

    const canvas = mount.querySelector('canvas');
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    canvas?.addEventListener('webglcontextlost', onLost);
    canvas?.addEventListener('webglcontextrestored', onRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleLobbyConfigChange = useCallback((next: LobbyConfig) => {
    setLobbyConfig(next);
    saveAppearance(next.playerColorId, next.playerHatId, next.playerOutfitId);
    engineRef.current?.rebuildLobbyPreview(
      next.playerColorId,
      next.playerHatId,
      next.playerOutfitId
    );
  }, []);

  const handleAppearanceChange = useCallback(
    (colorId: string, hatId: HatId, outfitId: OutfitId) => {
      saveAppearance(colorId, hatId, outfitId);
      setLobbyConfig((prev) => ({
        ...prev,
        playerColorId: colorId,
        playerHatId: hatId,
        playerOutfitId: outfitId,
      }));
      engineRef.current?.updatePlayerAppearance(colorId, hatId, outfitId);
    },
    []
  );

  const handleCloseWardrobe = useCallback(() => {
    setWardrobeOpen(false);
    if (engineRef.current?.phase === 'task_modal') {
      engineRef.current.setPhase('playing');
    }
  }, []);

  const handleStartGame = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundEngine.playClick();
    setGameOver(null);
    setMeeting(null);
    setActiveTask(null);
    setWardrobeOpen(false);
    engine.startGame(lobbyConfig);
    const p = engine.getPlayer();
    if (p) {
      setRoleBanner(p.role);
      window.setTimeout(() => setRoleBanner(null), 3200);
    }
  }, [lobbyConfig]);

  const handleBackToLobby = useCallback(() => {
    setGameOver(null);
    setMeeting(null);
    setActiveTask(null);
    setWardrobeOpen(false);
    engineRef.current?.returnToLobby();
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.muted = !soundEngine.muted;
    setMuted(soundEngine.muted);
  }, []);

  const phase = hud?.phase ?? 'lobby';
  const connectedVents = engineRef.current?.getConnectedVents() ?? [];
  const activePlayerSummary = hud?.actorsSummary.find((a) => a.isPlayer);
  const currentWardrobeColorId =
    phase === 'lobby'
      ? lobbyConfig.playerColorId
      : activePlayerSummary?.color.id ?? lobbyConfig.playerColorId;
  const currentWardrobeHatId =
    phase === 'lobby'
      ? lobbyConfig.playerHatId
      : activePlayerSummary?.hatId ?? lobbyConfig.playerHatId;
  const currentWardrobeOutfitId =
    phase === 'lobby'
      ? lobbyConfig.playerOutfitId
      : activePlayerSummary?.outfitId ?? lobbyConfig.playerOutfitId;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#04070e]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="fixed inset-0 h-full w-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="font-display text-lg font-bold text-slate-100">
              Graphics Context Paused
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Restoring WebGL rendering session...
            </p>
          </div>
        </div>
      )}

      {phase === 'lobby' && (
        <LobbyScreen
          config={lobbyConfig}
          availableUpdate={availableUpdate}
          onChange={handleLobbyConfigChange}
          onStart={handleStartGame}
          onOpenUpdates={() => setUpdatesOpen(true)}
          onOpenWardrobe={() => setWardrobeOpen(true)}
        />
      )}

      {wardrobeOpen && (
        <WardrobeModal
          colorId={currentWardrobeColorId}
          hatId={currentWardrobeHatId}
          outfitId={currentWardrobeOutfitId}
          onChangeAppearance={handleAppearanceChange}
          onClose={handleCloseWardrobe}
        />
      )}

      {updatesOpen && (
        <UpdateModal
          initialDiff={availableUpdate}
          onClose={() => setUpdatesOpen(false)}
        />
      )}

      {(phase === 'playing' || phase === 'task_modal') && hud && (
        <GameHUD
          hud={hud}
          muted={muted}
          connectedVents={connectedVents}
          onToggleMute={handleToggleMute}
          onResetCamera={() => engineRef.current?.resetCamera()}
          onUse={() => engineRef.current?.playerUseNearest()}
          onReport={() => engineRef.current?.playerReportNearestBody()}
          onKill={() => engineRef.current?.playerKillNearest()}
          onVentToggle={() => engineRef.current?.playerToggleOrCycleVent()}
          onVentHop={(ventId) => engineRef.current?.playerHopToVent(ventId)}
          onEmergencyMeeting={() => engineRef.current?.playerCallEmergencyMeeting()}
          onSabotage={(type) => engineRef.current?.triggerSabotage(type)}
          onJoystickMove={(x, y) => engineRef.current?.setMoveInput(x, y)}
        />
      )}

      {/* Brief Non-Blocking Role Reveal Banner */}
      {roleBanner && phase === 'playing' && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-20 flex justify-center px-4">
          <div
            className={`rounded-xl border px-6 py-3 text-center shadow-2xl ${
              roleBanner === 'impostor'
                ? 'border-rose-500/60 bg-rose-950/95 text-rose-100'
                : 'border-cyan-500/60 bg-[#091324]/95 text-cyan-100'
            }`}
          >
            <div className="font-display text-xl font-extrabold tracking-wide">
              {roleBanner === 'impostor' ? 'You are the Impostor' : 'You are a Crewmate'}
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              {roleBanner === 'impostor'
                ? 'Eliminate crewmates quietly, use vents, and trigger sabotages.'
                : 'Complete your station tasks and report suspicious activity.'}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Task Mini-Game Modal */}
      {phase === 'task_modal' && activeTask && (
        <TaskModal
          task={activeTask}
          onComplete={(taskId) => {
            setActiveTask(null);
            engineRef.current?.completePlayerTask(taskId);
          }}
          onCancel={() => {
            setActiveTask(null);
            engineRef.current?.setPhase('playing');
          }}
        />
      )}

      {/* Emergency Meeting & Voting Tablet */}
      {phase === 'meeting' && meeting && engineRef.current && (
        <MeetingModal
          meeting={meeting}
          actors={engineRef.current.actors}
          playerId="player"
          onUpdateMeeting={setMeeting}
          onCompleteMeeting={(ejectedId) => {
            setMeeting(null);
            engineRef.current?.finishMeeting(ejectedId);
          }}
        />
      )}

      {/* Match Outcome Summary */}
      {phase === 'gameover' && gameOver && hud && (
        <GameOverModal
          winner={gameOver.winner}
          winReason={gameOver.reason}
          hud={hud}
          onPlayAgain={handleStartGame}
          onBackToLobby={handleBackToLobby}
        />
      )}
    </div>
  );
}
