import { BOARD_HALF, COIN_RADIUS, POCKETS, STRIKER_RADIUS, getBaselinePose } from './constants';
import { isStrikerPositionValid } from './physics';
import type { AIDifficulty, BoardRulesState, CoinType, PieceState } from '../types/carrom';

export interface AIShotDecision {
  strikerOffset: number;
  angle: number;
  power: number;
}

function segmentBlocked(
  pieces: PieceState[],
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  clearanceRadius: number,
  ignoreIds: Set<string>,
): boolean {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return false;

  for (const p of pieces) {
    if (p.pocketed || ignoreIds.has(p.id)) continue;
    const t = Math.max(0, Math.min(1, ((p.x - x1) * vx + (p.z - z1) * vz) / lenSq));
    const px = x1 + vx * t;
    const pz = z1 + vz * t;
    const dist = Math.hypot(p.x - px, p.z - pz);
    if (dist < clearanceRadius + COIN_RADIUS) {
      return true;
    }
  }
  return false;
}

export function computeAIShot(
  rules: BoardRulesState,
  pieces: PieceState[],
  difficulty: AIDifficulty,
  rng: () => number = Math.random,
): AIShotDecision {
  const team = rules.activeSeat % 2;
  const ownType: CoinType = team === 0 ? 'white' : 'black';
  const needCoverQueen = rules.queenState === 'pending_cover' && rules.queenHolderTeam === team;

  const targetCoins = pieces.filter((p) => {
    if (p.pocketed) return false;
    if (p.type === ownType) return true;
    if (!needCoverQueen && rules.queenState === 'on_board' && p.type === 'queen' && difficulty !== 'easy') {
      return true;
    }
    return false;
  });

  const candidateOffsets: number[] = [];
  for (let o = -0.92; o <= 0.92; o += 0.16) {
    candidateOffsets.push(Number(o.toFixed(2)));
  }

  let bestScore = -Infinity;
  let bestDecision: AIShotDecision | null = null;

  for (const offset of candidateOffsets) {
    const pose = getBaselinePose(rules.activeSeat, offset);
    if (!isStrikerPositionValid(pieces, pose.x, pose.z)) continue;

    for (const coin of targetCoins) {
      for (const pocket of POCKETS) {
        // Vector from coin to pocket
        const c2pX = pocket.x - coin.x;
        const c2pZ = pocket.z - coin.z;
        const c2pDist = Math.hypot(c2pX, c2pZ);
        if (c2pDist < 0.02) continue;

        const dirX = c2pX / c2pDist;
        const dirZ = c2pZ / c2pDist;

        // Ghost striker impact point behind coin
        const impactDist = STRIKER_RADIUS + COIN_RADIUS;
        const ghostX = coin.x - dirX * impactDist;
        const ghostZ = coin.z - dirZ * impactDist;

        // Must be inside board
        if (Math.abs(ghostX) > BOARD_HALF - STRIKER_RADIUS || Math.abs(ghostZ) > BOARD_HALF - STRIKER_RADIUS) {
          continue;
        }

        // Striker -> ghost vector
        const s2gX = ghostX - pose.x;
        const s2gZ = ghostZ - pose.z;
        const s2gDist = Math.hypot(s2gX, s2gZ);
        if (s2gDist < 0.08) continue;

        const sDirX = s2gX / s2gDist;
        const sDirZ = s2gZ / s2gDist;

        // Cut angle alignment: dot(sDir, c2pDir)
        const alignment = sDirX * dirX + sDirZ * dirZ;
        if (alignment < 0.25) continue; // too thin of a cut

        const ignore = new Set<string>(['striker', coin.id]);
        const pathBlocked = segmentBlocked(pieces, pose.x, pose.z, ghostX, ghostZ, STRIKER_RADIUS * 0.85, ignore);
        const pocketBlocked = segmentBlocked(pieces, coin.x, coin.z, pocket.x, pocket.z, COIN_RADIUS * 0.85, ignore);

        let score = alignment * 4.0 - c2pDist * 1.4 - s2gDist * 0.6;
        if (coin.type === 'queen') score += 1.1;
        if (pathBlocked) score -= 3.2;
        if (pocketBlocked) score -= 2.8;

        // Penalize risk of striker following straight into pocket
        const followDot = sDirX * dirX + sDirZ * dirZ;
        if (followDot > 0.96 && c2pDist < 0.35) {
          score -= 0.7;
        }

        if (score > bestScore) {
          bestScore = score;
          const angle = Math.atan2(sDirZ, sDirX);
          const idealPower = Math.min(0.95, Math.max(0.36, 0.32 + (s2gDist + c2pDist) * 0.32 + (1 - alignment) * 0.2));
          bestDecision = {
            strikerOffset: offset,
            angle,
            power: idealPower,
          };
        }
      }
    }
  }

  // Fallback break or cluster shot if no clean pocket line found
  if (!bestDecision) {
    const validOffset = candidateOffsets.find((o) => {
      const p = getBaselinePose(rules.activeSeat, o);
      return isStrikerPositionValid(pieces, p.x, p.z);
    }) ?? 0;
    const pose = getBaselinePose(rules.activeSeat, validOffset);
    const fallbackTarget = targetCoins[0] ?? { x: 0, z: 0 };
    const angle = Math.atan2(fallbackTarget.z - pose.z, fallbackTarget.x - pose.x);
    bestDecision = {
      strikerOffset: validOffset,
      angle,
      power: 0.72,
    };
  }

  // Apply difficulty-calibrated precision
  const angleNoise =
    difficulty === 'hard'
      ? (rng() - 0.5) * 0.025
      : difficulty === 'medium'
        ? (rng() - 0.5) * 0.085
        : (rng() - 0.5) * 0.22;

  const powerNoise =
    difficulty === 'hard'
      ? (rng() - 0.5) * 0.05
      : difficulty === 'medium'
        ? (rng() - 0.5) * 0.14
        : (rng() - 0.5) * 0.28;

  return {
    strikerOffset: bestDecision.strikerOffset,
    angle: bestDecision.angle + angleNoise,
    power: Math.max(0.32, Math.min(0.98, bestDecision.power + powerNoise)),
  };
}
