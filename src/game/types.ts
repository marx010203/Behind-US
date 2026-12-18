export type Role = 'crewmate' | 'impostor';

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
  | 'tuxedo'
  | 'labcoat'
  | 'armor'
  | 'captain'
  | 'hoodie';

export interface CosmeticOption<T extends string> {
  id: T;
  name: string;
  accent: string;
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

export const OUTFITS: CosmeticOption<OutfitId>[] = [
  { id: 'standard', name: 'EVA Standard', accent: '#64748b' },
  { id: 'tuxedo', name: 'Formal Tuxedo', accent: '#e2e8f0' },
  { id: 'labcoat', name: 'MedBay Coat', accent: '#f8fafc' },
  { id: 'armor', name: 'Tactical Armor', accent: '#38bdf8' },
  { id: 'captain', name: 'Fleet Admiral', accent: '#eab308' },
  { id: 'hoodie', name: 'Crew Vest', accent: '#f97316' },
];

export interface CrewActor {
  id: string;
  name: string;
  color: SuitColor;
  hatId: HatId;
  outfitId: OutfitId;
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
  preferredRole: 'random' | 'crewmate' | 'impostor';
  totalPlayers: number; // 6 to 9
  impostorCount: number; // 1 or 2
}

export interface HudSnapshot {
  phase: GamePhase;
  playerRole: Role;
  playerAlive: boolean;
  playerInVent: boolean;
  playerRoomName: string;
  playerPos: { x: number; z: number; rotY: number };
  killCooldown: number;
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
    alive: boolean;
    role: Role;
    isPlayer: boolean;
  }[];
  bodiesCount: number;
  winner: Role | null;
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
  isHost: boolean;
}

export interface MpRoomState {
  code: string;
  hostId: string;
  phase: 'lobby' | 'playing' | 'meeting' | 'gameover';
  impostorCount: number;
  players: MpLobbyPlayer[];
}

export interface MpActorSnapshot {
  id: string;
  name: string;
  colorId: string;
  hatId: HatId;
  outfitId: OutfitId;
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
  winner: Role | null;
  winReason: string;
}

declare global {
  interface Window {
    orbitApp?: {
      quit: () => Promise<void>;
    };
  }
}

