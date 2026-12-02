import type { LeaderboardEntry } from '../types/carrom';

const LEADERBOARD_STORAGE_KEY = 'carrom_royale_leaderboard_v1';

export const SEED_LOCAL_CLUB_ENTRIES: LeaderboardEntry[] = [
  {
    id: 'club_ananya',
    playerName: 'Ananya Verma',
    wins: 18,
    matchesPlayed: 24,
    totalEarnings: 1420,
    queensCovered: 9,
    isLocalPlayer: false,
    updatedAt: 1730000009000,
  },
  {
    id: 'club_rohan',
    playerName: 'Rohan Kapoor',
    wins: 15,
    matchesPlayed: 22,
    totalEarnings: 1180,
    queensCovered: 7,
    isLocalPlayer: false,
    updatedAt: 1730000008000,
  },
  {
    id: 'club_tariq',
    playerName: 'Tariq Hassan',
    wins: 12,
    matchesPlayed: 19,
    totalEarnings: 980,
    queensCovered: 6,
    isLocalPlayer: false,
    updatedAt: 1730000007000,
  },
  {
    id: 'club_meera',
    playerName: 'Meera Iyer',
    wins: 10,
    matchesPlayed: 16,
    totalEarnings: 840,
    queensCovered: 5,
    isLocalPlayer: false,
    updatedAt: 1730000006000,
  },
  {
    id: 'club_kabir',
    playerName: 'Kabir Gill',
    wins: 8,
    matchesPlayed: 14,
    totalEarnings: 690,
    queensCovered: 4,
    isLocalPlayer: false,
    updatedAt: 1730000005000,
  },
  {
    id: 'club_sana',
    playerName: 'Sana Qureshi',
    wins: 6,
    matchesPlayed: 11,
    totalEarnings: 540,
    queensCovered: 3,
    isLocalPlayer: false,
    updatedAt: 1730000004000,
  },
  {
    id: 'club_dev',
    playerName: 'Dev Malhotra',
    wins: 4,
    matchesPlayed: 9,
    totalEarnings: 410,
    queensCovered: 2,
    isLocalPlayer: false,
    updatedAt: 1730000003000,
  },
  {
    id: 'club_elena',
    playerName: 'Elena Costa',
    wins: 2,
    matchesPlayed: 6,
    totalEarnings: 280,
    queensCovered: 1,
    isLocalPlayer: false,
    updatedAt: 1730000002000,
  },
  {
    id: 'club_lucas',
    playerName: 'Lucas Moreau',
    wins: 1,
    matchesPlayed: 4,
    totalEarnings: 195,
    queensCovered: 0,
    isLocalPlayer: false,
    updatedAt: 1730000001000,
  },
];

export function makeProfileEntryId(playerName: string): string {
  const normalized = playerName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
  return `local_${normalized || 'player_1'}`;
}

export function sortLeaderboardTop10(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries]
    .sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.totalEarnings !== a.totalEarnings) return b.totalEarnings - a.totalEarnings;
      if (a.isLocalPlayer !== b.isLocalPlayer) return a.isLocalPlayer ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    })
    .slice(0, 10);
}

export function upsertPlayerInLeaderboard(
  entries: LeaderboardEntry[],
  player: {
    id?: string;
    playerName: string;
    wins: number;
    matchesPlayed: number;
    totalEarnings: number;
    queensCovered: number;
  },
  nowMs: number = Date.now(),
): LeaderboardEntry[] {
  const cleanName = player.playerName.trim().slice(0, 20) || 'Player 1';
  const entryId = player.id ?? makeProfileEntryId(cleanName);
  const existingIdx = entries.findIndex((e) => e.id === entryId);

  const nextEntry: LeaderboardEntry = {
    id: entryId,
    playerName: cleanName,
    wins: Math.max(0, Math.floor(player.wins)),
    matchesPlayed: Math.max(0, Math.floor(player.matchesPlayed)),
    totalEarnings: Math.max(0, Math.floor(player.totalEarnings)),
    queensCovered: Math.max(0, Math.floor(player.queensCovered)),
    isLocalPlayer: true,
    updatedAt: nowMs,
  };

  if (existingIdx >= 0) {
    const copy = [...entries];
    copy[existingIdx] = nextEntry;
    return copy;
  }

  return [...entries, nextEntry];
}

export function loadLeaderboardEntries(): LeaderboardEntry[] {
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_STORAGE_KEY);
    if (!raw) return structuredClone(SEED_LOCAL_CLUB_ENTRIES);
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return structuredClone(SEED_LOCAL_CLUB_ENTRIES);
    }
    return parsed.filter(
      (item): item is LeaderboardEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as LeaderboardEntry).id === 'string' &&
        typeof (item as LeaderboardEntry).playerName === 'string',
    );
  } catch {
    return structuredClone(SEED_LOCAL_CLUB_ENTRIES);
  }
}

export function saveLeaderboardEntries(entries: LeaderboardEntry[]): void {
  try {
    window.localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}
