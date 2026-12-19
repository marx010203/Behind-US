import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { assignNextBotGoal, updateAiBots } from './ai';
import {
  EMERGENCY_BUTTON_POS,
  SABOTAGE_FIX_PANELS,
  TASK_STATIONS,
  VENTS,
  WARDROBE_POS,
  clampCameraToWalls,
  getRoomAt,
  hasLineOfSight,
  resolveWallCollisions,
} from './mapData';
import {
  CrewmateRig,
  StationSceneObjects,
  applyRigAppearance,
  buildStationScene,
  createCrewmateMesh,
  createDeadBodyMesh,
  createKillBurstMesh,
} from './models';
import { ProceduralTextures, createProceduralTextures } from './textures';
import {
  CrewActor,
  DEFAULT_ENABLED_ROLES,
  DeadBody,
  GameOptions,
  GamePhase,
  HATS,
  HatId,
  HudSnapshot,
  KillCinematicEvent,
  LobbyConfig,
  MpWorldSnapshot,
  OUTFITS,
  OutfitId,
  PETS,
  PetId,
  ProximityPrompt,
  Role,
  SUIT_COLORS,
  SabotageState,
  SabotageType,
  VentNode,
  WinnerFaction,
  isCrewRole,
  isImpostorRole,
} from './types';

// Module-level reusable math helpers (zero GC inside animation loop)
const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();

const BOT_NAMES = [
  'Astra',
  'Vega',
  'Orion',
  'Lyra',
  'Nova',
  'Kael',
  'Zuri',
  'Sol',
  'Echo',
];

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onOpenTask: (taskId: string) => void;
  onOpenWardrobe: () => void;
  onTriggerMeeting: (
    reason: 'emergency' | 'body',
    caller: CrewActor,
    body?: DeadBody
  ) => void;
  onGameOver: (winner: WinnerFaction, reason: string) => void;
  onKillCinematic?: (evt: KillCinematicEvent) => void;
  onOpenVitals?: () => void;
  onOpenMorphPicker?: () => void;
  onMpMove?: (x: number, z: number, rotationY: number, walkPhase: number) => void;
  onMpCompleteTask?: (taskId: string) => void;
  onMpKill?: (targetId: string) => void;
  onMpAbility?: (targetId: string) => void;
  onMpVent?: (inVent: boolean, ventId: string | null, x: number, z: number) => void;
  onMpSabotage?: (type: Exclude<SabotageType, null>) => void;
  onMpFixSabotage?: () => void;
  onMpReport?: (bodyId: string) => void;
  onMpEmergency?: () => void;
}

export class ThirdPersonEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private isMobileDevice: boolean;
  private currentQuality: 'high' | 'balanced' = 'high';
  private roomLightsEnabled = true;
  private envTexture: THREE.Texture | null = null;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private station: StationSceneObjects;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private paused = false;

  // Lighting refs for Sabotage dimming
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;

  // Dynamic meshes
  private actorRigs = new Map<string, CrewmateRig>();
  private bodyMeshes = new Map<string, THREE.Group>();
  private killBurstEffects: { mesh: THREE.Group; age: number }[] = [];
  private lobbyPreviewRig: CrewmateRig | null = null;
  private lobbyPreviewColorId = 'crimson';
  private lobbyPreviewHatId: HatId = 'none';
  private lobbyPreviewOutfitId: OutfitId = 'standard';
  private lobbyPreviewPetId: PetId = 'none';

  // Game State
  public mode: 'singleplayer' | 'multiplayer' = 'singleplayer';
  private localPlayerId = 'player';
  public phase: GamePhase = 'lobby';
  public actors: CrewActor[] = [];
  public bodies: DeadBody[] = [];
  public sabotage: SabotageState = { type: null, timer: 0, fixedByPlayer: false };
  private sabotageCooldown = 12;
  private emergencyCooldown = 10;
  private winner: WinnerFaction | null = null;
  private winReason = '';
  private inspectResult: string | null = null;
  private inspectResultTimer = 0;
  private totalTasksTarget = 0;
  private totalTasksCompleted = 0;
  private playerKillsCount = 0;
  private killCamTimer = 0;
  private killEventSeq = 1;
  private elapsedTime = 0;
  private hudEmitAccum = 0;
  private lastFootstepStep = new Map<string, number>();
  private mpMoveAccum = 0;
  private footstepAccum = 0;
  private sabotagePulseAccum = 0;

  // Controls & Camera Orbit
  private keys: Record<string, boolean> = {};
  private joystickMove = { x: 0, y: 0 };
  private cameraSensitivity = 1.0;
  private camYaw = Math.PI; // Facing -Z into station initially
  private camPitch = 0.48;
  private camDist = 6.2;
  private isDragging = false;
  private lastPointer = { x: 0, y: 0 };
  private currentCamPos = new THREE.Vector3(0, 5, 10);

  // Bound event listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onWheelBound: (e: WheelEvent) => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isMobileDevice =
      typeof window !== 'undefined' &&
      (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
        window.matchMedia('(pointer: coarse)').matches);
    this.currentQuality = this.isMobileDevice ? 'balanced' : 'high';

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobileDevice,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : this.isMobileDevice ? 0.88 : Math.min(window.devicePixelRatio, 1.75)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !this.isMobileDevice;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04070e);
    this.fog = new THREE.FogExp2(0x050811, 0.015);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.1, 160);

    // Studio IBL Environment Map (skip heavy PMREM cost on mobile/software GL)
    if (!this.isSoftwareGl && !this.isMobileDevice) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.envTexture;
      pmrem.dispose();
    }

    // Warm/Cool 3-Point Rig
    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, this.isMobileDevice ? 1.02 : 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1e0, 1.35);
    this.keyLight.position.set(16, 28, 14);
    this.keyLight.castShadow = !this.isSoftwareGl && !this.isMobileDevice;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 85;
    const d = 38;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.5);
    this.rimLight.position.set(-22, 16, -24);
    this.scene.add(this.rimLight);

    const maxAniso = this.isMobileDevice ? 2 : Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createProceduralTextures(maxAniso);
    this.station = buildStationScene(this.textures, this.isSoftwareGl || this.isMobileDevice);
    this.scene.add(this.station.stationGroup);

    // Lobby preview character standing near Cafeteria table
    this.rebuildLobbyPreview('crimson');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onWheelBound = this.handleWheel.bind(this);

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: true });

    this.clock.start();
    this.tick();
  }

  public rebuildLobbyPreview(
    colorId: string,
    hatId: HatId = this.lobbyPreviewHatId,
    outfitId: OutfitId = this.lobbyPreviewOutfitId,
    petId: PetId = this.lobbyPreviewPetId
  ) {
    this.lobbyPreviewColorId = colorId;
    this.lobbyPreviewHatId = hatId;
    this.lobbyPreviewOutfitId = outfitId;
    this.lobbyPreviewPetId = petId;

    const suit = SUIT_COLORS.find((c) => c.id === colorId) ?? SUIT_COLORS[0];
    if (!this.lobbyPreviewRig) {
      this.lobbyPreviewRig = createCrewmateMesh(
        suit,
        this.textures.contactShadow,
        this.isSoftwareGl || this.isMobileDevice
      );
      this.lobbyPreviewRig.group.position.set(1.8, 0, 4.3);
      this.scene.add(this.lobbyPreviewRig.group);
    }
    applyRigAppearance(this.lobbyPreviewRig, suit, hatId, outfitId, petId);
    this.lobbyPreviewRig.group.visible = this.phase === 'lobby';
  }

  public updatePlayerAppearance(
    colorId: string,
    hatId: HatId,
    outfitId: OutfitId,
    petId: PetId = this.lobbyPreviewPetId
  ) {
    const suit = SUIT_COLORS.find((c) => c.id === colorId) ?? SUIT_COLORS[0];
    this.lobbyPreviewColorId = colorId;
    this.lobbyPreviewHatId = hatId;
    this.lobbyPreviewOutfitId = outfitId;
    this.lobbyPreviewPetId = petId;

    if (this.phase === 'lobby') {
      this.rebuildLobbyPreview(colorId, hatId, outfitId, petId);
      return;
    }

    const p = this.getPlayer();
    if (!p) return;
    p.color = suit;
    p.hatId = hatId;
    p.outfitId = outfitId;
    p.petId = petId;

    const rig = this.actorRigs.get(p.id);
    if (rig) {
      applyRigAppearance(rig, suit, hatId, outfitId, petId);
      if (isImpostorRole(p.role)) {
        (rig.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
      }
    }
    this.emitHud();
  }

  public applyOptions(options: GameOptions) {
    this.cameraSensitivity = options.cameraSensitivity;
    this.camera.fov = options.cameraFov;
    this.camera.updateProjectionMatrix();
    this.currentQuality = options.graphicsQuality;

    if (!this.isSoftwareGl) {
      const high = options.graphicsQuality === 'high';
      this.renderer.shadowMap.enabled = high;
      this.keyLight.castShadow = high;
      this.roomLightsEnabled = high;

      // Disable 10 per-room PointLights + PMREM IBL in Balanced mode for smooth mobile 60 FPS
      for (const light of this.station.roomLights) {
        light.visible = high;
      }
      if (high && !this.envTexture) {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
      }
      this.scene.environment = high ? this.envTexture : null;
      this.renderer.setPixelRatio(
        high
          ? Math.min(window.devicePixelRatio, 1.75)
          : this.isMobileDevice
            ? 0.88
            : Math.min(window.devicePixelRatio, 1.2)
      );
    }
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (!paused) {
      this.clock.getDelta();
    }
  }

  public startGame(config: LobbyConfig) {
    this.mode = 'singleplayer';
    this.localPlayerId = 'player';
    // Clear existing actor & body meshes
    this.actorRigs.forEach((rig) => this.scene.remove(rig.group));
    this.actorRigs.clear();
    this.bodyMeshes.forEach((m) => this.scene.remove(m));
    this.bodyMeshes.clear();
    this.killBurstEffects.forEach((fx) => this.scene.remove(fx.mesh));
    this.killBurstEffects = [];

    if (this.lobbyPreviewRig) {
      this.lobbyPreviewRig.group.visible = false;
    }

    this.bodies = [];
    this.sabotage = { type: null, timer: 0, fixedByPlayer: false };
    this.sabotageCooldown = 12;
    this.emergencyCooldown = 12;
    this.winner = null;
    this.winReason = '';
    this.playerKillsCount = 0;
    this.killCamTimer = 0;
    this.elapsedTime = 0;

    const playerColor =
      SUIT_COLORS.find((c) => c.id === config.playerColorId) ?? SUIT_COLORS[0];
    const remainingColors = SUIT_COLORS.filter((c) => c.id !== playerColor.id).sort(
      () => Math.random() - 0.5
    );
    const botNames = [...BOT_NAMES].sort(() => Math.random() - 0.5);

    const total = Math.max(5, Math.min(9, config.totalPlayers));
    const impCount = Math.min(config.impostorCount, total >= 7 ? 2 : 1);

    // Build full role deck honoring all enabled Special & Neutral Roles
    const enabled = config.enabledRoles ?? DEFAULT_ENABLED_ROLES;

    const impPool: Role[] = [];
    if (enabled.shapeshifter) impPool.push('shapeshifter');
    if (enabled.viper) impPool.push('viper');
    if (enabled.phantom) impPool.push('phantom');
    impPool.sort(() => Math.random() - 0.5);

    const impDeck: Role[] = [];
    for (const r of impPool) {
      if (impDeck.length < impCount) impDeck.push(r);
    }
    while (impDeck.length < impCount) {
      impDeck.push('impostor');
    }

    const neutralPool: Role[] = [];
    if (enabled.jester) neutralPool.push('jester');
    if (enabled.executioner && total >= 6) neutralPool.push('executioner');
    neutralPool.sort(() => Math.random() - 0.5);

    const neutralDeck: Role[] = [];
    const maxNeutrals = total >= 7 ? 2 : 1;
    for (const nr of neutralPool) {
      if (neutralDeck.length < maxNeutrals) neutralDeck.push(nr);
    }

    const crewCountNeeded = Math.max(2, total - impDeck.length - neutralDeck.length);
    const crewPool: Role[] = [];
    if (enabled.sheriff) crewPool.push('sheriff');
    if (enabled.medic) crewPool.push('medic');
    if (enabled.engineer) crewPool.push('engineer');
    if (enabled.scientist) crewPool.push('scientist');
    if (enabled.detective) crewPool.push('detective');
    if (enabled.snitch) crewPool.push('snitch');
    if (enabled.guardian) crewPool.push('guardian');
    crewPool.sort(() => Math.random() - 0.5);

    const crewDeck: Role[] = [];
    for (const cr of crewPool) {
      if (crewDeck.length < crewCountNeeded) crewDeck.push(cr);
    }
    while (crewDeck.length < crewCountNeeded) {
      crewDeck.push('crewmate');
    }

    const fullDeck = [...impDeck, ...neutralDeck, ...crewDeck].slice(0, total).sort(() => Math.random() - 0.5);
    let playerRole: Role = fullDeck[0];
    if (config.preferredRole !== 'random') {
      const idx = fullDeck.indexOf(config.preferredRole);
      if (idx !== -1) {
        [fullDeck[0], fullDeck[idx]] = [fullDeck[idx], fullDeck[0]];
        playerRole = fullDeck[0];
      } else {
        fullDeck[0] = config.preferredRole;
        playerRole = config.preferredRole;
      }
    }

    const botCount = total - 1;
    const botRoles = fullDeck.slice(1).sort(() => Math.random() - 0.5);

    this.actors = [];
    const spawnAngleStep = (Math.PI * 2) / total;
    const spawnRadius = 5.4;

    const pickTaskSet = () => {
      const shuffled = [...TASK_STATIONS].sort(() => Math.random() - 0.5);
      return shuffled.slice(0, 4).map((t) => t.id);
    };

    // Create Player at index 0
    const pAngle = 0;
    const playerActor: CrewActor = {
      id: 'player',
      name: config.playerName.trim() || 'Commander',
      color: playerColor,
      hatId: config.playerHatId,
      outfitId: config.playerOutfitId,
      petId: config.playerPetId ?? 'none',
      role: playerRole,
      alive: true,
      isPlayer: true,
      x: Math.sin(pAngle) * spawnRadius,
      z: Math.cos(pAngle) * spawnRadius,
      rotationY: Math.PI,
      speed: 6.4,
      walkPhase: 0,
      currentRoom: 'cafeteria',
      currentRoomName: 'Cafeteria',
      inVent: false,
      currentVentId: null,
      killCooldown: isImpostorRole(playerRole) || playerRole === 'sheriff' ? 12 : 0,
      abilityCooldown: playerRole === 'medic' || playerRole === 'shapeshifter' ? 10 : 0,
      shielded: false,
      disguisedAs: null,
      disguiseTimer: 0,
      path: [],
      targetWaypointId: null,
      pauseTimer: 0,
      assignedTaskIds: pickTaskSet(),
      completedTaskIds: [],
      sightings: [],
      sawKillById: null,
      sawKillRoom: null,
      fakeTaskTimer: 0,
    };
    this.actors.push(playerActor);

    // Create AI Bots with varied hats, outfits, and occasional pets
    const botHatPool = HATS.map((h) => h.id);
    const botOutfitPool = OUTFITS.map((o) => o.id);
    const botPetPool: PetId[] = PETS.map((p) => p.id);
    for (let i = 0; i < botCount; i++) {
      const ang = (i + 1) * spawnAngleStep;
      const role = botRoles[i];
      const bot: CrewActor = {
        id: `bot_${i}`,
        name: botNames[i % botNames.length],
        color: remainingColors[i % remainingColors.length],
        hatId: botHatPool[Math.floor(Math.random() * botHatPool.length)],
        outfitId: botOutfitPool[Math.floor(Math.random() * botOutfitPool.length)],
        petId:
          Math.random() < 0.45
            ? botPetPool[Math.floor(Math.random() * botPetPool.length)]
            : 'none',
        role,
        alive: true,
        isPlayer: false,
        x: Math.sin(ang) * spawnRadius,
        z: Math.cos(ang) * spawnRadius,
        rotationY: ang + Math.PI,
        speed: 4.5 + Math.random() * 0.5,
        walkPhase: 0,
        currentRoom: 'cafeteria',
        currentRoomName: 'Cafeteria',
        inVent: false,
        currentVentId: null,
        killCooldown: isImpostorRole(role) || role === 'sheriff' ? 16 : 0,
        abilityCooldown: role === 'medic' || role === 'shapeshifter' ? 12 : 0,
        shielded: false,
        disguisedAs: null,
        disguiseTimer: 0,
        path: [],
        targetWaypointId: null,
        pauseTimer: 0.6 + Math.random() * 1.4,
        assignedTaskIds: pickTaskSet(),
        completedTaskIds: [],
        sightings: [],
        sawKillById: null,
        sawKillRoom: null,
        fakeTaskTimer: 0,
      };
      assignNextBotGoal(bot, this.sabotage);
      this.actors.push(bot);
    }

    // Create 3D meshes for all actors
    for (const actor of this.actors) {
      const rig = createCrewmateMesh(
        actor.color,
        this.textures.contactShadow,
        this.isSoftwareGl || this.isMobileDevice
      );
      applyRigAppearance(rig, actor.color, actor.hatId, actor.outfitId, actor.petId);
      rig.group.position.set(actor.x, 0, actor.z);
      rig.group.rotation.y = actor.rotationY;
      // Show subtle impostor red ring only if player is impostor-faction and actor is teammate
      if (isImpostorRole(playerRole) && isImpostorRole(actor.role)) {
        (rig.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
        (rig.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.75;
      } else if (actor.isPlayer) {
        (rig.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.65;
      } else {
        (rig.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.18;
      }
      this.scene.add(rig.group);
      this.actorRigs.set(actor.id, rig);
    }

    // Assign random Crewmate target for each Executioner
    const crewActors = this.actors.filter((a) => isCrewRole(a.role));
    for (const actor of this.actors) {
      if (actor.role === 'executioner') {
        const choices = crewActors.filter((c) => c.id !== actor.id);
        if (choices.length > 0) {
          actor.executionerTargetId =
            choices[Math.floor(Math.random() * choices.length)].id;
        } else {
          actor.role = 'jester';
        }
      }
    }
    this.inspectResult = null;
    this.inspectResultTimer = 0;

    this.recomputeTaskProgress();
    this.updateTaskBeacons();
    this.camYaw = Math.PI;
    this.camPitch = 0.46;
    this.camDist = 6.2;
    this.currentCamPos.set(playerActor.x, 4.5, playerActor.z + 6);
    this.phase = 'playing';
    this.emitHud();
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    if (phase === 'lobby' && this.lobbyPreviewRig) {
      this.lobbyPreviewRig.group.visible = true;
    }
    this.emitHud();
  }

  public startMultiplayerGame(world: MpWorldSnapshot, localPlayerId: string) {
    this.mode = 'multiplayer';
    this.localPlayerId = localPlayerId;
    this.actorRigs.forEach((rig) => this.scene.remove(rig.group));
    this.actorRigs.clear();
    this.bodyMeshes.forEach((m) => this.scene.remove(m));
    this.bodyMeshes.clear();
    this.killBurstEffects.forEach((fx) => this.scene.remove(fx.mesh));
    this.killBurstEffects = [];
    this.actors = [];
    this.bodies = [];

    if (this.lobbyPreviewRig) {
      this.lobbyPreviewRig.group.visible = false;
    }

    this.elapsedTime = 0;
    this.playerKillsCount = 0;
    this.killCamTimer = 0;
    this.winner = null;
    this.winReason = '';
    this.applyMultiplayerSnapshot(world);

    const p = this.getPlayer();
    this.camYaw = Math.PI;
    this.camPitch = 0.46;
    this.camDist = 6.2;
    this.currentCamPos.set(p?.x ?? 0, 4.5, (p?.z ?? 4.5) + 6);
    this.phase = 'playing';
    this.emitHud();
  }

  public applyMultiplayerSnapshot(world: MpWorldSnapshot) {
    if (this.mode !== 'multiplayer') return;

    const existingMap = new Map(this.actors.map((a) => [a.id, a]));
    const nextIds = new Set(world.actors.map((a) => a.id));

    // Remove disconnected players
    for (const oldActor of this.actors) {
      if (!nextIds.has(oldActor.id)) {
        const rig = this.actorRigs.get(oldActor.id);
        if (rig) this.scene.remove(rig.group);
        this.actorRigs.delete(oldActor.id);
      }
    }

    const nextActors: CrewActor[] = [];
    for (const snap of world.actors) {
      const displayColorId = snap.disguisedAs?.colorId ?? snap.colorId;
      const displayHatId = snap.disguisedAs?.hatId ?? snap.hatId;
      const displayOutfitId = snap.disguisedAs?.outfitId ?? snap.outfitId;
      const suit = SUIT_COLORS.find((c) => c.id === snap.colorId) ?? SUIT_COLORS[0];
      const displaySuit =
        SUIT_COLORS.find((c) => c.id === displayColorId) ?? suit;
      const isMe = snap.id === this.localPlayerId;
      const prev = existingMap.get(snap.id);

      if (prev) {
        const prevDispColor = prev.disguisedAs?.colorId ?? prev.color.id;
        const prevDispHat = prev.disguisedAs?.hatId ?? prev.hatId;
        const prevDispOutfit = prev.disguisedAs?.outfitId ?? prev.outfitId;
        const appearanceChanged =
          prevDispColor !== displayColorId ||
          prevDispHat !== displayHatId ||
          prevDispOutfit !== displayOutfitId ||
          prev.petId !== snap.petId;

        prev.name = snap.name;
        prev.color = suit;
        prev.hatId = snap.hatId;
        prev.outfitId = snap.outfitId;
        prev.petId = snap.petId ?? 'none';
        prev.role = snap.role;
        prev.alive = snap.alive;
        prev.inVent = snap.inVent;
        prev.currentVentId = snap.currentVentId;
        prev.killCooldown = snap.killCooldown;
        prev.abilityCooldown = snap.abilityCooldown ?? 0;
        prev.shielded = Boolean(snap.shielded);
        prev.shieldedBy = snap.shieldedBy ?? null;
        prev.invisibleTimer = snap.invisibleTimer ?? 0;
        const prevCocoon = prev.morphCocoonTimer ?? 0;
        prev.morphCocoonTimer = snap.morphCocoonTimer ?? 0;
        if (prevCocoon <= 0 && (prev.morphCocoonTimer ?? 0) > 0) {
          const pLocal = this.getPlayer();
          if (pLocal && Math.hypot(prev.x - pLocal.x, prev.z - pLocal.z) < 12) {
            soundEngine.playMorphCocoon();
          }
        }
        prev.hasKilledRecently = Boolean(snap.hasKilledRecently);
        prev.executionerTargetId = snap.executionerTargetId ?? null;
        prev.disguisedAs = snap.disguisedAs ?? null;
        prev.disguiseTimer = snap.disguiseTimer ?? 0;
        prev.assignedTaskIds = snap.assignedTaskIds;
        prev.completedTaskIds = snap.completedTaskIds;
        prev.currentRoomName = snap.currentRoomName;

        // If local player was teleported by meeting or kill, snap; otherwise keep smooth client movement
        if (!isMe || world.phase === 'meeting' || Math.hypot(prev.x - snap.x, prev.z - snap.z) > 4.5) {
          prev.x = snap.x;
          prev.z = snap.z;
          if (!isMe) {
            prev.rotationY = snap.rotationY;
            prev.walkPhase = snap.walkPhase;
          }
        }

        const rig = this.actorRigs.get(prev.id);
        if (rig && appearanceChanged) {
          applyRigAppearance(rig, displaySuit, displayHatId, displayOutfitId, prev.petId);
        }
        nextActors.push(prev);
      } else {
        const actor: CrewActor = {
          id: snap.id,
          name: snap.name,
          color: suit,
          hatId: snap.hatId,
          outfitId: snap.outfitId,
          petId: snap.petId ?? 'none',
          role: snap.role,
          alive: snap.alive,
          isPlayer: isMe,
          x: snap.x,
          z: snap.z,
          rotationY: snap.rotationY,
          speed: 5.7,
          walkPhase: snap.walkPhase,
          currentRoom: getRoomAt(snap.x, snap.z).id,
          currentRoomName: snap.currentRoomName,
          inVent: snap.inVent,
          currentVentId: snap.currentVentId,
          killCooldown: snap.killCooldown,
          abilityCooldown: snap.abilityCooldown ?? 0,
          shielded: Boolean(snap.shielded),
          shieldedBy: snap.shieldedBy ?? null,
          invisibleTimer: snap.invisibleTimer ?? 0,
          morphCocoonTimer: snap.morphCocoonTimer ?? 0,
          hasKilledRecently: Boolean(snap.hasKilledRecently),
          executionerTargetId: snap.executionerTargetId ?? null,
          disguisedAs: snap.disguisedAs ?? null,
          disguiseTimer: snap.disguiseTimer ?? 0,
          path: [],
          targetWaypointId: null,
          pauseTimer: 0,
          assignedTaskIds: snap.assignedTaskIds,
          completedTaskIds: snap.completedTaskIds,
          sightings: [],
          sawKillById: null,
          sawKillRoom: null,
          fakeTaskTimer: 0,
        };

        const rig = createCrewmateMesh(
          displaySuit,
          this.textures.contactShadow,
          this.isSoftwareGl || this.isMobileDevice
        );
        rig.group.position.set(actor.x, 0, actor.z);
        applyRigAppearance(rig, displaySuit, displayHatId, displayOutfitId, actor.petId);
        const myRole = world.actors.find((x) => x.id === this.localPlayerId)?.role ?? 'crewmate';
        if (isImpostorRole(myRole) && isImpostorRole(actor.role)) {
          (rig.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
          (rig.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.72;
        } else if (actor.isPlayer) {
          (rig.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.65;
        } else {
          (rig.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.18;
        }
        this.scene.add(rig.group);
        this.actorRigs.set(actor.id, rig);
        nextActors.push(actor);
      }
    }

    this.actors = nextActors;

    // Sync bodies
    const nextBodyIds = new Set(world.bodies.map((b) => b.id));
    for (const [bId, mesh] of this.bodyMeshes.entries()) {
      if (!nextBodyIds.has(bId)) {
        this.scene.remove(mesh);
        this.bodyMeshes.delete(bId);
      }
    }
    for (const body of world.bodies) {
      if (!this.bodyMeshes.has(body.id)) {
        const mesh = createDeadBodyMesh(body.color, this.textures.contactShadow);
        mesh.position.set(body.x, 0, body.z);
        mesh.rotation.y = body.rotationY;
        this.scene.add(mesh);
        this.bodyMeshes.set(body.id, mesh);
      }
    }
    this.bodies = world.bodies;

    this.sabotage = world.sabotage;
    this.sabotageCooldown = world.sabotageCooldown;
    this.emergencyCooldown = world.emergencyCooldown;
    this.totalTasksCompleted = world.tasksCompleted;
    this.totalTasksTarget = world.tasksTotal;
    this.winner = world.winner;
    this.winReason = world.winReason;

    if (world.phase === 'gameover') {
      this.phase = 'gameover';
    } else if (world.phase === 'meeting') {
      this.phase = 'meeting';
    } else if (this.phase !== 'task_modal') {
      this.phase = 'playing';
    }

    this.updateTaskBeacons();
    this.updateSabotageBeacons();
    this.emitHud();
  }

  public returnToLobby() {
    this.mode = 'singleplayer';
    this.localPlayerId = 'player';
    this.actorRigs.forEach((rig) => this.scene.remove(rig.group));
    this.actorRigs.clear();
    this.bodyMeshes.forEach((m) => this.scene.remove(m));
    this.bodyMeshes.clear();
    this.killBurstEffects.forEach((fx) => this.scene.remove(fx.mesh));
    this.killBurstEffects = [];
    this.actors = [];
    this.bodies = [];
    this.sabotage = { type: null, timer: 0, fixedByPlayer: false };
    this.phase = 'lobby';
    this.rebuildLobbyPreview(
      this.lobbyPreviewColorId,
      this.lobbyPreviewHatId,
      this.lobbyPreviewOutfitId,
      this.lobbyPreviewPetId
    );
    this.emitHud();
  }

  public getPlayer(): CrewActor | undefined {
    return this.actors.find((a) => a.id === this.localPlayerId) ?? this.actors.find((a) => a.isPlayer);
  }

  public setMoveInput(x: number, y: number) {
    this.joystickMove.x = x;
    this.joystickMove.y = y;
  }

  public resetCamera() {
    const p = this.getPlayer();
    this.camYaw = p ? p.rotationY + Math.PI : Math.PI;
    this.camPitch = 0.46;
    this.camDist = 6.2;
  }

  public completePlayerTask(taskId: string) {
    const p = this.getPlayer();
    if (!p) return;
    if (!p.completedTaskIds.includes(taskId)) {
      p.completedTaskIds.push(taskId);
    }
    soundEngine.playTaskComplete();
    this.phase = 'playing';
    this.updateTaskBeacons();
    if (this.mode === 'multiplayer') {
      this.callbacks.onMpCompleteTask?.(taskId);
    } else {
      this.recomputeTaskProgress();
      this.checkWinConditions();
    }
    this.emitHud();
  }

  public getMatchStats(): { tasksDone: number; killsDone: number } {
    const p = this.getPlayer();
    return {
      tasksDone: p?.completedTaskIds.length ?? 0,
      killsDone: this.playerKillsCount,
    };
  }

  public triggerExternalKillEffect(
    killerId: string,
    victimId: string,
    shieldBlocked = false,
    blockedReason?: 'shield' | 'immortal'
  ) {
    const killer = this.actors.find((a) => a.id === killerId);
    const victim = this.actors.find((a) => a.id === victimId);
    if (!killer || !victim) return;
    if (killer.isPlayer && !shieldBlocked) {
      this.playerKillsCount += 1;
    }
    this.spawnKillEffect(victim.x, victim.z, killer, victim, shieldBlocked, blockedReason);
  }

  private spawnKillEffect(
    x: number,
    z: number,
    killer: CrewActor,
    victim: CrewActor,
    shieldBlocked = false,
    blockedReason?: 'shield' | 'immortal'
  ) {
    const burst = createKillBurstMesh();
    burst.position.set(x, 0, z);
    this.scene.add(burst);
    this.killBurstEffects.push({ mesh: burst, age: 0 });

    const p = this.getPlayer();
    const dist = p ? Math.hypot(x - p.x, z - p.z) : 99;
    if (killer.isPlayer || victim.isPlayer || dist < 12) {
      if (killer.isPlayer || victim.isPlayer) {
        this.killCamTimer = 0.85;
      }
      this.callbacks.onKillCinematic?.({
        id: this.killEventSeq++,
        killerName: killer.disguisedAs?.name ?? killer.name,
        killerColor: killer.disguisedAs
          ? SUIT_COLORS.find((c) => c.id === killer.disguisedAs!.colorId) ?? killer.color
          : killer.color,
        victimName: victim.name,
        victimColor: victim.color,
        playerIsKiller: killer.isPlayer,
        playerIsVictim: victim.isPlayer,
        shieldBlocked,
        blockedReason,
      });
    }
  }

  public playerKillNearest() {
    const p = this.getPlayer();
    if (!p || !p.alive || p.killCooldown > 0 || p.inVent) return;
    const isImp = isImpostorRole(p.role);
    const isSheriff = p.role === 'sheriff';
    if (!isImp && !isSheriff) return;

    const prompts = this.computePrompts(p);
    if (!prompts.nearestVictim) return;

    if (this.mode === 'multiplayer') {
      soundEngine.playKill();
      this.callbacks.onMpKill?.(prompts.nearestVictim.id);
      return;
    }

    if (isSheriff) {
      const target = prompts.nearestVictim;
      if (isImpostorRole(target.role)) {
        this.playerKillsCount += 1;
        this.executeKill(p, target);
      } else {
        // Sheriff misfired on an innocent crewmate: Sheriff is eliminated!
        this.executeKill(target, p);
      }
      p.killCooldown = 22;
      this.emitHud();
      return;
    }

    const victim = prompts.nearestVictim;
    const victimImmortal = this.isGuardianImmortal(victim);
    const wasBlocked = Boolean(victim.shielded) || victimImmortal;
    if (!wasBlocked) {
      this.playerKillsCount += 1;
    }
    this.executeKill(p, victim);
    p.killCooldown = wasBlocked ? 12 : 20;
    this.emitHud();
  }

  private isGuardianImmortal(actor: CrewActor): boolean {
    return (
      actor.role === 'guardian' &&
      actor.assignedTaskIds.length > 0 &&
      actor.completedTaskIds.length >= actor.assignedTaskIds.length
    );
  }

  public setInspectResult(text: string) {
    this.inspectResult = text;
    this.inspectResultTimer = 6.5;
    this.emitHud();
  }

  public playerUseAbility() {
    const p = this.getPlayer();
    if (!p || p.inVent) return;

    // Scientist opens Vitals Monitor anytime
    if (p.role === 'scientist' && p.alive) {
      soundEngine.playClick();
      this.callbacks.onOpenVitals?.();
      return;
    }

    if (p.abilityCooldown > 0) return;

    // Phantom turns invisible [Q]
    if (p.role === 'phantom' && p.alive) {
      if (this.mode === 'multiplayer') {
        soundEngine.playVent();
        this.callbacks.onMpAbility?.('');
        return;
      }
      p.invisibleTimer = 8;
      p.abilityCooldown = 22;
      soundEngine.playVent();
      this.emitHud();
      return;
    }

    // Shapeshifter opens the target picker modal to choose ANY living player
    if (p.role === 'shapeshifter' && p.alive) {
      soundEngine.playClick();
      this.callbacks.onOpenMorphPicker?.();
      return;
    }

    if (!p.alive && p.role !== 'guardian') return;
    if (p.role !== 'medic' && p.role !== 'guardian' && p.role !== 'detective') {
      return;
    }

    const prompts = this.computePrompts(p);
    const target = prompts.nearestSpecialTarget;
    if (!target) return;

    if (this.mode === 'multiplayer') {
      soundEngine.playTaskComplete();
      this.callbacks.onMpAbility?.(target.id);
      return;
    }

    if (p.role === 'medic' || p.role === 'guardian') {
      // Only 1 active shield allowed at a time! Clear any previous shield.
      for (const a of this.actors) {
        a.shielded = false;
        a.shieldedBy = null;
      }
      target.shielded = true;
      target.shieldedBy = p.id;
      p.abilityCooldown = 22;
      soundEngine.playTaskComplete();
    } else if (p.role === 'detective') {
      p.abilityCooldown = 14;
      soundEngine.playClick();
      this.setInspectResult(
        target.hasKilledRecently
          ? `${target.name}: Traces of blood detected! Suspect!`
          : `${target.name}: Clean suit — no recent elimination trace.`
      );
    }
    this.emitHud();
  }

  public playerMorphInto(targetId: string) {
    const p = this.getPlayer();
    if (!p || !p.alive || p.role !== 'shapeshifter' || p.abilityCooldown > 0 || p.inVent) return;
    const target = this.actors.find((a) => a.id === targetId && a.alive && a.id !== p.id);
    if (!target) return;

    if (this.mode === 'multiplayer') {
      soundEngine.playMorphCocoon();
      this.callbacks.onMpAbility?.(target.id);
      return;
    }

    this.applyDisguise(p, target);
    p.abilityCooldown = 26;
    soundEngine.playMorphCocoon();
    this.emitHud();
  }

  private applyDisguise(shifter: CrewActor, target: CrewActor) {
    shifter.morphCocoonTimer = 1.25;
    shifter.disguisedAs = {
      actorId: target.id,
      name: target.name,
      colorId: target.color.id,
      hatId: target.hatId,
      outfitId: target.outfitId,
    };
    shifter.disguiseTimer = 14;
    const rig = this.actorRigs.get(shifter.id);
    if (rig) {
      applyRigAppearance(rig, target.color, target.hatId, target.outfitId, shifter.petId);
    }
  }

  public playerToggleOrCycleVent() {
    const p = this.getPlayer();
    if (!p || !p.alive || (!isImpostorRole(p.role) && p.role !== 'engineer')) return;

    if (!p.inVent) {
      const prompts = this.computePrompts(p);
      if (!prompts.nearestVent) return;
      p.inVent = true;
      p.currentVentId = prompts.nearestVent.id;
      p.x = prompts.nearestVent.x;
      p.z = prompts.nearestVent.z;
      soundEngine.playVent();
    } else {
      p.inVent = false;
      p.currentVentId = null;
      soundEngine.playVent();
    }

    const rig = this.actorRigs.get(p.id);
    if (rig) rig.group.visible = !p.inVent;
    if (this.mode === 'multiplayer') {
      this.callbacks.onMpVent?.(p.inVent, p.currentVentId, p.x, p.z);
    }
    this.emitHud();
  }

  public playerHopToVent(targetVentId: string) {
    const p = this.getPlayer();
    if (!p || !p.inVent) return;
    const dest = VENTS.find((v) => v.id === targetVentId);
    if (!dest) return;
    p.x = dest.x;
    p.z = dest.z;
    p.currentVentId = dest.id;
    const room = getRoomAt(p.x, p.z);
    p.currentRoom = room.id;
    p.currentRoomName = room.name;
    soundEngine.playVent();
    if (this.mode === 'multiplayer') {
      this.callbacks.onMpVent?.(true, dest.id, p.x, p.z);
    }
    this.emitHud();
  }

  public getConnectedVents(): VentNode[] {
    const p = this.getPlayer();
    if (!p || !p.currentVentId) return [];
    const current = VENTS.find((v) => v.id === p.currentVentId);
    if (!current) return [];
    return VENTS.filter((v) => current.links.includes(v.id));
  }

  public playerReportNearestBody() {
    const p = this.getPlayer();
    if (!p || !p.alive || p.inVent) return;
    const prompts = this.computePrompts(p);
    if (prompts.nearestBody) {
      if (this.mode === 'multiplayer') {
        soundEngine.playEmergencyAlarm();
        this.callbacks.onMpReport?.(prompts.nearestBody.id);
        return;
      }
      this.triggerMeeting('body', p, prompts.nearestBody);
    }
  }

  public playerCallEmergencyMeeting() {
    const p = this.getPlayer();
    if (!p || !p.alive || this.emergencyCooldown > 0 || this.sabotage.type) return;
    const prompts = this.computePrompts(p);
    if (prompts.nearEmergencyButton) {
      if (this.mode === 'multiplayer') {
        soundEngine.playEmergencyAlarm();
        this.callbacks.onMpEmergency?.();
        return;
      }
      this.triggerMeeting('emergency', p);
    }
  }

  public playerUseNearest() {
    const p = this.getPlayer();
    if (!p || !p.alive || p.inVent) return;
    const prompts = this.computePrompts(p);

    if (prompts.nearSabotageFix) {
      this.fixSabotage(p);
      return;
    }
    if (prompts.nearWardrobe) {
      soundEngine.playClick();
      this.phase = 'task_modal';
      this.callbacks.onOpenWardrobe();
      this.emitHud();
      return;
    }
    if (prompts.nearestTask && isCrewRole(p.role)) {
      soundEngine.playClick();
      this.phase = 'task_modal';
      this.callbacks.onOpenTask(prompts.nearestTask.id);
      this.emitHud();
      return;
    }
    if (prompts.nearEmergencyButton && this.emergencyCooldown <= 0 && !this.sabotage.type) {
      this.playerCallEmergencyMeeting();
    }
  }

  public triggerSabotage(type: Exclude<SabotageType, null>) {
    if (this.sabotage.type || this.sabotageCooldown > 0) return;
    if (this.mode === 'multiplayer') {
      soundEngine.playSabotagePulse();
      this.callbacks.onMpSabotage?.(type);
      return;
    }
    this.sabotage = {
      type,
      timer: type === 'reactor' ? 35 : 0,
      fixedByPlayer: false,
    };
    this.sabotageCooldown = 28;
    soundEngine.playSabotagePulse();
    this.updateSabotageBeacons();
    this.emitHud();
  }

  private fixSabotage(fixer: CrewActor) {
    if (!this.sabotage.type) return;
    void fixer;
    soundEngine.playTaskComplete();
    if (this.mode === 'multiplayer') {
      this.callbacks.onMpFixSabotage?.();
      return;
    }
    this.sabotage = { type: null, timer: 0, fixedByPlayer: true };
    this.updateSabotageBeacons();
    this.emitHud();
  }

  public finishMeeting(ejectedActorId: string | null) {
    if (ejectedActorId) {
      const target = this.actors.find((a) => a.id === ejectedActorId);
      if (target) {
        if (target.role === 'jester') {
          this.winner = 'jester';
          this.winReason = `${target.name} (Jester) tricked the crew into ejecting them!`;
          this.phase = 'gameover';
          this.callbacks.onGameOver('jester', this.winReason);
          this.emitHud();
          return;
        }
        const execWinner = this.actors.find(
          (a) => a.alive && a.role === 'executioner' && a.executionerTargetId === ejectedActorId
        );
        if (execWinner) {
          this.winner = 'executioner';
          this.winReason = `${execWinner.name} (Executioner) got their target ejected!`;
          this.phase = 'gameover';
          this.callbacks.onGameOver('executioner', this.winReason);
          this.emitHud();
          return;
        }
        target.alive = false;
        const rig = this.actorRigs.get(target.id);
        if (rig) rig.group.visible = false;
      }
    }

    // Clear all reported bodies from the map & reset spawn around Cafeteria table
    this.bodies.forEach((b) => {
      const m = this.bodyMeshes.get(b.id);
      if (m) this.scene.remove(m);
    });
    this.bodies = [];
    this.bodyMeshes.clear();

    const alive = this.actors.filter((a) => a.alive);
    const angleStep = (Math.PI * 2) / Math.max(1, alive.length);
    alive.forEach((a, idx) => {
      const ang = idx * angleStep;
      a.x = Math.sin(ang) * 5.2;
      a.z = Math.cos(ang) * 5.2;
      a.inVent = false;
      a.currentVentId = null;
      a.invisibleTimer = 0;
      a.sawKillById = null;
      a.sightings = [];
      if (a.disguisedAs) {
        a.disguisedAs = null;
        a.disguiseTimer = 0;
      }
      if (isImpostorRole(a.role) || a.role === 'sheriff') {
        a.killCooldown = Math.max(a.killCooldown, 14);
      }
      const rig = this.actorRigs.get(a.id);
      if (rig) {
        rig.group.visible = true;
        rig.group.position.set(a.x, 0, a.z);
        applyRigAppearance(rig, a.color, a.hatId, a.outfitId, a.petId);
      }
      if (!a.isPlayer) assignNextBotGoal(a, this.sabotage);
    });

    this.emergencyCooldown = 15;
    this.phase = 'playing';
    this.checkWinConditions();
    this.emitHud();
  }

  private executeKill(killer: CrewActor, victim: CrewActor) {
    if (!victim.alive) return;

    // Guardian becomes Immortal once all their tasks are complete!
    if (this.isGuardianImmortal(victim)) {
      soundEngine.playTaskComplete();
      this.spawnKillEffect(victim.x, victim.z, killer, victim, true, 'immortal');
      return;
    }

    // Check invisible Medic/Guardian Shield protection
    if (victim.shielded) {
      victim.shielded = false;
      victim.shieldedBy = null;
      soundEngine.playTaskComplete();
      this.spawnKillEffect(victim.x, victim.z, killer, victim, true, 'shield');
      return;
    }

    victim.alive = false;
    killer.hasKilledRecently = true;
    killer.invisibleTimer = 0;
    soundEngine.playKill();
    this.spawnKillEffect(victim.x, victim.z, killer, victim, false);

    // Executioner turns into Jester if target dies before voting out
    for (const a of this.actors) {
      if (a.role === 'executioner' && a.executionerTargetId === victim.id) {
        a.role = 'jester';
        a.executionerTargetId = null;
      }
    }

    // Hide victim rig, spawn dead body mesh
    const rig = this.actorRigs.get(victim.id);
    if (rig) rig.group.visible = false;

    const body: DeadBody = {
      id: `body_${victim.id}_${Date.now()}`,
      victimId: victim.id,
      victimName: victim.name,
      color: victim.color,
      x: victim.x,
      z: victim.z,
      rotationY: victim.rotationY,
      roomName: victim.currentRoomName,
      reported: false,
      dissolveTimer: killer.role === 'viper' ? 10 : undefined,
    };
    this.bodies.push(body);

    const bodyMesh = createDeadBodyMesh(victim.color, this.textures.contactShadow);
    bodyMesh.position.set(body.x, 0, body.z);
    bodyMesh.rotation.y = body.rotationY;
    this.scene.add(bodyMesh);
    this.bodyMeshes.set(body.id, bodyMesh);

    // Move killer briefly to victim spot if player killed
    if (killer.isPlayer) {
      killer.x = victim.x;
      killer.z = victim.z;
    }

    this.checkWinConditions();
  }

  private triggerMeeting(reason: 'emergency' | 'body', caller: CrewActor, body?: DeadBody) {
    if (this.phase !== 'playing') return;
    if (body) body.reported = true;
    this.sabotage = { type: null, timer: 0, fixedByPlayer: false };
    this.updateSabotageBeacons();
    this.phase = 'meeting';
    soundEngine.playEmergencyAlarm();
    this.callbacks.onTriggerMeeting(reason, caller, body);
    this.emitHud();
  }

  private recomputeTaskProgress() {
    const crew = this.actors.filter((a) => isCrewRole(a.role));
    this.totalTasksTarget = crew.reduce((sum, a) => sum + a.assignedTaskIds.length, 0);
    this.totalTasksCompleted = crew.reduce((sum, a) => sum + a.completedTaskIds.length, 0);
  }

  private checkWinConditions() {
    if (this.phase === 'gameover') return;
    const aliveCrew = this.actors.filter((a) => a.alive && isCrewRole(a.role)).length;
    const aliveImps = this.actors.filter((a) => a.alive && isImpostorRole(a.role)).length;

    if (aliveImps === 0) {
      this.winner = 'crewmate';
      this.winReason = 'All Impostors were ejected from Orbit Station Skeld-9.';
      this.phase = 'gameover';
      this.callbacks.onGameOver('crewmate', this.winReason);
      return;
    }

    if (this.totalTasksTarget > 0 && this.totalTasksCompleted >= this.totalTasksTarget) {
      this.winner = 'crewmate';
      this.winReason = 'All station maintenance tasks were successfully completed.';
      this.phase = 'gameover';
      this.callbacks.onGameOver('crewmate', this.winReason);
      return;
    }

    if (aliveImps >= aliveCrew) {
      this.winner = 'impostor';
      this.winReason = 'Impostors outnumber the remaining Crewmates aboard the station.';
      this.phase = 'gameover';
      this.callbacks.onGameOver('impostor', this.winReason);
      return;
    }

    if (this.sabotage.type === 'reactor' && this.sabotage.timer <= 0) {
      this.winner = 'impostor';
      this.winReason = 'Reactor core containment failed before Crewmates stabilized the system.';
      this.phase = 'gameover';
      this.callbacks.onGameOver('impostor', this.winReason);
    }
  }

  private updateTaskBeacons() {
    const p = this.getPlayer();
    this.station.taskBeaconMeshes.forEach((mesh, taskId) => {
      if (!p || !isCrewRole(p.role)) {
        mesh.visible = false;
      } else {
        const assigned = p.assignedTaskIds.includes(taskId);
        const done = p.completedTaskIds.includes(taskId);
        mesh.visible = assigned && !done;
      }
    });
  }

  private updateSabotageBeacons() {
    this.station.sabotageOverlays.lightsBeacon.visible = this.sabotage.type === 'lights';
    this.station.sabotageOverlays.reactorBeacon.visible = this.sabotage.type === 'reactor';
  }

  private computePrompts(p: CrewActor): ProximityPrompt {
    let nearestTask = null;
    if (isCrewRole(p.role) && p.alive) {
      let bestD = 3.2;
      for (const t of TASK_STATIONS) {
        if (p.assignedTaskIds.includes(t.id) && !p.completedTaskIds.includes(t.id)) {
          const d = Math.hypot(t.x - p.x, t.z - p.z);
          if (d < bestD) {
            bestD = d;
            nearestTask = t;
          }
        }
      }
    }

    let nearestBody: DeadBody | null = null;
    if (p.alive) {
      let bestD = 4.2;
      for (const b of this.bodies) {
        if (b.reported) continue;
        const d = Math.hypot(b.x - p.x, b.z - p.z);
        if (d < bestD && hasLineOfSight(p.x, p.z, b.x, b.z)) {
          bestD = d;
          nearestBody = b;
        }
      }
    }

    let nearestVictim: CrewActor | null = null;
    if (p.alive && (isImpostorRole(p.role) || p.role === 'sheriff')) {
      let bestD = p.role === 'sheriff' ? 3.2 : 3.0;
      for (const other of this.actors) {
        if (!other.alive || other.id === p.id || other.inVent) continue;
        if (isImpostorRole(p.role) && isImpostorRole(other.role)) continue;
        const d = Math.hypot(other.x - p.x, other.z - p.z);
        if (d < bestD && hasLineOfSight(p.x, p.z, other.x, other.z)) {
          bestD = d;
          nearestVictim = other;
        }
      }
    }

    let nearestSpecialTarget: CrewActor | null = null;
    if (
      (p.alive || p.role === 'guardian') &&
      (p.role === 'medic' ||
        p.role === 'guardian' ||
        p.role === 'detective' ||
        p.role === 'shapeshifter')
    ) {
      let bestD = p.role === 'shapeshifter' ? 9.5 : 3.8;
      for (const other of this.actors) {
        if (!other.alive || other.id === p.id || other.inVent) continue;
        if ((p.role === 'medic' || p.role === 'guardian') && other.shielded) continue;
        if (p.role === 'shapeshifter' && isImpostorRole(other.role)) continue;
        const d = Math.hypot(other.x - p.x, other.z - p.z);
        if (d < bestD && hasLineOfSight(p.x, p.z, other.x, other.z)) {
          bestD = d;
          nearestSpecialTarget = other;
        }
      }
    }

    let nearestVent: VentNode | null = null;
    if (p.alive && (isImpostorRole(p.role) || p.role === 'engineer')) {
      let bestD = 2.8;
      for (const v of VENTS) {
        const d = Math.hypot(v.x - p.x, v.z - p.z);
        if (d < bestD) {
          bestD = d;
          nearestVent = v;
        }
      }
    }

    const distToTable = Math.hypot(
      p.x - EMERGENCY_BUTTON_POS.x,
      p.z - EMERGENCY_BUTTON_POS.z
    );
    const nearEmergencyButton = p.alive && distToTable < EMERGENCY_BUTTON_POS.radius;

    const distToWardrobe = Math.hypot(
      p.x - WARDROBE_POS.x,
      p.z - WARDROBE_POS.z
    );
    const nearWardrobe = p.alive && distToWardrobe < WARDROBE_POS.radius;

    let nearSabotageFix: SabotageType = null;
    if (p.alive && this.sabotage.type) {
      const targetPanel = SABOTAGE_FIX_PANELS[this.sabotage.type];
      if (Math.hypot(p.x - targetPanel.x, p.z - targetPanel.z) < 3.4) {
        nearSabotageFix = this.sabotage.type;
      }
    }

    return {
      nearestTask,
      nearestBody,
      nearestVictim,
      nearestSpecialTarget,
      nearestVent,
      nearEmergencyButton,
      nearWardrobe,
      nearSabotageFix,
    };
  }

  private updatePlayerMovement(dt: number) {
    const p = this.getPlayer();
    if (!p || p.inVent) return;

    let ix = this.joystickMove.x;
    let iz = this.joystickMove.y;

    if (this.keys['KeyW'] || this.keys['ArrowUp']) iz -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) iz += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;

    const len = Math.hypot(ix, iz);
    if (len > 0.05) {
      const nx = ix / Math.max(1, len);
      const nz = iz / Math.max(1, len);

      // Camera-relative movement on XZ plane
      const forwardX = -Math.sin(this.camYaw);
      const forwardZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const worldX = rightX * nx + forwardX * -nz;
      const worldZ = rightZ * nx + forwardZ * -nz;

      const moveSpeed = p.alive ? p.speed : p.speed * 1.25;
      const nextX = p.x + worldX * moveSpeed * dt;
      const nextZ = p.z + worldZ * moveSpeed * dt;

      if (p.alive) {
        const resolved = resolveWallCollisions(nextX, nextZ, 0.45);
        p.x = resolved.x;
        p.z = resolved.z;
      } else {
        // Ghost mode: fly freely inside station bounds
        p.x = THREE.MathUtils.clamp(nextX, -35, 34);
        p.z = THREE.MathUtils.clamp(nextZ, -22, 25);
      }

      const targetRot = Math.atan2(worldX, worldZ);
      let diff = targetRot - p.rotationY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.rotationY += diff * Math.min(1, dt * 14);
      p.walkPhase += dt * 12;

      if (p.alive) {
        this.footstepAccum += dt;
        if (this.footstepAccum > 0.34) {
          this.footstepAccum = 0;
          soundEngine.playFootstep();
        }
      }

      const room = getRoomAt(p.x, p.z);
      p.currentRoom = room.id;
      p.currentRoomName = room.name;
    } else {
      // Gently decay walk cycle to neutral stance
      p.walkPhase = Math.round(p.walkPhase / Math.PI) * Math.PI;
    }
  }

  private updateActorVisuals(dt: number) {
    const player = this.getPlayer();
    const isLightsOut = this.sabotage.type === 'lights';
    const playerSeesFar =
      !isLightsOut || (player ? isImpostorRole(player.role) : false) || !player?.alive;

    for (const actor of this.actors) {
      const rig = this.actorRigs.get(actor.id);
      if (!rig) continue;

      if (!actor.alive) {
        // Ghosts visible only if player is also dead
        rig.group.visible = player ? !player.alive && actor.isPlayer : false;
        rig.group.position.set(actor.x, 0.45 + Math.sin(this.elapsedTime * 3) * 0.12, actor.z);
        rig.group.rotation.y = actor.rotationY;
        rig.shieldMesh.visible = false;
        continue;
      }

      if (actor.inVent) {
        rig.group.visible = false;
        continue;
      }

      // Phantom invisibility cloak hides player from non-impostors
      const isPhantomCloaked = Boolean(actor.invisibleTimer && actor.invisibleTimer > 0);
      if (isPhantomCloaked && !actor.isPlayer && player && !isImpostorRole(player.role)) {
        rig.group.visible = false;
        continue;
      }

      // Visibility during Lights Out sabotage (crewmates have tight vision radius)
      if (!actor.isPlayer && player && !playerSeesFar) {
        const dist = Math.hypot(actor.x - player.x, actor.z - player.z);
        const los = hasLineOfSight(player.x, player.z, actor.x, actor.z);
        rig.group.visible = dist < 7.2 && los;
      } else {
        rig.group.visible = true;
      }

      // Visual translucent shimmer when own/teammate Phantom is cloaked
      rig.suitMat.transparent = isPhantomCloaked;
      rig.suitMat.opacity = isPhantomCloaked ? 0.34 : 1.0;
      rig.packMat.transparent = isPhantomCloaked;
      rig.packMat.opacity = isPhantomCloaked ? 0.34 : 1.0;

      rig.group.position.x = THREE.MathUtils.damp(rig.group.position.x, actor.x, 22, dt);
      rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, actor.z, 22, dt);
      rig.group.rotation.y = actor.rotationY;

      // Articulated stride animation
      const stride = Math.sin(actor.walkPhase) * 0.55;
      rig.leftLeg.rotation.x = stride;
      rig.rightLeg.rotation.x = -stride;
      rig.bodyGroup.position.y = Math.abs(Math.sin(actor.walkPhase)) * 0.06;

      // Proximity footsteps for nearby visible living players (skip invisible Phantoms)
      if (!actor.isPlayer && actor.alive && !actor.inVent && !isPhantomCloaked && player && this.phase === 'playing') {
        const dist = Math.hypot(actor.x - player.x, actor.z - player.z);
        const stepIdx = Math.floor(actor.walkPhase / Math.PI);
        const lastIdx = this.lastFootstepStep.get(actor.id);
        if (lastIdx !== undefined && stepIdx !== lastIdx && dist < 9.5) {
          const proximityVol = Math.pow(1 - dist / 9.5, 1.35) * 0.92;
          soundEngine.playFootstep(proximityVol, 0.9 + (actor.name.charCodeAt(0) % 5) * 0.045);
        }
        this.lastFootstepStep.set(actor.id, stepIdx);
      }

      // Companion Pet hop/hover
      if (actor.petId && actor.petId !== 'none') {
        const hover =
          actor.petId === 'drone' || actor.petId === 'slime' || actor.petId === 'ufo' || actor.petId === 'dragon'
            ? Math.sin(this.elapsedTime * 4.5 + actor.x) * 0.1
            : Math.abs(Math.sin(actor.walkPhase * 1.15)) * 0.08;
        rig.petSlot.position.y = hover;
      }

      // Shield bubble is ALWAYS invisible per user request
      rig.shieldMesh.visible = false;

      // Shapeshifter Metamorphosis Cocoon animation
      const cocoonT = actor.morphCocoonTimer ?? 0;
      if (cocoonT > 0) {
        rig.cocoonMesh.visible = true;
        const progress = 1 - Math.min(1, cocoonT / 1.25);
        const pulse = 0.88 + Math.sin(progress * Math.PI) * 0.28;
        rig.cocoonMesh.scale.set(pulse, 0.9 + Math.sin(progress * Math.PI) * 0.22, pulse);
        rig.cocoonMesh.rotation.y += dt * 7.5;
      } else {
        rig.cocoonMesh.visible = false;
      }
    }

    // Animate 3D kill slash burst effects
    for (let i = this.killBurstEffects.length - 1; i >= 0; i--) {
      const fx = this.killBurstEffects[i];
      fx.age += dt;
      const progress = fx.age / 0.85;
      const scale = 1 + progress * 1.8;
      fx.mesh.scale.set(scale, 1 + progress * 0.4, scale);
      fx.mesh.rotation.y += dt * 5;
      fx.mesh.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
          child.material.opacity = Math.max(0, 1 - progress);
        }
      });
      if (progress >= 1) {
        this.scene.remove(fx.mesh);
        this.killBurstEffects.splice(i, 1);
      }
    }
  }

  private updateLightingAndProps(dt: number) {
    // Rotate reactor containment rings
    this.station.reactorRings.forEach((ring, i) => {
      ring.rotation.z += dt * (0.8 + i * 0.4);
      ring.rotation.y += dt * (0.5 - i * 0.25);
    });
    if (this.station.medScanRing) {
      this.station.medScanRing.position.y = 0.25 + Math.sin(this.elapsedTime * 3) * 0.12;
    }
    this.station.starField.rotation.y += dt * 0.006;

    const p = this.getPlayer();
    const isLightsOut = this.sabotage.type === 'lights';
    const isReactor = this.sabotage.type === 'reactor';
    const playerDimmed = isLightsOut && p && isCrewRole(p.role) && p.alive;
    const lightsDimFactor = playerDimmed ? 0.14 : 1.0;

    // Smooth room light & fog response
    const targetFog = playerDimmed ? 0.095 : 0.015;
    this.fog.density = THREE.MathUtils.damp(this.fog.density, targetFog, 5, dt);

    const targetKey = playerDimmed ? 0.22 : this.roomLightsEnabled ? 1.35 : 1.55;
    this.keyLight.intensity = THREE.MathUtils.damp(this.keyLight.intensity, targetKey, 5, dt);

    const targetHemi = playerDimmed ? 0.22 : this.roomLightsEnabled ? 0.72 : 1.05;
    this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, targetHemi, 5, dt);

    const pulseRed = isReactor ? 0.5 + 0.5 * Math.sin(this.elapsedTime * 7) : 0;
    if (isReactor) {
      this.rimLight.color.setRGB(1.0, 0.3 + 0.55 * (1 - pulseRed), 0.3 + 0.55 * (1 - pulseRed));
    } else {
      this.rimLight.color.setHex(0x38bdf8);
    }

    if (this.roomLightsEnabled) {
      for (const light of this.station.roomLights) {
        light.intensity = THREE.MathUtils.damp(
          light.intensity,
          14 * lightsDimFactor,
          6,
          dt
        );
        if (isReactor) {
          light.color.setRGB(1.0, 0.25 + 0.6 * (1 - pulseRed), 0.25 + 0.6 * (1 - pulseRed));
        } else {
          light.color.setHex(0xdbeafe);
        }
      }
    }
  }

  private updateCamera(dt: number) {
    if (this.phase === 'lobby') {
      // Position camera cleanly INSIDE brightly lit Cafeteria (no outside walls/roof boxes blocking Main Menu)
      const t = this.elapsedTime * 0.25;
      const rx = 1.6 + Math.sin(t) * 2.1;
      const rz = 7.3 + Math.cos(t) * 0.65;
      this.camera.position.set(rx, 2.05, rz);
      this.camera.lookAt(0.5, 1.05, 2.6);
      if (this.lobbyPreviewRig) {
        this.lobbyPreviewRig.group.rotation.y = Math.sin(t * 0.8) * 0.42;
      }
      return;
    }

    const p = this.getPlayer();
    if (!p) return;

    _camTarget.set(p.x, 1.35, p.z);

    if (this.killCamTimer > 0) {
      this.killCamTimer = Math.max(0, this.killCamTimer - dt);
    }
    const camKickOffset = this.killCamTimer > 0 ? Math.sin(this.killCamTimer * 40) * 0.14 : 0;
    const effectiveDist = this.killCamTimer > 0 ? Math.max(3.4, this.camDist - 1.9) : this.camDist;

    const horizDist = Math.cos(this.camPitch) * effectiveDist;
    const vertDist = Math.sin(this.camPitch) * effectiveDist;

    let rawX = p.x + Math.sin(this.camYaw) * horizDist + camKickOffset;
    let rawZ = p.z + Math.cos(this.camYaw) * horizDist - camKickOffset;

    // Prevent camera from clipping behind walls
    const clamped = clampCameraToWalls(p.x, p.z, rawX, rawZ, 0.6);
    rawX = clamped.x;
    rawZ = clamped.z;

    _desiredCamPos.set(rawX, Math.max(1.5, 1.35 + vertDist), rawZ);

    this.currentCamPos.x = THREE.MathUtils.damp(this.currentCamPos.x, _desiredCamPos.x, 14, dt);
    this.currentCamPos.y = THREE.MathUtils.damp(this.currentCamPos.y, _desiredCamPos.y, 14, dt);
    this.currentCamPos.z = THREE.MathUtils.damp(this.currentCamPos.z, _desiredCamPos.z, 14, dt);

    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(_camTarget);
  }

  private tick = () => {
    if (this.disposed) return;

    const dt = Math.min(0.05, this.clock.getDelta());
    if (!this.paused && !document.hidden) {
      this.elapsedTime += dt;

      if (this.phase === 'playing' || (this.mode === 'multiplayer' && this.phase === 'task_modal')) {
        // handled below
      }
    }

    if (!this.paused && !document.hidden && (this.phase === 'playing' || (this.mode === 'multiplayer' && this.phase === 'task_modal'))) {
      const p = this.getPlayer();
      if (this.inspectResultTimer > 0) {
        this.inspectResultTimer = Math.max(0, this.inspectResultTimer - dt);
        if (this.inspectResultTimer <= 0) this.inspectResult = null;
      }
      if (this.mode === 'singleplayer') {
        if (p && p.killCooldown > 0) {
          p.killCooldown = Math.max(0, p.killCooldown - dt);
        }
        if (p && p.abilityCooldown > 0) {
          p.abilityCooldown = Math.max(0, p.abilityCooldown - dt);
        }
        for (const a of this.actors) {
          if (a.invisibleTimer && a.invisibleTimer > 0) {
            a.invisibleTimer = Math.max(0, a.invisibleTimer - dt);
          }
          if (a.morphCocoonTimer && a.morphCocoonTimer > 0) {
            a.morphCocoonTimer = Math.max(0, a.morphCocoonTimer - dt);
          }
          if (a.disguisedAs && typeof a.disguiseTimer === 'number') {
            a.disguiseTimer = Math.max(0, a.disguiseTimer - dt);
            if (a.disguiseTimer <= 0) {
              a.disguisedAs = null;
              const rig = this.actorRigs.get(a.id);
              if (rig) {
                applyRigAppearance(rig, a.color, a.hatId, a.outfitId, a.petId);
              }
            }
          }
        }
        // Dissolve Viper acid bodies visually & remove at 0
        for (let i = this.bodies.length - 1; i >= 0; i--) {
          const b = this.bodies[i];
          if (typeof b.dissolveTimer === 'number' && b.dissolveTimer > 0) {
            b.dissolveTimer = Math.max(0, b.dissolveTimer - dt);
            const bm = this.bodyMeshes.get(b.id);
            if (bm) {
              const s = Math.max(0.1, b.dissolveTimer / 10);
              bm.scale.set(1, s, 1);
            }
            if (b.dissolveTimer <= 0) {
              if (bm) this.scene.remove(bm);
              this.bodyMeshes.delete(b.id);
              this.bodies.splice(i, 1);
            }
          }
        }
        if (this.emergencyCooldown > 0) {
          this.emergencyCooldown = Math.max(0, this.emergencyCooldown - dt);
        }
        if (this.sabotageCooldown > 0 && !this.sabotage.type) {
          this.sabotageCooldown = Math.max(0, this.sabotageCooldown - dt);
        }

        if (this.sabotage.type === 'reactor') {
          this.sabotage.timer = Math.max(0, this.sabotage.timer - dt);
          this.sabotagePulseAccum += dt;
          if (this.sabotagePulseAccum > 1.3) {
            this.sabotagePulseAccum = 0;
            soundEngine.playSabotagePulse();
          }
          if (this.sabotage.timer <= 0) {
            this.checkWinConditions();
          }
        }
      } else if (this.sabotage.type === 'reactor') {
        this.sabotagePulseAccum += dt;
        if (this.sabotagePulseAccum > 1.3) {
          this.sabotagePulseAccum = 0;
          soundEngine.playSabotagePulse();
        }
      }

      if (this.phase === 'playing') {
        this.updatePlayerMovement(dt);
        if (this.mode === 'multiplayer' && p) {
          this.mpMoveAccum += dt;
          if (this.mpMoveAccum >= 0.05) {
            this.mpMoveAccum = 0;
            this.callbacks.onMpMove?.(p.x, p.z, p.rotationY, p.walkPhase);
          }
        }
      }

      if (this.mode === 'singleplayer') {
        updateAiBots(
          dt,
          this.elapsedTime,
          this.actors,
          this.bodies,
          this.sabotage,
          this.sabotageCooldown,
          {
            onKill: (killer, victim) => this.executeKill(killer, victim),
            onReportBody: (reporter, body) => this.triggerMeeting('body', reporter, body),
            onTriggerSabotage: (type) => this.triggerSabotage(type),
            onFixSabotage: (fixer) => this.fixSabotage(fixer),
            onBotTaskDone: () => {
              this.recomputeTaskProgress();
              this.checkWinConditions();
            },
            onBotShield: (caster, target) => {
              for (const a of this.actors) {
                a.shielded = false;
                a.shieldedBy = null;
              }
              target.shielded = true;
              target.shieldedBy = caster.id;
            },
            onBotDisguise: (shifter, target) => {
              this.applyDisguise(shifter, target);
              const pLocal = this.getPlayer();
              if (pLocal && Math.hypot(shifter.x - pLocal.x, shifter.z - pLocal.z) < 12) {
                soundEngine.playMorphCocoon();
              }
            },
          }
        );
      }

      this.updateActorVisuals(dt);

      this.hudEmitAccum += dt;
      const hudInterval = this.isMobileDevice ? 0.14 : 0.08;
      if (this.hudEmitAccum >= hudInterval) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }

    if (!this.paused && !document.hidden) {
      this.updateLightingAndProps(dt);
      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public emitHud() {
    const p = this.getPlayer();
    const prompts: ProximityPrompt = p
      ? this.computePrompts(p)
      : {
          nearestTask: null,
          nearestBody: null,
          nearestVictim: null,
          nearestSpecialTarget: null,
          nearestVent: null,
          nearEmergencyButton: false,
          nearWardrobe: false,
          nearSabotageFix: null,
        };

    const playerTasks = p
      ? p.assignedTaskIds.map((id) => {
          const st = TASK_STATIONS.find((t) => t.id === id);
          return {
            id,
            title: st?.title ?? id,
            roomName: st?.roomName ?? '',
            done: p.completedTaskIds.includes(id),
          };
        })
      : [];

    const execTargetName =
      p?.role === 'executioner' && p.executionerTargetId
        ? this.actors.find((a) => a.id === p.executionerTargetId)?.name ?? null
        : null;
    const snitchDone =
      p?.role === 'snitch' &&
      p.assignedTaskIds.length > 0 &&
      p.completedTaskIds.length >= p.assignedTaskIds.length;
    const snitchRevealedImpostors = snitchDone
      ? this.actors.filter((a) => a.alive && isImpostorRole(a.role)).map((a) => a.name)
      : [];

    this.callbacks.onHudUpdate({
      phase: this.phase,
      playerRole: p?.role ?? 'crewmate',
      playerAlive: p?.alive ?? true,
      playerInVent: p?.inVent ?? false,
      playerShielded: Boolean(p?.shielded),
      guardianImmortal: p ? this.isGuardianImmortal(p) : false,
      playerInvisibleTimer: p?.invisibleTimer ?? 0,
      playerMorphCocoonTimer: p?.morphCocoonTimer ?? 0,
      playerDisguisedName: p?.disguisedAs?.name ?? null,
      playerDisguiseTimer: p?.disguiseTimer ?? 0,
      executionerTargetName: execTargetName,
      snitchRevealedImpostors,
      inspectResult: this.inspectResult,
      playerRoomName: p?.currentRoomName ?? 'Cafeteria',
      playerPos: {
        x: p?.x ?? 0,
        z: p?.z ?? 0,
        rotY: p?.rotationY ?? 0,
      },
      killCooldown: p?.killCooldown ?? 0,
      abilityCooldown: p?.abilityCooldown ?? 0,
      emergencyCooldown: this.emergencyCooldown,
      tasksCompleted: this.totalTasksCompleted,
      tasksTotal: this.totalTasksTarget,
      playerTasks,
      sabotage: { ...this.sabotage },
      sabotageCooldown: this.sabotageCooldown,
      prompts,
      actorsSummary: this.actors.map((a) => ({
        id: a.id,
        name: a.name,
        color: a.color,
        hatId: a.hatId,
        outfitId: a.outfitId,
        petId: a.petId,
        alive: a.alive,
        role: a.role,
        isPlayer: a.isPlayer,
      })),
      bodiesCount: this.bodies.filter((b) => !b.reported).length,
      winner: this.winner,
      winReason: this.winReason,
    });
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    const high = !this.isSoftwareGl && this.currentQuality === 'high';
    this.renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : high
          ? Math.min(window.devicePixelRatio, 1.75)
          : this.isMobileDevice
            ? 0.88
            : Math.min(window.devicePixelRatio, 1.2)
    );
  }

  private handleKeyDown(e: KeyboardEvent) {
    // Ignore shortcuts while typing in chat input
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    this.keys[e.code] = true;
    if (this.phase !== 'playing') return;

    if (e.code === 'KeyE') {
      this.playerUseNearest();
    } else if (e.code === 'KeyR') {
      this.playerReportNearestBody();
    } else if (e.code === 'KeyF') {
      this.playerKillNearest();
    } else if (e.code === 'KeyQ') {
      this.playerUseAbility();
    } else if (e.code === 'KeyV') {
      this.playerToggleOrCycleVent();
    } else if (e.code === 'KeyM') {
      this.playerCallEmergencyMeeting();
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys[e.code] = false;
  }

  private handlePointerDown(e: PointerEvent) {
    if (this.phase !== 'playing') return;
    this.isDragging = true;
    this.lastPointer = { x: e.clientX, y: e.clientY };
  }

  private handlePointerMove(e: PointerEvent) {
    if (!this.isDragging || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };

    this.camYaw -= dx * 0.0065 * this.cameraSensitivity;
    this.camPitch = THREE.MathUtils.clamp(
      this.camPitch + dy * 0.005 * this.cameraSensitivity,
      0.22,
      1.15
    );
  }

  private handlePointerUp() {
    this.isDragging = false;
  }

  private handleWheel(e: WheelEvent) {
    if (this.phase !== 'playing') return;
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.004, 3.6, 11.5);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    dom.removeEventListener('wheel', this.onWheelBound);

    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
