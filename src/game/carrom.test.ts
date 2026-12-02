import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_SKINS, BACKGROUND_SKINS, STRIKER_SKINS } from '../data/skins';
import { POCKETS, getBaselinePose } from './constants';
import { computeAIShot } from './ai';
import {
  SEED_LOCAL_CLUB_ENTRIES,
  sortLeaderboardTop10,
  upsertPlayerInLeaderboard,
} from './leaderboard';
import {
  claimMissionReward,
  createDailyMissions,
  recordMatchIntoMissions,
  refreshDailyMissionsForDate,
} from './missions';
import {
  createInitialPieces,
  isStrikerPositionValid,
  stepPhysics,
} from './physics';
import {
  calculateMatchRewards,
  countRemainingCoins,
  createInitialBoardRules,
  getNextSeat,
  resolveTurnAfterStop,
} from './rules';
import {
  activateTemporarySkinUnlock,
  createDefaultProfile,
  isSkinUsable,
  pruneExpiredTemporarySkins,
  TEMP_SKIN_DURATION_MS,
} from '../utils/storage';
import type { MatchConfig } from '../types/carrom';

const BASE_1V1: MatchConfig = {
  mode: 'ai',
  format: '1v1',
  difficulty: 'medium',
  matchLength: '1-board',
};

test('skin catalog has exact requested counts (24 boards, 20 strikers, 10 backgrounds)', () => {
  assert.equal(BOARD_SKINS.length, 24);
  assert.equal(STRIKER_SKINS.length, 20);
  assert.equal(BACKGROUND_SKINS.length, 10);
  assert.ok(BOARD_SKINS.some((b) => b.price === 0));
  assert.ok(STRIKER_SKINS.some((s) => s.price === 0));
  assert.ok(BACKGROUND_SKINS.some((bg) => bg.price === 0));
});

test('initial carrom rack has 9 white, 9 black, and 1 queen', () => {
  const pieces = createInitialPieces();
  assert.equal(pieces.length, 19);
  const counts = countRemainingCoins(pieces);
  assert.equal(counts.white, 9);
  assert.equal(counts.black, 9);
  assert.equal(counts.queenOnBoard, true);
});

test('striker placement rejects overlapping coin on baseline', () => {
  const pieces = createInitialPieces();
  const pose = getBaselinePose(0, 0);
  assert.equal(isStrikerPositionValid(pieces, pose.x, pose.z), true);

  // Place a white coin directly on baseline center
  pieces[1].x = pose.x;
  pieces[1].z = pose.z;
  assert.equal(isStrikerPositionValid(pieces, pose.x, pose.z), false);
});

test('physics engine pockets a coin aimed directly at pocket and stops cleanly', () => {
  const { pieces } = createInitialBoardRules(BASE_1V1);
  // Isolate a single white coin near top-right pocket and propel it in
  for (const p of pieces) {
    if (p.id !== 'w_0') p.pocketed = true;
  }
  const pocket = POCKETS[1];
  const coin = pieces.find((p) => p.id === 'w_0')!;
  coin.pocketed = false;
  coin.x = pocket.x - 0.12;
  coin.z = pocket.z + 0.12;
  coin.vx = 1.4;
  coin.vz = -1.4;

  let pocketed = false;
  for (let i = 0; i < 60; i++) {
    const res = stepPhysics(pieces, 0.016);
    if (res.pocketedEvents.some((e) => e.pieceId === 'w_0')) {
      pocketed = true;
    }
    if (res.allStopped) break;
  }
  assert.equal(pocketed, true);
  assert.equal(coin.pocketed, true);
});

test('queen pocketing requires cover on same or immediate next shot', () => {
  const { rules, pieces } = createInitialBoardRules(BASE_1V1);
  const queen = pieces.find((p) => p.type === 'queen')!;
  queen.pocketed = true;

  // Pocket Queen alone -> pending_cover, same seat keeps turn
  const t1 = resolveTurnAfterStop(rules, pieces, [{ pieceId: 'queen', type: 'queen', pocketIndex: 0 }]);
  assert.equal(rules.queenState, 'pending_cover');
  assert.equal(rules.activeSeat, 0);
  assert.equal(t1.foul, false);

  // Next shot misses own coin -> Queen returns to board and turn passes
  const t2 = resolveTurnAfterStop(rules, pieces, []);
  assert.equal(rules.queenState, 'on_board');
  assert.equal(queen.pocketed, false);
  assert.equal(rules.activeSeat, 2);
  assert.equal(t2.boardEnded, false);
});

test('striker foul returns 1 pocketed own coin to center and passes turn', () => {
  const { rules, pieces } = createInitialBoardRules(BASE_1V1);
  const w0 = pieces.find((p) => p.id === 'w_0')!;
  w0.pocketed = true;
  rules.pocketedCounts[0] = 1;

  const res = resolveTurnAfterStop(rules, pieces, [{ pieceId: 'striker', type: 'striker', pocketIndex: 2 }]);
  assert.equal(res.foul, true);
  assert.equal(w0.pocketed, false);
  assert.equal(rules.pocketedCounts[0], 0);
  assert.equal(rules.activeSeat, 2);
});

test('board win awards remaining opponent coins plus 3 points for covered queen', () => {
  const { rules, pieces } = createInitialBoardRules(BASE_1V1);
  for (const p of pieces) {
    if (p.type === 'white' || p.type === 'queen') p.pocketed = true;
  }
  // Leave 4 black coins on board
  let kept = 0;
  for (const p of pieces) {
    if (p.type === 'black') {
      if (kept < 4) {
        p.pocketed = false;
        kept++;
      } else {
        p.pocketed = true;
      }
    }
  }
  rules.queenState = 'covered_team_0';
  rules.queenHolderTeam = 0;

  const res = resolveTurnAfterStop(rules, pieces, [{ pieceId: 'w_8', type: 'white', pocketIndex: 0 }]);
  assert.equal(res.boardEnded, true);
  assert.equal(res.matchEnded, true);
  assert.equal(rules.winnerTeam, 0);
  assert.equal(rules.scores[0], 7); // 4 remaining black + 3 queen
});

test('2v2 seat rotation alternates clockwise across 4 players', () => {
  assert.equal(getNextSeat(0, '2v2'), 1);
  assert.equal(getNextSeat(1, '2v2'), 2);
  assert.equal(getNextSeat(2, '2v2'), 3);
  assert.equal(getNextSeat(3, '2v2'), 0);
});

test('AI shot decision returns valid baseline placement and finite shot vector', () => {
  const { rules, pieces } = createInitialBoardRules(BASE_1V1);
  rules.activeSeat = 2;
  for (const diff of ['easy', 'medium', 'hard'] as const) {
    const decision = computeAIShot(rules, pieces, diff, () => 0.5);
    assert.ok(decision.strikerOffset >= -1 && decision.strikerOffset <= 1);
    assert.ok(Number.isFinite(decision.angle));
    assert.ok(decision.power >= 0.3 && decision.power <= 1);
  }
});

test('reward calculation never doubles coins unless confirmed separately', () => {
  const reward = calculateMatchRewards({
    mode: 'ai',
    difficulty: 'hard',
    playerWon: true,
    playerScore: 8,
    queenCapturedByPlayer: true,
  });
  assert.ok(reward.baseCoins > 0);
  assert.equal(reward.queenBonus, 35);
  assert.equal(reward.totalBaseCoins, reward.baseCoins + reward.queenBonus);
});

test('local leaderboard tracks wins and earnings and ranks top 10 by wins descending', () => {
  let entries = upsertPlayerInLeaderboard(SEED_LOCAL_CLUB_ENTRIES, {
    playerName: 'Aarav',
    wins: 25,
    matchesPlayed: 30,
    totalEarnings: 2100,
    queensCovered: 12,
  });
  entries = upsertPlayerInLeaderboard(entries, {
    playerName: 'Zara',
    wins: 25,
    matchesPlayed: 28,
    totalEarnings: 2400,
    queensCovered: 14,
  });

  const top10 = sortLeaderboardTop10(entries);
  assert.equal(top10.length, 10);
  assert.equal(top10[0].playerName, 'Zara'); // same wins (25), higher earnings (2400)
  assert.equal(top10[1].playerName, 'Aarav');
  for (let i = 1; i < top10.length; i++) {
    assert.ok(top10[i - 1].wins >= top10[i].wins);
  }
});

test('daily missions track match progress, award claimed coins, and reset on new day', () => {
  const day1 = createDailyMissions('2026-12-01');
  const afterMatch = recordMatchIntoMissions(
    day1,
    { won: true, coinsPocketed: 9, queenCovered: true },
    '2026-12-01',
  );
  const winMission = afterMatch.items.find((m) => m.id === 'win_match')!;
  const pocketMission = afterMatch.items.find((m) => m.id === 'pocket_coins')!;
  const queenMission = afterMatch.items.find((m) => m.id === 'cover_queen')!;

  assert.equal(winMission.progress, 1);
  assert.equal(pocketMission.progress, 8); // capped at target 8
  assert.equal(queenMission.progress, 1);

  const claimed = claimMissionReward(afterMatch, 'win_match');
  assert.equal(claimed.rewardCoins, 65);
  assert.equal(claimMissionReward(claimed.nextState, 'win_match').rewardCoins, 0); // prevent double claim

  const day2 = refreshDailyMissionsForDate(claimed.nextState, '2026-12-02');
  assert.equal(day2.dateKey, '2026-12-02');
  assert.equal(day2.items.find((m) => m.id === 'win_match')!.progress, 0);
});

test('24-hour ad skin unlock equips skin for 24h and prompts rewatch upon expiry', () => {
  const t0 = 1_700_000_000_000;
  const base = createDefaultProfile('Tester');
  const targetSkin = BOARD_SKINS[3].id;

  assert.equal(isSkinUsable(base, 'board', targetSkin, t0), false);
  const unlocked24h = activateTemporarySkinUnlock(base, 'board', targetSkin, t0);
  assert.equal(unlocked24h.equippedBoard, targetSkin);
  assert.equal(isSkinUsable(unlocked24h, 'board', targetSkin, t0 + 1000), true);

  // Just after 24 hours expire
  const { nextProfile, newlyExpired } = pruneExpiredTemporarySkins(
    unlocked24h,
    t0 + TEMP_SKIN_DURATION_MS + 1,
  );
  assert.equal(newlyExpired.length, 1);
  assert.equal(newlyExpired[0].skinId, targetSkin);
  assert.equal(nextProfile.equippedBoard, base.unlockedBoards[0]); // reverted cleanly
  assert.equal(nextProfile.expiredSkinNotices.length, 1);
  assert.equal(isSkinUsable(nextProfile, 'board', targetSkin, t0 + TEMP_SKIN_DURATION_MS + 1), false);
});
