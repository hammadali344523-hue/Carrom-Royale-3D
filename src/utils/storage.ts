import { BACKGROUND_SKINS, BOARD_SKINS, STRIKER_SKINS } from '../data/skins';
import { createDailyMissions, getLocalDateKey, refreshDailyMissionsForDate } from '../game/missions';
import type {
  ExpiredSkinNotice,
  PlayerProfileState,
  SettingsState,
  SkinCategory,
  TemporarySkinUnlock,
} from '../types/carrom';

const PROFILE_STORAGE_KEY = 'carrom_royale_profile_v1';
const PROFILES_ARCHIVE_KEY = 'carrom_royale_profiles_map_v1';

export const TEMP_SKIN_DURATION_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_SETTINGS: SettingsState = {
  musicVolume: 0.35,
  sfxVolume: 0.75,
  hapticsEnabled: true,
  language: 'en',
  graphicsQuality: 'high',
  aimGuideEnabled: true,
  cameraPreset: 'angled',
  confirmExitAdEnabled: false,
};

export function createDefaultProfile(playerName = 'Player 1'): PlayerProfileState {
  return {
    playerName,
    coins: 150,
    totalEarnings: 150,
    unlockedBoards: BOARD_SKINS.filter((b) => b.price === 0).map((b) => b.id),
    unlockedStrikers: STRIKER_SKINS.filter((s) => s.price === 0).map((s) => s.id),
    unlockedBackgrounds: BACKGROUND_SKINS.filter((bg) => bg.price === 0).map((bg) => bg.id),
    temporaryUnlocks: [],
    expiredSkinNotices: [],
    equippedBoard: BOARD_SKINS[0].id,
    equippedStriker: STRIKER_SKINS[0].id,
    equippedBackground: BACKGROUND_SKINS[0].id,
    matchesPlayed: 0,
    matchesWon: 0,
    queensCovered: 0,
    tutorialCompleted: false,
    dailyMissions: createDailyMissions(getLocalDateKey()),
    settings: { ...DEFAULT_SETTINGS },
  };
}

export const DEFAULT_PROFILE: PlayerProfileState = createDefaultProfile();

export function hydrateProfile(parsed: Partial<PlayerProfileState>, nowMs: number = Date.now()): PlayerProfileState {
  const base = createDefaultProfile();
  const freeBoards = base.unlockedBoards;
  const freeStrikers = base.unlockedStrikers;
  const freeBackgrounds = base.unlockedBackgrounds;

  const raw: PlayerProfileState = {
    playerName:
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.slice(0, 20)
        : base.playerName,
    coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : base.coins,
    totalEarnings:
      typeof parsed.totalEarnings === 'number' && parsed.totalEarnings >= 0
        ? Math.floor(parsed.totalEarnings)
        : typeof parsed.coins === 'number' && parsed.coins >= 0
          ? Math.floor(parsed.coins)
          : base.totalEarnings,
    unlockedBoards: Array.from(new Set([...freeBoards, ...(parsed.unlockedBoards ?? [])])),
    unlockedStrikers: Array.from(new Set([...freeStrikers, ...(parsed.unlockedStrikers ?? [])])),
    unlockedBackgrounds: Array.from(new Set([...freeBackgrounds, ...(parsed.unlockedBackgrounds ?? [])])),
    temporaryUnlocks: Array.isArray(parsed.temporaryUnlocks) ? parsed.temporaryUnlocks : [],
    expiredSkinNotices: Array.isArray(parsed.expiredSkinNotices) ? parsed.expiredSkinNotices : [],
    equippedBoard: typeof parsed.equippedBoard === 'string' ? parsed.equippedBoard : base.equippedBoard,
    equippedStriker: typeof parsed.equippedStriker === 'string' ? parsed.equippedStriker : base.equippedStriker,
    equippedBackground:
      typeof parsed.equippedBackground === 'string' ? parsed.equippedBackground : base.equippedBackground,
    matchesPlayed: typeof parsed.matchesPlayed === 'number' ? parsed.matchesPlayed : 0,
    matchesWon: typeof parsed.matchesWon === 'number' ? parsed.matchesWon : 0,
    queensCovered: typeof parsed.queensCovered === 'number' ? parsed.queensCovered : 0,
    tutorialCompleted: Boolean(parsed.tutorialCompleted),
    dailyMissions: refreshDailyMissionsForDate(parsed.dailyMissions, getLocalDateKey(new Date(nowMs))),
    settings: {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
    },
  };

  return pruneExpiredTemporarySkins(raw, nowMs).nextProfile;
}

export function loadProfile(): PlayerProfileState {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfileState>;
    return hydrateProfile(parsed);
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfileState): void {
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    const rawMap = window.localStorage.getItem(PROFILES_ARCHIVE_KEY);
    const map = rawMap ? (JSON.parse(rawMap) as Record<string, PlayerProfileState>) : {};
    const key = profile.playerName.trim().toLowerCase() || 'player 1';
    map[key] = profile;
    window.localStorage.setItem(PROFILES_ARCHIVE_KEY, JSON.stringify(map));
  } catch {
    // Storage quota or private mode unavailable
  }
}

export function listSavedLocalProfiles(): PlayerProfileState[] {
  try {
    const rawMap = window.localStorage.getItem(PROFILES_ARCHIVE_KEY);
    if (!rawMap) return [];
    const map = JSON.parse(rawMap) as Record<string, Partial<PlayerProfileState>>;
    return Object.values(map).map((p) => hydrateProfile(p));
  } catch {
    return [];
  }
}

export function switchOrCreateLocalProfile(
  playerName: string,
  currentSettings?: SettingsState,
): PlayerProfileState {
  const cleanName = playerName.trim().slice(0, 20) || 'Player 1';
  const key = cleanName.toLowerCase();
  try {
    const rawMap = window.localStorage.getItem(PROFILES_ARCHIVE_KEY);
    const map = rawMap ? (JSON.parse(rawMap) as Record<string, Partial<PlayerProfileState>>) : {};
    if (map[key]) {
      const loaded = hydrateProfile({
        ...map[key],
        playerName: cleanName,
      });
      saveProfile(loaded);
      return loaded;
    }
  } catch {
    // ignore and create fresh profile
  }
  const fresh = createDefaultProfile(cleanName);
  if (currentSettings) {
    fresh.settings = { ...currentSettings };
  }
  saveProfile(fresh);
  return fresh;
}

export function isPermanentlyUnlocked(
  profile: PlayerProfileState,
  category: SkinCategory,
  skinId: string,
): boolean {
  if (category === 'board') return profile.unlockedBoards.includes(skinId);
  if (category === 'striker') return profile.unlockedStrikers.includes(skinId);
  return profile.unlockedBackgrounds.includes(skinId);
}

export function getActiveTemporaryUnlock(
  profile: PlayerProfileState,
  category: SkinCategory,
  skinId: string,
  nowMs: number = Date.now(),
): TemporarySkinUnlock | null {
  const entry = profile.temporaryUnlocks.find(
    (u) => u.category === category && u.skinId === skinId && u.expiresAt > nowMs,
  );
  return entry ?? null;
}

export function hasExpiredSkinNotice(
  profile: PlayerProfileState,
  category: SkinCategory,
  skinId: string,
): boolean {
  return profile.expiredSkinNotices.some((n) => n.category === category && n.skinId === skinId);
}

export function isSkinUsable(
  profile: PlayerProfileState,
  category: SkinCategory,
  skinId: string,
  nowMs: number = Date.now(),
): boolean {
  return (
    isPermanentlyUnlocked(profile, category, skinId) ||
    getActiveTemporaryUnlock(profile, category, skinId, nowMs) !== null
  );
}

export function activateTemporarySkinUnlock(
  profile: PlayerProfileState,
  category: SkinCategory,
  skinId: string,
  nowMs: number = Date.now(),
): PlayerProfileState {
  const filteredUnlocks = profile.temporaryUnlocks.filter(
    (u) => !(u.category === category && u.skinId === skinId),
  );
  const filteredNotices = profile.expiredSkinNotices.filter(
    (n) => !(n.category === category && n.skinId === skinId),
  );
  const nextUnlock: TemporarySkinUnlock = {
    category,
    skinId,
    unlockedAt: nowMs,
    expiresAt: nowMs + TEMP_SKIN_DURATION_MS,
  };

  const withUnlock: PlayerProfileState = {
    ...profile,
    temporaryUnlocks: [...filteredUnlocks, nextUnlock],
    expiredSkinNotices: filteredNotices,
  };

  return equipSkinInProfile(withUnlock, category, skinId);
}

export function pruneExpiredTemporarySkins(
  profile: PlayerProfileState,
  nowMs: number = Date.now(),
): { nextProfile: PlayerProfileState; newlyExpired: ExpiredSkinNotice[] } {
  const stillActive: TemporarySkinUnlock[] = [];
  const newlyExpired: ExpiredSkinNotice[] = [];

  for (const unlock of profile.temporaryUnlocks) {
    if (unlock.expiresAt <= nowMs) {
      if (!isPermanentlyUnlocked(profile, unlock.category, unlock.skinId)) {
        newlyExpired.push({
          category: unlock.category,
          skinId: unlock.skinId,
          expiredAt: nowMs,
        });
      }
    } else {
      stillActive.push(unlock);
    }
  }

  let equippedBoard = profile.equippedBoard;
  let equippedStriker = profile.equippedStriker;
  let equippedBackground = profile.equippedBackground;

  const boardOk =
    profile.unlockedBoards.includes(equippedBoard) ||
    stillActive.some((u) => u.category === 'board' && u.skinId === equippedBoard);
  if (!boardOk) {
    equippedBoard = profile.unlockedBoards[0] ?? BOARD_SKINS[0].id;
  }

  const strikerOk =
    profile.unlockedStrikers.includes(equippedStriker) ||
    stillActive.some((u) => u.category === 'striker' && u.skinId === equippedStriker);
  if (!strikerOk) {
    equippedStriker = profile.unlockedStrikers[0] ?? STRIKER_SKINS[0].id;
  }

  const bgOk =
    profile.unlockedBackgrounds.includes(equippedBackground) ||
    stillActive.some((u) => u.category === 'background' && u.skinId === equippedBackground);
  if (!bgOk) {
    equippedBackground = profile.unlockedBackgrounds[0] ?? BACKGROUND_SKINS[0].id;
  }

  if (
    newlyExpired.length === 0 &&
    equippedBoard === profile.equippedBoard &&
    equippedStriker === profile.equippedStriker &&
    equippedBackground === profile.equippedBackground &&
    stillActive.length === profile.temporaryUnlocks.length
  ) {
    return { nextProfile: profile, newlyExpired: [] };
  }

  const mergedNotices = [...profile.expiredSkinNotices];
  for (const exp of newlyExpired) {
    const idx = mergedNotices.findIndex(
      (n) => n.category === exp.category && n.skinId === exp.skinId,
    );
    if (idx >= 0) {
      mergedNotices[idx] = exp;
    } else {
      mergedNotices.push(exp);
    }
  }

  return {
    newlyExpired,
    nextProfile: {
      ...profile,
      temporaryUnlocks: stillActive,
      expiredSkinNotices: mergedNotices,
      equippedBoard,
      equippedStriker,
      equippedBackground,
    },
  };
}

export function dismissExpiredSkinNotice(
  profile: PlayerProfileState,
  category: SkinCategory,
  skinId: string,
): PlayerProfileState {
  return {
    ...profile,
    expiredSkinNotices: profile.expiredSkinNotices.filter(
      (n) => !(n.category === category && n.skinId === skinId),
    ),
  };
}

export function formatRemainingDuration(remainingMs: number): string {
  if (remainingMs <= 0) return 'Expired';
  const totalMinutes = Math.ceil(remainingMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  return `${mins}m`;
}

export function unlockSkinInProfile(
  profile: PlayerProfileState,
  category: SkinCategory,
  skinId: string,
  price: number,
): { nextProfile: PlayerProfileState; success: boolean; reason?: string } {
  if (isPermanentlyUnlocked(profile, category, skinId)) {
    return { nextProfile: equipSkinInProfile(profile, category, skinId), success: true };
  }

  if (profile.coins < price) {
    return { nextProfile: profile, success: false, reason: 'Not enough coins' };
  }

  const next: PlayerProfileState = {
    ...profile,
    coins: profile.coins - price,
    unlockedBoards: category === 'board' ? [...profile.unlockedBoards, skinId] : profile.unlockedBoards,
    unlockedStrikers: category === 'striker' ? [...profile.unlockedStrikers, skinId] : profile.unlockedStrikers,
    unlockedBackgrounds: category === 'background' ? [...profile.unlockedBackgrounds, skinId] : profile.unlockedBackgrounds,
    temporaryUnlocks: profile.temporaryUnlocks.filter(
      (u) => !(u.category === category && u.skinId === skinId),
    ),
    expiredSkinNotices: profile.expiredSkinNotices.filter(
      (n) => !(n.category === category && n.skinId === skinId),
    ),
    equippedBoard: category === 'board' ? skinId : profile.equippedBoard,
    equippedStriker: category === 'striker' ? skinId : profile.equippedStriker,
    equippedBackground: category === 'background' ? skinId : profile.equippedBackground,
  };
  return { nextProfile: next, success: true };
}

export function equipSkinInProfile(
  profile: PlayerProfileState,
  category: SkinCategory,
  skinId: string,
): PlayerProfileState {
  return {
    ...profile,
    equippedBoard: category === 'board' ? skinId : profile.equippedBoard,
    equippedStriker: category === 'striker' ? skinId : profile.equippedStriker,
    equippedBackground: category === 'background' ? skinId : profile.equippedBackground,
  };
}
