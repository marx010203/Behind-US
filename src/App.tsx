import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Activity, X } from 'lucide-react';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { KillOverlay } from './components/KillOverlay';
import { LobbyScreen } from './components/LobbyScreen';
import { MainMenuScreen } from './components/MainMenuScreen';
import { MeetingModal } from './components/MeetingModal';
import { MorphPickerModal } from './components/MorphPickerModal';
import { MultiplayerScreen } from './components/MultiplayerScreen';
import { OptionsModal } from './components/OptionsModal';
import { QuitModal } from './components/QuitModal';
import { SplashScreen } from './components/SplashScreen';
import { StationMapModal } from './components/StationMapModal';
import { TaskModal } from './components/TaskModal';
import { DeltaDiff, UpdateModal, checkRemoteDeltaForMobileOrWeb } from './components/UpdateModal';
import { WardrobeModal } from './components/WardrobeModal';
import { ThirdPersonEngine } from './game/ThirdPersonEngine';
import { generateAiMeetingChat } from './game/ai';
import { soundEngine } from './game/audio';
import { TASK_STATIONS } from './game/mapData';
import {
  fetchPublicRooms,
  getDefaultServerUrl,
  mpClient,
  saveServerUrl,
} from './game/multiplayerClient';
import {
  ExpRewardSummary,
  awardMatchExp,
  loadPlayerProfile,
} from './game/profile';
import {
  DEFAULT_ENABLED_ROLES,
  GameOptions,
  HATS,
  HatId,
  HudSnapshot,
  KillCinematicEvent,
  LobbyConfig,
  MeetingState,
  MpPublicRoomInfo,
  MpRoomState,
  OUTFITS,
  OutfitId,
  PETS,
  PetId,
  PlayerProfile,
  ROLE_META,
  Role,
  SUIT_COLORS,
  TaskStation,
  WinnerFaction,
  isCrewRole,
  isImpostorRole,
  isNeutralRole,
} from './game/types';

type MenuView = 'main' | 'singleplayer' | 'multiplayer';

const APPEARANCE_STORAGE_KEY = 'orbit_breach_appearance_v1';
const OPTIONS_STORAGE_KEY = 'orbit_breach_options_v1';

function loadSavedAppearance(): {
  colorId: string;
  hatId: HatId;
  outfitId: OutfitId;
  petId: PetId;
} {
  try {
    const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<{
        colorId: string;
        hatId: HatId;
        outfitId: OutfitId;
        petId: PetId;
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
      const petId = PETS.some((p) => p.id === parsed.petId)
        ? (parsed.petId as PetId)
        : 'none';
      return { colorId, hatId, outfitId, petId };
    }
  } catch {
    // ignore storage errors
  }
  return { colorId: 'crimson', hatId: 'none', outfitId: 'standard', petId: 'none' };
}

function saveAppearance(
  colorId: string,
  hatId: HatId,
  outfitId: OutfitId,
  petId: PetId
) {
  try {
    localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({ colorId, hatId, outfitId, petId })
    );
  } catch {
    // ignore storage errors
  }
}

function isMobileEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    Capacitor.isNativePlatform() ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

function loadSavedOptions(): GameOptions {
  const defaultQuality: 'high' | 'balanced' = isMobileEnvironment() ? 'balanced' : 'high';
  try {
    const raw = localStorage.getItem(OPTIONS_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<GameOptions>;
      return {
        muted: Boolean(p.muted),
        volume: typeof p.volume === 'number' ? p.volume : 0.8,
        cameraSensitivity:
          typeof p.cameraSensitivity === 'number' ? p.cameraSensitivity : 1.0,
        cameraFov: typeof p.cameraFov === 'number' ? p.cameraFov : 58,
        graphicsQuality:
          p.graphicsQuality === 'balanced' || p.graphicsQuality === 'high'
            ? p.graphicsQuality
            : defaultQuality,
      };
    }
  } catch {
    // ignore
  }
  return {
    muted: false,
    volume: 0.8,
    cameraSensitivity: 1.0,
    cameraFov: 58,
    graphicsQuality: defaultQuality,
  };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThirdPersonEngine | null>(null);
  const expAwardedRef = useRef(false);

  const [showSplash, setShowSplash] = useState(true);
  const [menuView, setMenuView] = useState<MenuView>('main');
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const [lobbyConfig, setLobbyConfig] = useState<LobbyConfig>(() => {
    const saved = loadSavedAppearance();
    const initialProfile = loadPlayerProfile();
    const safeOutfit = initialProfile.ownedOutfits.includes(saved.outfitId)
      ? saved.outfitId
      : 'standard';
    const safePet = initialProfile.ownedPets.includes(saved.petId)
      ? saved.petId
      : 'none';
    return {
      playerName: 'Commander',
      playerColorId: saved.colorId,
      playerHatId: saved.hatId,
      playerOutfitId: safeOutfit,
      playerPetId: safePet,
      preferredRole: 'random',
      totalPlayers: 7,
      impostorCount: 1,
      enabledRoles: { ...DEFAULT_ENABLED_ROLES },
    };
  });

  const [options, setOptions] = useState<GameOptions>(() => loadSavedOptions());
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [quitOpen, setQuitOpen] = useState(false);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [activeTask, setActiveTask] = useState<TaskStation | null>(null);
  const [meeting, setMeeting] = useState<MeetingState | null>(null);
  const [gameOver, setGameOver] = useState<{
    winner: WinnerFaction;
    reason: string;
  } | null>(null);
  const [lastExpReward, setLastExpReward] = useState<ExpRewardSummary | null>(null);
  const [roleBanner, setRoleBanner] = useState<Role | null>(null);
  const [killEvent, setKillEvent] = useState<KillCinematicEvent | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [morphPickerOpen, setMorphPickerOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<DeltaDiff | null>(null);

  // Multiplayer State
  const [mpServerUrl, setMpServerUrl] = useState<string>(() => getDefaultServerUrl());
  const [mpStatus, setMpStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [mpRoom, setMpRoom] = useState<MpRoomState | null>(null);
  const [mpPlayerId, setMpPlayerId] = useState<string | null>(null);
  const [mpPublicRooms, setMpPublicRooms] = useState<MpPublicRoomInfo[]>([]);
  const [mpRoomsLoading, setMpRoomsLoading] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);

  const handleKillDone = useCallback(() => {
    setKillEvent(null);
  }, []);

  const finalizeMatchExp = useCallback(
    (winner: WinnerFaction) => {
      if (expAwardedRef.current) return;
      expAwardedRef.current = true;
      const engine = engineRef.current;
      const p = engine?.getPlayer();
      const playerRole = p?.role ?? 'crewmate';
      const won =
        (winner === 'crewmate' && isCrewRole(playerRole)) ||
        (winner === 'impostor' && isImpostorRole(playerRole)) ||
        (winner === 'jester' && playerRole === 'jester') ||
        (winner === 'executioner' && playerRole === 'executioner');
      const stats = engine?.getMatchStats() ?? { tasksDone: 0, killsDone: 0 };
      const { nextProfile, summary } = awardMatchExp({
        won,
        tasksDone: stats.tasksDone,
        killsDone: stats.killsDone,
      });
      setProfile(nextProfile);
      setLastExpReward(summary);
    },
    []
  );

  useEffect(() => {
    soundEngine.muted = options.muted;
    soundEngine.volume = options.volume;
    engineRef.current?.applyOptions(options);
    try {
      localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify(options));
    } catch {
      // ignore
    }
  }, [options]);

  // Tab / Escape shortcut for Tactical Station Map
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Tab' && engineRef.current?.phase === 'playing') {
        e.preventDefault();
        soundEngine.playClick();
        setMapOpen((open) => !open);
      } else if (e.code === 'Escape' && mapOpen) {
        setMapOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mapOpen]);

  useEffect(() => {
    engineRef.current?.setPaused(showSplash);
  }, [showSplash]);

  useEffect(() => {
    const updater = window.orbitUpdater;

    const checkQuietly = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (updater?.isDesktop) {
        updater
          .checkForUpdates()
          .then((diff) => {
            setAvailableUpdate(diff.hasUpdate ? diff : null);
          })
          .catch(() => {});
      } else {
        checkRemoteDeltaForMobileOrWeb()
          .then((diff) => {
            setAvailableUpdate(diff.hasUpdate ? diff : null);
          })
          .catch(() => {});
      }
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
      onKillCinematic: (evt) => {
        setKillEvent(evt);
      },
      onOpenTask: (taskId) => {
        const station = TASK_STATIONS.find((t) => t.id === taskId) ?? null;
        setWardrobeOpen(false);
        setMapOpen(false);
        setVitalsOpen(false);
        setActiveTask(station);
      },
      onOpenWardrobe: () => {
        setActiveTask(null);
        setMapOpen(false);
        setVitalsOpen(false);
        setWardrobeOpen(true);
      },
      onOpenVitals: () => {
        setActiveTask(null);
        setWardrobeOpen(false);
        setMapOpen(false);
        setMorphPickerOpen(false);
        setVitalsOpen(true);
      },
      onOpenMorphPicker: () => {
        setActiveTask(null);
        setWardrobeOpen(false);
        setMapOpen(false);
        setVitalsOpen(false);
        setMorphPickerOpen(true);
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
        setMapOpen(false);
        setVitalsOpen(false);
        setMorphPickerOpen(false);
        setKillEvent(null);
        setMeeting(initialMeeting);
      },
      onGameOver: (winner, reason) => {
        setActiveTask(null);
        setWardrobeOpen(false);
        setMapOpen(false);
        setVitalsOpen(false);
        setMorphPickerOpen(false);
        setKillEvent(null);
        setMeeting(null);
        setGameOver({ winner, reason });
        finalizeMatchExp(winner);
      },
      onMpMove: (x, z, rotationY, walkPhase) => {
        mpClient.sendMove(x, z, rotationY, walkPhase);
      },
      onMpCompleteTask: (taskId) => mpClient.completeTask(taskId),
      onMpKill: (targetId) => mpClient.kill(targetId),
      onMpAbility: (targetId) => mpClient.useAbility(targetId),
      onMpVent: (inVent, ventId, x, z) => mpClient.vent(inVent, ventId, x, z),
      onMpSabotage: (type) => mpClient.sabotage(type),
      onMpFixSabotage: () => mpClient.fixSabotage(),
      onMpReport: (bodyId) => mpClient.reportBody(bodyId),
      onMpEmergency: () => mpClient.emergency(),
    });

    const initialSaved = loadSavedAppearance();
    engine.rebuildLobbyPreview(
      initialSaved.colorId,
      initialSaved.hatId,
      initialSaved.outfitId,
      initialSaved.petId
    );
    engine.applyOptions(loadSavedOptions());
    engine.setPaused(true);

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
  }, [finalizeMatchExp]);

  // Wire Multiplayer WebSocket Events
  useEffect(() => {
    mpClient.setEvents({
      onStatusChange: (status) => setMpStatus(status),
      onPublicRooms: (rooms) => setMpPublicRooms(rooms),
      onJoined: (playerId, room) => {
        setMpError(null);
        setMpPlayerId(playerId);
        setMpRoom(room);
      },
      onRoomState: (room) => {
        setMpRoom(room);
      },
      onMatchStarted: (world) => {
        const engine = engineRef.current;
        const pid = mpClient.playerId;
        if (!engine || !pid) return;
        expAwardedRef.current = false;
        setLastExpReward(null);
        soundEngine.playClick();
        setMpError(null);
        setGameOver(null);
        setMeeting(null);
        setActiveTask(null);
        setMapOpen(false);
        setVitalsOpen(false);
        setWardrobeOpen(false);
        setKillEvent(null);
        engine.startMultiplayerGame(world, pid);
        const me = world.actors.find((a) => a.id === pid);
        if (me) {
          setRoleBanner(me.role);
          window.setTimeout(() => setRoleBanner(null), 3600);
        }
      },
      onWorldUpdate: (world) => {
        const engine = engineRef.current;
        if (!engine) return;
        engine.applyMultiplayerSnapshot(world);

        if (world.phase === 'meeting' && world.meeting) {
          setActiveTask(null);
          setWardrobeOpen(false);
          setMapOpen(false);
          setVitalsOpen(false);
          setMorphPickerOpen(false);
          setKillEvent(null);
          setMeeting(world.meeting);
        } else {
          setMeeting(null);
        }

        if (world.phase === 'gameover' && world.winner) {
          setActiveTask(null);
          setWardrobeOpen(false);
          setMapOpen(false);
          setVitalsOpen(false);
          setMorphPickerOpen(false);
          setKillEvent(null);
          setMeeting(null);
          setGameOver({ winner: world.winner, reason: world.winReason });
          finalizeMatchExp(world.winner);
        }
      },
      onReturnedLobby: (room) => {
        setMpRoom(room);
        setGameOver(null);
        setMeeting(null);
        setActiveTask(null);
        setMapOpen(false);
        setVitalsOpen(false);
        setMorphPickerOpen(false);
        setWardrobeOpen(false);
        engineRef.current?.returnToLobby();
      },
      onKilled: (payload) => {
        if (payload.victimId === mpClient.playerId) {
          soundEngine.playKill();
        }
        engineRef.current?.triggerExternalKillEffect(
          payload.killerId,
          payload.victimId,
          Boolean(payload.shieldBlocked),
          payload.blockedReason
        );
      },
      onInspectResult: (text) => {
        engineRef.current?.setInspectResult(text);
      },
      onSabotageStarted: () => {
        soundEngine.playSabotagePulse();
      },
      onLeft: () => {
        setMpRoom(null);
        setMpPlayerId(null);
        if (engineRef.current?.mode === 'multiplayer') {
          setGameOver(null);
          setMeeting(null);
          setActiveTask(null);
          setMapOpen(false);
          setVitalsOpen(false);
          engineRef.current.returnToLobby();
        }
      },
      onError: (msg) => {
        setMpError(msg);
      },
    });
  }, [finalizeMatchExp]);

  const refreshMpRooms = useCallback(
    async (overrideUrl?: string) => {
      const target = overrideUrl || mpServerUrl;
      setMpRoomsLoading(true);
      try {
        if (mpClient.status === 'connected' && !overrideUrl) {
          mpClient.requestPublicRooms();
        }
        const list = await fetchPublicRooms(target);
        setMpPublicRooms(list);
      } finally {
        setMpRoomsLoading(false);
      }
    },
    [mpServerUrl]
  );

  const ensureMpConnected = useCallback(
    async (overrideUrl?: string) => {
      setMpError(null);
      const targetUrl = overrideUrl || mpServerUrl;
      if (!overrideUrl && mpClient.status === 'connected') {
        mpClient.requestPublicRooms();
        return true;
      }
      try {
        saveServerUrl(targetUrl);
        await mpClient.connect(targetUrl);
        mpClient.requestPublicRooms();
        return true;
      } catch (err) {
        setMpError(err instanceof Error ? err.message : 'Unable to connect to server.');
        return false;
      }
    },
    [mpServerUrl]
  );

  const handleOpenMultiplayer = useCallback(async () => {
    soundEngine.playClick();
    setMenuView('multiplayer');
    await Promise.all([ensureMpConnected(), refreshMpRooms()]);
  }, [ensureMpConnected, refreshMpRooms]);

  const handleCreateRoom = useCallback(
    async (isPublic = true) => {
      soundEngine.playClick();
      const ok = await ensureMpConnected();
      if (!ok) return;
      mpClient.createRoom(
        lobbyConfig.playerName,
        lobbyConfig.playerColorId,
        lobbyConfig.playerHatId,
        lobbyConfig.playerOutfitId,
        lobbyConfig.playerPetId,
        isPublic
      );
    },
    [ensureMpConnected, lobbyConfig]
  );

  const handleJoinRoom = useCallback(
    async (code: string) => {
      soundEngine.playClick();
      const ok = await ensureMpConnected();
      if (!ok) return;
      mpClient.joinRoom(
        code,
        lobbyConfig.playerName,
        lobbyConfig.playerColorId,
        lobbyConfig.playerHatId,
        lobbyConfig.playerOutfitId,
        lobbyConfig.playerPetId
      );
    },
    [ensureMpConnected, lobbyConfig]
  );

  const handleLobbyConfigChange = useCallback((next: LobbyConfig) => {
    setLobbyConfig(next);
    saveAppearance(
      next.playerColorId,
      next.playerHatId,
      next.playerOutfitId,
      next.playerPetId
    );
    engineRef.current?.rebuildLobbyPreview(
      next.playerColorId,
      next.playerHatId,
      next.playerOutfitId,
      next.playerPetId
    );
  }, []);

  const handleAppearanceChange = useCallback(
    (colorId: string, hatId: HatId, outfitId: OutfitId, petId: PetId) => {
      saveAppearance(colorId, hatId, outfitId, petId);
      setLobbyConfig((prev) => {
        if (mpClient.status === 'connected' && mpRoom) {
          mpClient.updateAppearance(prev.playerName, colorId, hatId, outfitId, petId);
        }
        return {
          ...prev,
          playerColorId: colorId,
          playerHatId: hatId,
          playerOutfitId: outfitId,
          playerPetId: petId,
        };
      });
      engineRef.current?.updatePlayerAppearance(colorId, hatId, outfitId, petId);
    },
    [mpRoom]
  );

  const handleMpNameChange = useCallback(
    (name: string) => {
      setLobbyConfig((prev) => ({ ...prev, playerName: name }));
      if (mpClient.status === 'connected' && mpRoom) {
        mpClient.updateAppearance(
          name,
          lobbyConfig.playerColorId,
          lobbyConfig.playerHatId,
          lobbyConfig.playerOutfitId,
          lobbyConfig.playerPetId
        );
      }
    },
    [lobbyConfig, mpRoom]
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
    expAwardedRef.current = false;
    setLastExpReward(null);
    soundEngine.playClick();
    setGameOver(null);
    setMeeting(null);
    setActiveTask(null);
    setMapOpen(false);
    setVitalsOpen(false);
    setMorphPickerOpen(false);
    setWardrobeOpen(false);
    engine.startGame(lobbyConfig);
    const p = engine.getPlayer();
    if (p) {
      setRoleBanner(p.role);
      window.setTimeout(() => setRoleBanner(null), 3600);
    }
  }, [lobbyConfig]);

  const handleBackToLobby = useCallback(() => {
    setGameOver(null);
    setMeeting(null);
    setActiveTask(null);
    setMapOpen(false);
    setVitalsOpen(false);
    setMorphPickerOpen(false);
    setWardrobeOpen(false);
    if (engineRef.current?.mode === 'multiplayer') {
      if (mpRoom && mpPlayerId && mpRoom.hostId === mpPlayerId) {
        mpClient.returnToLobby();
      } else {
        mpClient.leaveRoom();
        engineRef.current?.returnToLobby();
      }
      setMenuView('multiplayer');
      return;
    }
    engineRef.current?.returnToLobby();
  }, [mpRoom, mpPlayerId]);

  const handleToggleMute = useCallback(() => {
    setOptions((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleQuitApp = useCallback(async () => {
    soundEngine.playClick();
    if (window.orbitApp?.quit) {
      await window.orbitApp.quit();
      return;
    }
    if (Capacitor.isNativePlatform()) {
      await CapApp.exitApp();
      return;
    }
    setQuitOpen(true);
  }, []);

  const phase = hud?.phase ?? 'lobby';
  const isMultiplayer = engineRef.current?.mode === 'multiplayer';
  const isMpHost = Boolean(mpRoom && mpPlayerId && mpRoom.hostId === mpPlayerId);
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
  const currentWardrobePetId =
    phase === 'lobby'
      ? lobbyConfig.playerPetId
      : activePlayerSummary?.petId ?? lobbyConfig.playerPetId;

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

      {showSplash && <SplashScreen onContinue={() => setShowSplash(false)} />}

      {!showSplash && phase === 'lobby' && menuView === 'main' && (
        <MainMenuScreen
          playerName={lobbyConfig.playerName}
          profile={profile}
          availableUpdate={availableUpdate}
          onSingleplayer={() => {
            soundEngine.playClick();
            setMenuView('singleplayer');
          }}
          onMultiplayer={handleOpenMultiplayer}
          onWardrobe={() => {
            soundEngine.playClick();
            setWardrobeOpen(true);
          }}
          onOptions={() => {
            soundEngine.playClick();
            setOptionsOpen(true);
          }}
          onOpenUpdates={() => setUpdatesOpen(true)}
          onQuit={handleQuitApp}
        />
      )}

      {phase === 'lobby' && menuView === 'singleplayer' && (
        <LobbyScreen
          config={lobbyConfig}
          availableUpdate={availableUpdate}
          onChange={handleLobbyConfigChange}
          onStart={handleStartGame}
          onBack={() => {
            soundEngine.playClick();
            setMenuView('main');
          }}
          onOpenUpdates={() => setUpdatesOpen(true)}
          onOpenWardrobe={() => setWardrobeOpen(true)}
        />
      )}

      {phase === 'lobby' && menuView === 'multiplayer' && (
        <MultiplayerScreen
          playerName={lobbyConfig.playerName}
          colorId={lobbyConfig.playerColorId}
          hatId={lobbyConfig.playerHatId}
          outfitId={lobbyConfig.playerOutfitId}
          petId={lobbyConfig.playerPetId}
          status={mpStatus}
          serverUrl={mpServerUrl}
          room={mpRoom}
          localPlayerId={mpPlayerId}
          publicRooms={mpPublicRooms}
          roomsLoading={mpRoomsLoading}
          error={mpError}
          onChangeName={handleMpNameChange}
          onChangeServerUrl={(url) => {
            setMpServerUrl(url);
            saveServerUrl(url);
          }}
          onConnect={(overrideUrl) => {
            ensureMpConnected(overrideUrl);
            refreshMpRooms(overrideUrl);
          }}
          onRefreshRooms={() => refreshMpRooms()}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={() => {
            soundEngine.playClick();
            mpClient.leaveRoom();
          }}
          onUpdateSettings={(count, enabledRoles, isPublic) =>
            mpClient.updateSettings(count, enabledRoles, isPublic)
          }
          onStartMatch={() => mpClient.startGame()}
          onOpenWardrobe={() => setWardrobeOpen(true)}
          onBack={() => {
            soundEngine.playClick();
            setMenuView('main');
          }}
        />
      )}

      {wardrobeOpen && (
        <WardrobeModal
          colorId={currentWardrobeColorId}
          hatId={currentWardrobeHatId}
          outfitId={currentWardrobeOutfitId}
          petId={currentWardrobePetId}
          profile={profile}
          onProfileUpdate={setProfile}
          onChangeAppearance={handleAppearanceChange}
          onClose={handleCloseWardrobe}
        />
      )}

      {optionsOpen && (
        <OptionsModal
          options={options}
          onChange={setOptions}
          onOpenUpdates={() => setUpdatesOpen(true)}
          onClose={() => setOptionsOpen(false)}
        />
      )}

      {quitOpen && <QuitModal onResume={() => setQuitOpen(false)} />}

      {updatesOpen && (
        <UpdateModal
          initialDiff={availableUpdate}
          onClose={() => setUpdatesOpen(false)}
        />
      )}

      {(phase === 'playing' || phase === 'task_modal') && hud && (
        <GameHUD
          hud={hud}
          muted={options.muted}
          connectedVents={connectedVents}
          onToggleMute={handleToggleMute}
          onResetCamera={() => engineRef.current?.resetCamera()}
          onOpenMap={() => setMapOpen(true)}
          onUse={() => engineRef.current?.playerUseNearest()}
          onReport={() => engineRef.current?.playerReportNearestBody()}
          onKill={() => engineRef.current?.playerKillNearest()}
          onAbility={() => engineRef.current?.playerUseAbility()}
          onVentToggle={() => engineRef.current?.playerToggleOrCycleVent()}
          onVentHop={(ventId) => engineRef.current?.playerHopToVent(ventId)}
          onEmergencyMeeting={() => engineRef.current?.playerCallEmergencyMeeting()}
          onSabotage={(type) => engineRef.current?.triggerSabotage(type)}
          onJoystickMove={(x, y) => engineRef.current?.setMoveInput(x, y)}
        />
      )}

      {/* Full Station Blueprint Map */}
      {mapOpen && hud && phase === 'playing' && (
        <StationMapModal
          playerRoomName={hud.playerRoomName}
          playerPos={hud.playerPos}
          playerRole={hud.playerRole}
          playerTasks={hud.playerTasks}
          sabotageType={hud.sabotage.type}
          onClose={() => setMapOpen(false)}
        />
      )}

      {/* Scientist Vitals Monitor Modal */}
      {vitalsOpen && hud && (phase === 'playing' || phase === 'task_modal') && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-teal-500/50 bg-[#09121e] p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 mb-3">
              <div className="flex items-center gap-2 text-teal-300 font-display font-bold text-base">
                <Activity className="h-4 w-4" />
                <span>Scientist Vitals Monitor</span>
              </div>
              <button
                type="button"
                onClick={() => setVitalsOpen(false)}
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto thin-scroll">
              {hud.actorsSummary.map((a) => (
                <div
                  key={a.id}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs ${
                    a.alive
                      ? 'border-emerald-500/35 bg-emerald-950/20'
                      : 'border-rose-500/40 bg-rose-950/25'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-3 shrink-0 rounded-sm"
                      style={{ backgroundColor: a.color.hex }}
                    />
                    <span className="truncate font-semibold text-slate-100">
                      {a.name}
                      {a.isPlayer ? ' (You)' : ''}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 font-bold text-[10px] tracking-wide ${
                      a.alive ? 'text-emerald-300' : 'text-rose-400'
                    }`}
                  >
                    {a.alive ? 'OK' : 'DEAD'}
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setVitalsOpen(false)}
              className="mt-3 w-full rounded-lg bg-teal-500 py-2 text-xs font-bold text-slate-950 hover:bg-teal-400"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Shapeshifter Morph Target Picker Modal */}
      {morphPickerOpen && hud && (phase === 'playing' || phase === 'task_modal') && (
        <MorphPickerModal
          targets={hud.actorsSummary}
          onSelect={(targetId) => {
            setMorphPickerOpen(false);
            engineRef.current?.playerMorphInto(targetId);
          }}
          onClose={() => setMorphPickerOpen(false)}
        />
      )}

      {/* Kill Slash / Shield Absorption Cinematic Overlay */}
      {killEvent && phase !== 'gameover' && (
        <KillOverlay event={killEvent} onDone={handleKillDone} />
      )}

      {/* Brief Non-Blocking Role Reveal Banner */}
      {roleBanner && phase === 'playing' && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-20 flex justify-center px-4">
          <div
            className={`rounded-xl border px-6 py-3 text-center shadow-2xl ${
              isImpostorRole(roleBanner)
                ? 'border-rose-500/60 bg-rose-950/95 text-rose-100'
                : isNeutralRole(roleBanner)
                  ? 'border-fuchsia-500/60 bg-[#1a0d26]/95 text-fuchsia-100'
                  : 'border-cyan-500/60 bg-[#091324]/95 text-cyan-100'
            }`}
          >
            <div
              className="font-display text-xl font-extrabold tracking-wide"
              style={{ color: ROLE_META[roleBanner].accent }}
            >
              You are the {ROLE_META[roleBanner].name}
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              {ROLE_META[roleBanner].summary}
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
          playerId={isMultiplayer ? mpPlayerId ?? 'player' : 'player'}
          isMultiplayer={isMultiplayer}
          onMpChat={(text) => mpClient.sendChat(text)}
          onMpVote={(targetId) => mpClient.vote(targetId)}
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
          expReward={lastExpReward}
          totalExp={profile.exp}
          canPlayAgain={!isMultiplayer || isMpHost}
          backLabel={isMultiplayer ? 'Room Lobby' : 'Lobby Setup'}
          onPlayAgain={() => {
            if (isMultiplayer) {
              mpClient.startGame();
            } else {
              handleStartGame();
            }
          }}
          onBackToLobby={handleBackToLobby}
        />
      )}
    </div>
  );
}
