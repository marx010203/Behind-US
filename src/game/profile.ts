import { PETS, PetId, PlayerProfile } from './types';

const PROFILE_STORAGE_KEY = 'orbit_breach_profile_v1';

export function loadPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<PlayerProfile>;
      return {
        exp: typeof p.exp === 'number' ? Math.max(0, p.exp) : 0,
        wins: typeof p.wins === 'number' ? Math.max(0, p.wins) : 0,
        matches: typeof p.matches === 'number' ? Math.max(0, p.matches) : 0,
        tasksCompleted: typeof p.tasksCompleted === 'number' ? Math.max(0, p.tasksCompleted) : 0,
        kills: typeof p.kills === 'number' ? Math.max(0, p.kills) : 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { exp: 0, wins: 0, matches: 0, tasksCompleted: 0, kills: 0 };
}

export function savePlayerProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function getExpRequiredForLevel(level: number): number {
  return 120 + (level - 1) * 80;
}

export function getLevelProgress(exp: number): {
  level: number;
  currentLevelExp: number;
  neededForNext: number;
  pct: number;
} {
  let remaining = Math.max(0, Math.floor(exp));
  let level = 1;
  while (remaining >= getExpRequiredForLevel(level)) {
    remaining -= getExpRequiredForLevel(level);
    level += 1;
  }
  const neededForNext = getExpRequiredForLevel(level);
  const pct = Math.min(100, Math.round((remaining / neededForNext) * 100));
  return { level, currentLevelExp: remaining, neededForNext, pct };
}

export function isPetUnlocked(petId: PetId, level: number): boolean {
  const pet = PETS.find((p) => p.id === petId);
  return pet ? level >= pet.unlockLevel : true;
}

export interface ExpRewardSummary {
  earnedExp: number;
  matchBonus: number;
  winBonus: number;
  taskExp: number;
  killExp: number;
  leveledUp: boolean;
  newLevel: number;
  unlockedPets: string[];
}

export function awardMatchExp(params: {
  won: boolean;
  tasksDone: number;
  killsDone: number;
}): { nextProfile: PlayerProfile; summary: ExpRewardSummary } {
  const prev = loadPlayerProfile();
  const prevLv = getLevelProgress(prev.exp).level;

  const matchBonus = 50;
  const winBonus = params.won ? 100 : 0;
  const taskExp = params.tasksDone * 25;
  const killExp = params.killsDone * 40;
  const earnedExp = matchBonus + winBonus + taskExp + killExp;

  const nextProfile: PlayerProfile = {
    exp: prev.exp + earnedExp,
    wins: prev.wins + (params.won ? 1 : 0),
    matches: prev.matches + 1,
    tasksCompleted: prev.tasksCompleted + params.tasksDone,
    kills: prev.kills + params.killsDone,
  };
  savePlayerProfile(nextProfile);

  const newLevel = getLevelProgress(nextProfile.exp).level;
  const unlockedPets = PETS.filter(
    (p) => p.unlockLevel > prevLv && p.unlockLevel <= newLevel
  ).map((p) => p.name);

  return {
    nextProfile,
    summary: {
      earnedExp,
      matchBonus,
      winBonus,
      taskExp,
      killExp,
      leveledUp: newLevel > prevLv,
      newLevel,
      unlockedPets,
    },
  };
}
