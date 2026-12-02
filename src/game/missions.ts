import type { DailyMissionId, DailyMissionItem, DailyMissionsState } from '../types/carrom';

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDailyMissions(dateKey: string = getLocalDateKey()): DailyMissionsState {
  const items: DailyMissionItem[] = [
    {
      id: 'play_matches',
      title: 'Daily Warmup',
      description: 'Complete 2 Carrom matches today',
      target: 2,
      progress: 0,
      rewardCoins: 40,
      claimed: false,
    },
    {
      id: 'win_match',
      title: 'Board Victor',
      description: 'Win 1 match against AI or friends',
      target: 1,
      progress: 0,
      rewardCoins: 65,
      claimed: false,
    },
    {
      id: 'pocket_coins',
      title: 'Sharp Striker',
      description: 'Pocket 8 of your coins in matches today',
      target: 8,
      progress: 0,
      rewardCoins: 55,
      claimed: false,
    },
    {
      id: 'cover_queen',
      title: "Queen's Guard",
      description: 'Pocket and cover the Red Queen once',
      target: 1,
      progress: 0,
      rewardCoins: 90,
      claimed: false,
    },
  ];
  return { dateKey, items };
}

export function refreshDailyMissionsForDate(
  state: DailyMissionsState | undefined,
  dateKey: string = getLocalDateKey(),
): DailyMissionsState {
  if (!state || state.dateKey !== dateKey || !Array.isArray(state.items) || state.items.length === 0) {
    return createDailyMissions(dateKey);
  }
  return state;
}

export function recordMatchIntoMissions(
  state: DailyMissionsState,
  matchStats: { won: boolean; coinsPocketed: number; queenCovered: boolean },
  dateKey: string = getLocalDateKey(),
): DailyMissionsState {
  const current = refreshDailyMissionsForDate(state, dateKey);
  const nextItems = current.items.map((item) => {
    let delta = 0;
    if (item.id === 'play_matches') {
      delta = 1;
    } else if (item.id === 'win_match' && matchStats.won) {
      delta = 1;
    } else if (item.id === 'pocket_coins') {
      delta = Math.max(0, Math.floor(matchStats.coinsPocketed));
    } else if (item.id === 'cover_queen' && matchStats.queenCovered) {
      delta = 1;
    }
    return {
      ...item,
      progress: Math.min(item.target, item.progress + delta),
    };
  });
  return {
    dateKey: current.dateKey,
    items: nextItems,
  };
}

export function claimMissionReward(
  state: DailyMissionsState,
  missionId: DailyMissionId,
): { nextState: DailyMissionsState; rewardCoins: number } {
  const targetMission = state.items.find((m) => m.id === missionId);
  if (!targetMission || targetMission.claimed || targetMission.progress < targetMission.target) {
    return { nextState: state, rewardCoins: 0 };
  }

  return {
    rewardCoins: targetMission.rewardCoins,
    nextState: {
      ...state,
      items: state.items.map((item) =>
        item.id === missionId ? { ...item, claimed: true } : item,
      ),
    },
  };
}

export function countClaimableMissions(state: DailyMissionsState): number {
  return state.items.filter((m) => !m.claimed && m.progress >= m.target).length;
}
