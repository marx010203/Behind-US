export type Role =
  | 'crewmate'
  | 'impostor'
  | 'sheriff'
  | 'engineer'
  | 'medic'
  | 'scientist'
  | 'detective'
  | 'snitch'
  | 'guardian'
  | 'jester'
  | 'executioner'
  | 'shapeshifter'
  | 'viper'
  | 'phantom';

export type WinnerFaction = 'crewmate' | 'impostor' | 'jester' | 'executioner';

export function isImpostorRole(role: Role): boolean {
  return role === 'impostor' || role === 'shapeshifter' || role === 'viper' || role === 'phantom';
}

export function isNeutralRole(role: Role): boolean {
  return role === 'jester' || role === 'executioner';
}

export function isCrewRole(role: Role): boolean {
  return !isImpostorRole(role) && !isNeutralRole(role);
}

export interface RoleMeta {
  id: Role;
  name: string;
  faction: 'crewmate' | 'impostor' | 'neutral';
  accent: string;
  summary: string;
}

export const ROLE_META: Record<Role, RoleMeta> = {
  crewmate: {
    id: 'crewmate',
    name: 'Crewmate',
    faction: 'crewmate',
    accent: '#22d3ee',
    summary: 'Complete all station tasks and vote out the Impostors.',
  },
  sheriff: {
    id: 'sheriff',
    name: 'Sheriff',
    faction: 'crewmate',
    accent: '#facc15',
    summary: 'Shoot Impostors or Neutrals with [F], but shooting innocent Crew eliminates you!',
  },
  engineer: {
    id: 'engineer',
    name: 'Engineer',
    faction: 'crewmate',
    accent: '#38bdf8',
    summary: 'Complete tasks and use station Vents [V] to patrol corridors fast.',
  },
  medic: {
    id: 'medic',
    name: 'Medic',
    faction: 'crewmate',
    accent: '#10b981',
    summary: 'Protect a crewmate with a Shield [Q] to block an assassination.',
  },
  scientist: {
    id: 'scientist',
    name: 'Scientist',
    faction: 'crewmate',
    accent: '#2dd4bf',
    summary: 'Open the Vitals Monitor [Q] anytime to check who is Alive or Eliminated.',
  },
  detective: {
    id: 'detective',
    name: 'Detective',
    faction: 'crewmate',
    accent: '#60a5fa',
    summary: 'Inspect a nearby player [Q] to check for recent elimination traces.',
  },
  snitch: {
    id: 'snitch',
    name: 'Snitch',
    faction: 'crewmate',
    accent: '#fbbf24',
    summary: 'Finish all your tasks to reveal every living Impostor!',
  },
  guardian: {
    id: 'guardian',
    name: 'Guardian',
    faction: 'crewmate',
    accent: '#67e8f9',
    summary: 'Cast a Guardian Barrier [Q] on a nearby ally to block the next kill.',
  },
  jester: {
    id: 'jester',
    name: 'Jester',
    faction: 'neutral',
    accent: '#ec4899',
    summary: 'Act suspicious and get yourself voted out during a meeting to win solo!',
  },
  executioner: {
    id: 'executioner',
    name: 'Executioner',
    faction: 'neutral',
    accent: '#a78bfa',
    summary: 'Get your assigned Target voted out in a meeting to win solo!',
  },
  impostor: {
    id: 'impostor',
    name: 'Impostor',
    faction: 'impostor',
    accent: '#f43f5e',
    summary: 'Eliminate crewmates quietly, use vents, and trigger sabotages.',
  },
  shapeshifter: {
    id: 'shapeshifter',
    name: 'Shapeshifter',
    faction: 'impostor',
    accent: '#e11d48',
    summary: 'Disguise [Q] as a nearby crewmate to frame them after a kill!',
  },
  viper: {
    id: 'viper',
    name: 'Viper',
    faction: 'impostor',
    accent: '#84cc16',
    summary: 'Your kills leave dissolving acid bodies that vanish in 10 seconds!',
  },
  phantom: {
    id: 'phantom',
    name: 'Phantom',
    faction: 'impostor',
    accent: '#c084fc',
    summary: 'Turn invisible [Q] for 8 seconds to ambush or escape unseen!',
  },
};

export interface EnabledRolesConfig {
  sheriff: boolean;
  engineer: boolean;
  medic: boolean;
  scientist: boolean;
  detective: boolean;
  snitch: boolean;
  guardian: boolean;
  jester: boolean;
  executioner: boolean;
  shapeshifter: boolean;
  viper: boolean;
  phantom: boolean;
}

export const DEFAULT_ENABLED_ROLES: EnabledRolesConfig = {
  sheriff: true,
  engineer: true,
  medic: true,
  scientist: true,
  detective: true,
  snitch: true,
  guardian: true,
  jester: true,
  executioner: true,
  shapeshifter: true,
  viper: true,
  phantom: true,
};

export type GamePhase =
  | 'lobby'
  | 'playing'
  | 'task_modal'
  | 'meeting'
  | 'ejecting'
  | 'gameover';

export type RoomId =
  | 'cafeteria'
  | 'bridge'
  | 'medbay'
  | 'reactor'
  | 'security'
  | 'storage'
  | 'electrical'
  | 'shields'
  | 'o2'
  | 'weapons'
  | 'corridor';

export type TaskKind =
  | 'wires'
  | 'medscan'
  | 'keypad'
  | 'download'
  | 'steering'
  | 'fuel';

export interface SuitColor {
  id: string;
  name: string;
  hex: string;
  num: number;
  visorTint: number;
}

export const SUIT_COLORS: SuitColor[] = [
  { id: 'crimson', name: 'Crimson', hex: '#ef4444', num: 0xef4444, visorTint: 0x93c5fd },
  { id: 'cyan', name: 'Cyan', hex: '#06b6d4', num: 0x06b6d4, visorTint: 0xe0f2fe },
  { id: 'emerald', name: 'Emerald', hex: '#10b981', num: 0x10b981, visorTint: 0xa7f3d0 },
  { id: 'amber', name: 'Amber', hex: '#f59e0b', num: 0xf59e0b, visorTint: 0xfef3c7 },
  { id: 'cobalt', name: 'Cobalt', hex: '#3b82f6', num: 0x3b82f6, visorTint: 0xbae6fd },
  { id: 'violet', name: 'Violet', hex: '#8b5cf6', num: 0x8b5cf6, visorTint: 0xddd6fe },
  { id: 'rose', name: 'Rose', hex: '#f43f5e', num: 0xf43f5e, visorTint: 0xfecdd3 },
  { id: 'lime', name: 'Lime', hex: '#84cc16', num: 0x84cc16, visorTint: 0xecfccb },
  { id: 'silver', name: 'Silver', hex: '#cbd5e1', num: 0xcbd5e1, visorTint: 0x94a3b8 },
  { id: 'orange', name: 'Tangerine', hex: '#f97316', num: 0xf97316, visorTint: 0xffedd5 },
];

export interface TaskStation {
  id: string;
  title: string;
  kind: TaskKind;
  roomId: RoomId;
  roomName: string;
  x: number;
  z: number;
  facingY: number;
}

export interface VentNode {
  id: string;
  roomId: RoomId;
  roomName: string;
  x: number;
  z: number;
  links: string[];
}

export interface WallBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height?: number;
}

export interface RoomZone {
  id: RoomId;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  accentColor: number;
  isHallway?: boolean;
}

export interface Waypoint {
  id: string;
  x: number;
  z: number;
  roomId: RoomId;
  neighbors: string[];
}

export interface SightingMemory {
  actorId: string;
  actorName: string;
  roomName: string;
  timestamp: number;
  suspicious?: boolean;
}

export type HatId =
  | 'none'
  | 'cap'
  | 'crown'
  | 'beanie'
  | 'tophat'
  | 'halo'
  | 'horns'
  | 'antenna';

export type OutfitId =
  | 'standard'
  | 'hoodie'
  | 'labcoat'
  | 'tuxedo'
  | 'captain'
  | 'armor'
  | 'cyberjacket'
  | 'pirate'
  | 'ninja'
  | 'astronaut_pro';

export type PetId =
  | 'none'
  | 'minicrew'
  | 'drone'
  | 'dog'
  | 'cat'
  | 'crab'
  | 'slime'
  | 'ufo'
  | 'penguin'
  | 'dragon';

export interface CosmeticOption<T extends string> {
  id: T;
  name: string;
  accent: string;
  price?: number;
}

export interface PetOption extends CosmeticOption<PetId> {
  price: number;
}

export const HATS: CosmeticOption<HatId>[] = [
  { id: 'none', name: 'No Hat', accent: '#64748b' },
  { id: 'cap', name: 'Officer Cap', accent: '#3b82f6' },
  { id: 'crown', name: 'Royal Crown', accent: '#facc15' },
  { id: 'beanie', name: 'Space Beanie', accent: '#f97316' },
  { id: 'tophat', name: 'Top Hat', accent: '#ef4444' },
  { id: 'halo', name: 'Orbital Halo', accent: '#22d3ee' },
  { id: 'horns', name: 'Imp Horns', accent: '#be123c' },
  { id: 'antenna', name: 'Radar Dish', accent: '#10b981' },
];

export const OUTFITS: (CosmeticOption<OutfitId> & { price: number })[] = [
  { id: 'standard', name: 'EVA Standard', accent: '#64748b', price: 0 },
  { id: 'hoodie', name: 'Crew Vest', accent: '#f97316', price: 80 },
  { id: 'labcoat', name: 'MedBay Coat', accent: '#f8fafc', price: 120 },
  { id: 'tuxedo', name: 'Formal Tuxedo', accent: '#e2e8f0', price: 160 },
  { id: 'captain', name: 'Fleet Admiral', accent: '#eab308', price: 220 },
  { id: 'armor', name: 'Tactical Armor', accent: '#38bdf8', price: 280 },
  { id: 'cyberjacket', name: 'Neon Jacket', accent: '#06b6d4', price: 320 },
  { id: 'pirate', name: 'Corsair Coat', accent: '#b45309', price: 360 },
  { id: 'ninja', name: 'Shadow Shinobi', accent: '#6366f1', price: 420 },
  { id: 'astronaut_pro', name: 'Exo Vanguard', accent: '#facc15', price: 500 },
];

export const PETS: PetOption[] = [
  { id: 'none', name: 'No Pet', accent: '#64748b', price: 0 },
  { id: 'minicrew', name: 'Mini Crew', accent: '#22d3ee', price: 100 },
  { id: 'drone', name: 'Holo Drone', accent: '#38bdf8', price: 150 },
  { id: 'dog', name: 'Astro Pup', accent: '#f59e0b', price: 200 },
  { id: 'cat', name: 'Cyber Kitty', accent: '#f472b6', price: 240 },
  { id: 'crab', name: 'Orbit Crab', accent: '#ef4444', price: 280 },
  { id: 'slime', name: 'Star Slime', accent: '#10b981', price: 320 },
  { id: 'ufo', name: 'Mini UFO', accent: '#a855f7', price: 380 },
  { id: 'penguin', name: 'Zero Penguin', accent: '#93c5fd', price: 420 },
  { id: 'dragon', name: 'Void Drake', accent: '#fb7185', price: 550 },
];

export interface CrewActor {
  id: string;
  name: string;
  color: SuitColor;
  hatId: HatId;
  outfitId: OutfitId;
  petId: PetId;
  role: Role;
  alive: boolean;
  isPlayer: boolean;
  x: number;
  z: number;
  rotationY: number;
  speed: number;
  walkPhase: number;
  currentRoom: RoomId;
  currentRoomName: string;
  inVent: boolean;
  currentVentId: string | null;
  killCooldown: number;
  abilityCooldown: number;
  shielded?: boolean;
  shieldedBy?: string | null;
  invisibleTimer?: number;
  morphCocoonTimer?: number;
  hasKilledRecently?: boolean;
  executionerTargetId?: string | null;
  disguisedAs?: {
    actorId: string;
    name: string;
    colorId: string;
    hatId: HatId;
    outfitId: OutfitId;
  } | null;
  disguiseTimer?: number;
  // AI state
  path: string[];
  targetWaypointId: string | null;
  pauseTimer: number;
  assignedTaskIds: string[];
  completedTaskIds: string[];
  sightings: SightingMemory[];
  sawKillById: string | null;
  sawKillRoom: string | null;
  fakeTaskTimer: number;
}

export interface DeadBody {
  id: string;
  victimId: string;
  victimName: string;
  color: SuitColor;
  x: number;
  z: number;
  rotationY: number;
  roomName: string;
  reported: boolean;
  dissolveTimer?: number;
}

export type SabotageType = 'lights' | 'reactor' | null;

export interface SabotageState {
  type: SabotageType;
  timer: number; // countdown for reactor meltdown
  fixedByPlayer: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  isSystem?: boolean;
}

export interface MeetingState {
  reason: 'emergency' | 'body';
  callerId: string;
  callerName: string;
  victimName?: string;
  victimColor?: SuitColor;
  phase: 'discussing' | 'voting' | 'results';
  timer: number;
  votes: Record<string, string | 'skip'>; // voterId -> targetId | 'skip'
  chat: ChatMessage[];
  ejectedId: string | null;
  wasTie: boolean;
}

export interface ProximityPrompt {
  nearestTask: TaskStation | null;
  nearestBody: DeadBody | null;
  nearestVictim: CrewActor | null;
  nearestSpecialTarget: CrewActor | null;
  nearestVent: VentNode | null;
  nearEmergencyButton: boolean;
  nearWardrobe: boolean;
  nearSabotageFix: SabotageType;
}

export interface LobbyConfig {
  playerName: string;
  playerColorId: string;
  playerHatId: HatId;
  playerOutfitId: OutfitId;
  playerPetId: PetId;
  preferredRole: 'random' | Role;
  totalPlayers: number; // 6 to 9
  impostorCount: number; // 1 or 2
  enabledRoles: EnabledRolesConfig;
}

export interface KillCinematicEvent {
  id: number;
  killerName: string;
  killerColor: SuitColor;
  victimName: string;
  victimColor: SuitColor;
  playerIsKiller: boolean;
  playerIsVictim: boolean;
  shieldBlocked?: boolean;
  blockedReason?: 'shield' | 'immortal';
}

export interface HudSnapshot {
  phase: GamePhase;
  playerRole: Role;
  playerAlive: boolean;
  playerInVent: boolean;
  playerShielded: boolean;
  guardianImmortal: boolean;
  playerInvisibleTimer: number;
  playerMorphCocoonTimer: number;
  playerDisguisedName: string | null;
  playerDisguiseTimer: number;
  executionerTargetName: string | null;
  snitchRevealedImpostors: string[];
  inspectResult: string | null;
  playerRoomName: string;
  playerPos: { x: number; z: number; rotY: number };
  killCooldown: number;
  abilityCooldown: number;
  emergencyCooldown: number;
  tasksCompleted: number;
  tasksTotal: number;
  playerTasks: { id: string; title: string; roomName: string; done: boolean }[];
  sabotage: SabotageState;
  sabotageCooldown: number;
  prompts: ProximityPrompt;
  actorsSummary: {
    id: string;
    name: string;
    color: SuitColor;
    hatId: HatId;
    outfitId: OutfitId;
    petId: PetId;
    alive: boolean;
    role: Role;
    isPlayer: boolean;
  }[];
  bodiesCount: number;
  winner: WinnerFaction | null;
  winReason: string;
}

export interface GameOptions {
  muted: boolean;
  volume: number; // 0.0 to 1.0
  cameraSensitivity: number; // 0.5 to 2.0
  cameraFov: number; // 50 to 75
  graphicsQuality: 'high' | 'balanced';
}

export interface MpLobbyPlayer {
  id: string;
  name: string;
  colorId: string;
  hatId: HatId;
  outfitId: OutfitId;
  petId: PetId;
  isHost: boolean;
}

export interface MpRoomState {
  code: string;
  hostId: string;
  phase: 'lobby' | 'playing' | 'meeting' | 'gameover';
  isPublic: boolean;
  impostorCount: number;
  enabledRoles: EnabledRolesConfig;
  players: MpLobbyPlayer[];
}

export interface MpPublicRoomInfo {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: 'lobby' | 'playing' | 'meeting' | 'gameover';
  impostorCount: number;
  isPublic: boolean;
  createdAt: number;
}

export interface MpActorSnapshot {
  id: string;
  name: string;
  colorId: string;
  hatId: HatId;
  outfitId: OutfitId;
  petId: PetId;
  role: Role;
  alive: boolean;
  x: number;
  z: number;
  rotationY: number;
  walkPhase: number;
  currentRoomName: string;
  inVent: boolean;
  currentVentId: string | null;
  killCooldown: number;
  abilityCooldown: number;
  shielded?: boolean;
  shieldedBy?: string | null;
  invisibleTimer?: number;
  morphCocoonTimer?: number;
  hasKilledRecently?: boolean;
  executionerTargetId?: string | null;
  disguisedAs?: {
    actorId: string;
    name: string;
    colorId: string;
    hatId: HatId;
    outfitId: OutfitId;
  } | null;
  disguiseTimer?: number;
  assignedTaskIds: string[];
  completedTaskIds: string[];
}

export interface MpWorldSnapshot {
  code: string;
  phase: 'playing' | 'meeting' | 'gameover';
  actors: MpActorSnapshot[];
  bodies: DeadBody[];
  sabotage: SabotageState;
  sabotageCooldown: number;
  emergencyCooldown: number;
  tasksCompleted: number;
  tasksTotal: number;
  meeting: MeetingState | null;
  winner: WinnerFaction | null;
  winReason: string;
}

export interface PlayerProfile {
  exp: number;
  credits: number;
  ownedOutfits: OutfitId[];
  ownedPets: PetId[];
  wins: number;
  matches: number;
  tasksCompleted: number;
  kills: number;
}

declare global {
  interface Window {
    orbitApp?: {
      quit: () => Promise<void>;
    };
  }
}
