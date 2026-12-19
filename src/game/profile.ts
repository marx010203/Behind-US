import { OUTFITS, OutfitId, PETS, PetId, PlayerProfile } from './types';

const PROFILE_STORAGE_KEY = 'orbit_breach_profile_v1';
const STARTER_CREDITS = 150;

function normalizeOwnedOutfits(list: unknown): OutfitId[] {
  const valid = new Set<OutfitId>(OUTFITS.map((o) => o.id));
  const out = new Set<OutfitId>(['standard']);
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === 'string' && valid.has(item as OutfitId)) {
        out.add(item as OutfitId);
      }
    }
  }
  return Array.from(out);
}

function normalizeOwnedPets(list: unknown): PetId[] {
  const valid = new Set<PetId>(PETS.map((p) => p.id));
  const out = new Set<PetId>(['none']);
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === 'string' && valid.has(item as PetId)) {
        out.add(item as PetId);
      }
    }
  }
  return Array.from(out);
}

export function loadPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<PlayerProfile>;
      return {
        exp: typeof p.exp === 'number' ? Math.max(0, p.exp) : 0,
        credits:
          typeof p.credits === 'number' && Number.isFinite(p.credits)
            ? Math.max(0, Math.floor(p.credits))
            : STARTER_CREDITS,
        ownedOutfits: normalizeOwnedOutfits(p.ownedOutfits),
        ownedPets: normalizeOwnedPets(p.ownedPets),
        wins: typeof p.wins === 'number' ? Math.max(0, p.wins) : 0,
        matches: typeof p.matches === 'number' ? Math.max(0, p.matches) : 0,
        tasksCompleted: typeof p.tasksCompleted === 'number' ? Math.max(0, p.tasksCompleted) : 0,
        kills: typeof p.kills === 'number' ? Math.max(0, p.kills) : 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    exp: 0,
    credits: STARTER_CREDITS,
    ownedOutfits: ['standard'],
    ownedPets: ['none'],
    wins: 0,
    matches: 0,
    tasksCompleted: 0,
    kills: 0,
  };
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

export function isOutfitOwned(outfitId: OutfitId, profile: PlayerProfile): boolean {
  const item = OUTFITS.find((o) => o.id === outfitId);
  if (!item) return false;
  if (item.price <= 0) return true;
  return profile.ownedOutfits.includes(outfitId);
}

export function isPetOwned(petId: PetId, profile: PlayerProfile): boolean {
  const pet = PETS.find((p) => p.id === petId);
  if (!pet) return false;
  if (pet.price <= 0) return true;
  return profile.ownedPets.includes(petId);
}

export function purchaseOutfit(outfitId: OutfitId): {
  ok: boolean;
  nextProfile: PlayerProfile;
  error?: string;
} {
  const profile = loadPlayerProfile();
  const item = OUTFITS.find((o) => o.id === outfitId);
  if (!item) return { ok: false, nextProfile: profile, error: 'Outfit not found.' };
  if (isOutfitOwned(outfitId, profile)) return { ok: true, nextProfile: profile };
  if (profile.credits < item.price) {
    return {
      ok: false,
      nextProfile: profile,
      error: `Need ${item.price - profile.credits} more Credits.`,
    };
  }
  const nextProfile: PlayerProfile = {
    ...profile,
    credits: profile.credits - item.price,
    ownedOutfits: Array.from(new Set([...profile.ownedOutfits, outfitId])),
  };
  savePlayerProfile(nextProfile);
  return { ok: true, nextProfile };
}

export function purchasePet(petId: PetId): {
  ok: boolean;
  nextProfile: PlayerProfile;
  error?: string;
} {
  const profile = loadPlayerProfile();
  const pet = PETS.find((p) => p.id === petId);
  if (!pet) return { ok: false, nextProfile: profile, error: 'Pet not found.' };
  if (isPetOwned(petId, profile)) return { ok: true, nextProfile: profile };
  if (profile.credits < pet.price) {
    return {
      ok: false,
      nextProfile: profile,
      error: `Need ${pet.price - profile.credits} more Credits.`,
    };
  }
  const nextProfile: PlayerProfile = {
    ...profile,
    credits: profile.credits - pet.price,
    ownedPets: Array.from(new Set([...profile.ownedPets, petId])),
  };
  savePlayerProfile(nextProfile);
  return { ok: true, nextProfile };
}

export interface ExpRewardSummary {
  earnedExp: number;
  matchBonus: number;
  winBonus: number;
  taskExp: number;
  killExp: number;
  earnedCredits: number;
  matchCredits: number;
  winCredits: number;
  taskCredits: number;
  killCredits: number;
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

  const matchCredits = 30;
  const winCredits = params.won ? 65 : 0;
  const taskCredits = params.tasksDone * 15;
  const killCredits = params.killsDone * 25;
  const earnedCredits = matchCredits + winCredits + taskCredits + killCredits;

  const nextProfile: PlayerProfile = {
    ...prev,
    exp: prev.exp + earnedExp,
    credits: prev.credits + earnedCredits,
    wins: prev.wins + (params.won ? 1 : 0),
    matches: prev.matches + 1,
    tasksCompleted: prev.tasksCompleted + params.tasksDone,
    kills: prev.kills + params.killsDone,
  };
  savePlayerProfile(nextProfile);

  const newLevel = getLevelProgress(nextProfile.exp).level;

  return {
    nextProfile,
    summary: {
      earnedExp,
      matchBonus,
      winBonus,
      taskExp,
      killExp,
      earnedCredits,
      matchCredits,
      winCredits,
      taskCredits,
      killCredits,
      leveledUp: newLevel > prevLv,
      newLevel,
      unlockedPets: [],
    },
  };
}
