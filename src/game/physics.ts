import {
  BOARD_HALF,
  COIN_MASS,
  COIN_RADIUS,
  COIN_RESTITUTION,
  CUSHION_RESTITUTION,
  MAX_SHOT_SPEED,
  MIN_SHOT_SPEED,
  POCKETS,
  POCKET_RADIUS,
  STOP_SPEED_SQ,
  STRIKER_MASS,
  STRIKER_RADIUS,
  SURFACE_FRICTION,
  getBaselinePose,
} from './constants';
import type {
  AimPreview,
  CollisionEvent,
  PieceState,
  PocketEvent,
  SeatIndex,
  Vec2,
} from '../types/carrom';

export function getPieceRadius(type: PieceState['type']): number {
  return type === 'striker' ? STRIKER_RADIUS : COIN_RADIUS;
}

export function getPieceMass(type: PieceState['type']): number {
  return type === 'striker' ? STRIKER_MASS : COIN_MASS;
}

export function createInitialPieces(): PieceState[] {
  const pieces: PieceState[] = [];
  const d = COIN_RADIUS * 2.04;

  // Center Queen
  pieces.push({
    id: 'queen',
    type: 'queen',
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    spin: 0,
    pocketed: false,
    dropProgress: 0,
    pocketIndex: null,
  });

  let whiteIdx = 0;
  let blackIdx = 0;

  // Inner ring: 6 pieces alternating white & black
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const isWhite = i % 2 === 0;
    pieces.push({
      id: isWhite ? `w_${whiteIdx++}` : `b_${blackIdx++}`,
      type: isWhite ? 'white' : 'black',
      x: Math.cos(angle) * d,
      z: Math.sin(angle) * d,
      vx: 0,
      vz: 0,
      spin: 0,
      pocketed: false,
      dropProgress: 0,
      pocketIndex: null,
    });
  }

  // Outer ring: 12 pieces (6 corners white, 6 edge midpoints black -> authentic Y-pattern)
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    const isCorner = i % 2 === 0;
    const radius = isCorner ? 2 * d : Math.sqrt(3) * d;
    pieces.push({
      id: isCorner ? `w_${whiteIdx++}` : `b_${blackIdx++}`,
      type: isCorner ? 'white' : 'black',
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      vx: 0,
      vz: 0,
      spin: 0,
      pocketed: false,
      dropProgress: 0,
      pocketIndex: null,
    });
  }

  return pieces;
}

export function createTutorialPieces(step: number): PieceState[] {
  if (step === 0) {
    // Simple straight shot: 1 white coin lined up in front of top-right pocket
    return [
      { id: 'w_0', type: 'white', x: 0.42, z: -0.25, vx: 0, vz: 0, spin: 0, pocketed: false, dropProgress: 0, pocketIndex: null },
      { id: 'w_1', type: 'white', x: -0.42, z: -0.25, vx: 0, vz: 0, spin: 0, pocketed: false, dropProgress: 0, pocketIndex: null },
    ];
  }
  if (step === 1) {
    // Queen + cover practice
    return [
      { id: 'queen', type: 'queen', x: 0.35, z: -0.28, vx: 0, vz: 0, spin: 0, pocketed: false, dropProgress: 0, pocketIndex: null },
      { id: 'w_0', type: 'white', x: -0.35, z: -0.28, vx: 0, vz: 0, spin: 0, pocketed: false, dropProgress: 0, pocketIndex: null },
      { id: 'w_1', type: 'white', x: 0.12, z: -0.42, vx: 0, vz: 0, spin: 0, pocketed: false, dropProgress: 0, pocketIndex: null },
    ];
  }
  return createInitialPieces();
}

export function isStrikerPositionValid(pieces: PieceState[], x: number, z: number): boolean {
  const minDistMargin = 0.004;
  for (const p of pieces) {
    if (p.pocketed || p.type === 'striker') continue;
    const minDist = getPieceRadius(p.type) + STRIKER_RADIUS + minDistMargin;
    const dx = p.x - x;
    const dz = p.z - z;
    if (dx * dx + dz * dz < minDist * minDist) {
      return false;
    }
  }
  return true;
}

export function findNearestValidStrikerOffset(
  pieces: PieceState[],
  seat: SeatIndex,
  desiredOffset: number,
): { offset: number; x: number; z: number; valid: boolean } {
  const clamped = Math.max(-1, Math.min(1, desiredOffset));
  const primary = getBaselinePose(seat, clamped);
  if (isStrikerPositionValid(pieces, primary.x, primary.z)) {
    return { offset: clamped, x: primary.x, z: primary.z, valid: true };
  }

  for (let delta = 0.04; delta <= 2.0; delta += 0.04) {
    for (const sign of [-1, 1]) {
      const candidate = clamped + sign * delta;
      if (candidate < -1 || candidate > 1) continue;
      const pose = getBaselinePose(seat, candidate);
      if (isStrikerPositionValid(pieces, pose.x, pose.z)) {
        return { offset: candidate, x: pose.x, z: pose.z, valid: true };
      }
    }
  }

  return { offset: clamped, x: primary.x, z: primary.z, valid: false };
}

export function findOpenCenterSpot(pieces: PieceState[]): Vec2 {
  const candidates: Vec2[] = [{ x: 0, z: 0 }];
  for (let ring = 1; ring <= 8; ring++) {
    const r = ring * COIN_RADIUS * 2.15;
    const steps = 6 * ring;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      candidates.push({ x: Math.cos(a) * r, z: Math.sin(a) * r });
    }
  }
  for (const c of candidates) {
    let blocked = false;
    for (const p of pieces) {
      if (p.pocketed || p.type === 'striker') continue;
      const minD = getPieceRadius(p.type) + COIN_RADIUS + 0.004;
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      if (dx * dx + dz * dz < minD * minD) {
        blocked = true;
        break;
      }
    }
    if (!blocked) return c;
  }
  return { x: 0, z: 0 };
}

export function stepPhysics(
  pieces: PieceState[],
  dt: number,
): {
  pocketedEvents: PocketEvent[];
  collisionEvents: CollisionEvent[];
  allStopped: boolean;
} {
  const pocketedEvents: PocketEvent[] = [];
  const collisionEvents: CollisionEvent[] = [];

  const safeDt = Math.min(dt, 0.05);
  const substeps = 6;
  const subDt = safeDt / substeps;

  for (let step = 0; step < substeps; step++) {
    // 1. Integrate positions & apply friction
    for (const p of pieces) {
      if (p.pocketed) {
        if (p.dropProgress < 1) {
          p.dropProgress = Math.min(1, p.dropProgress + subDt * 3.8);
        }
        continue;
      }

      p.x += p.vx * subDt;
      p.z += p.vz * subDt;

      const speedSq = p.vx * p.vx + p.vz * p.vz;
      if (speedSq > STOP_SPEED_SQ) {
        const speed = Math.sqrt(speedSq);
        const drag = Math.max(0, speed - SURFACE_FRICTION * subDt * (0.45 + 0.55 * (speed / MAX_SHOT_SPEED)));
        const scale = drag / speed;
        p.vx *= scale;
        p.vz *= scale;
        p.spin *= Math.max(0, 1 - subDt * 2.5);
      } else {
        p.vx = 0;
        p.vz = 0;
        p.spin = 0;
      }
    }

    // 2. Check pocket capture BEFORE cushion walls so corner pockets swallow cleanly
    for (const p of pieces) {
      if (p.pocketed) continue;
      const r = getPieceRadius(p.type);
      for (const pocket of POCKETS) {
        const dx = p.x - pocket.x;
        const dz = p.z - pocket.z;
        const captureRadius = POCKET_RADIUS - r * 0.12;
        if (dx * dx + dz * dz <= captureRadius * captureRadius) {
          p.pocketed = true;
          p.pocketIndex = pocket.index;
          p.dropProgress = 0.05;
          p.vx = 0;
          p.vz = 0;
          p.x = pocket.x;
          p.z = pocket.z;
          pocketedEvents.push({
            pieceId: p.id,
            type: p.type,
            pocketIndex: pocket.index,
          });
          break;
        }
      }
    }

    // 3. Cushion wall collisions
    for (const p of pieces) {
      if (p.pocketed) continue;
      const r = getPieceRadius(p.type);
      const limit = BOARD_HALF - r;

      if (p.x < -limit) {
        p.x = -limit;
        if (p.vx < 0) {
          const impact = Math.abs(p.vx);
          p.vx = -p.vx * CUSHION_RESTITUTION;
          if (impact > 0.15) {
            collisionEvents.push({ aId: p.id, bId: 'cushion', speed: impact, x: p.x, z: p.z });
          }
        }
      } else if (p.x > limit) {
        p.x = limit;
        if (p.vx > 0) {
          const impact = Math.abs(p.vx);
          p.vx = -p.vx * CUSHION_RESTITUTION;
          if (impact > 0.15) {
            collisionEvents.push({ aId: p.id, bId: 'cushion', speed: impact, x: p.x, z: p.z });
          }
        }
      }

      if (p.z < -limit) {
        p.z = -limit;
        if (p.vz < 0) {
          const impact = Math.abs(p.vz);
          p.vz = -p.vz * CUSHION_RESTITUTION;
          if (impact > 0.15) {
            collisionEvents.push({ aId: p.id, bId: 'cushion', speed: impact, x: p.x, z: p.z });
          }
        }
      } else if (p.z > limit) {
        p.z = limit;
        if (p.vz > 0) {
          const impact = Math.abs(p.vz);
          p.vz = -p.vz * CUSHION_RESTITUTION;
          if (impact > 0.15) {
            collisionEvents.push({ aId: p.id, bId: 'cushion', speed: impact, x: p.x, z: p.z });
          }
        }
      }
    }

    // 4. Disc-disc elastic collisions
    const n = pieces.length;
    for (let i = 0; i < n; i++) {
      const a = pieces[i];
      if (a.pocketed) continue;
      const ra = getPieceRadius(a.type);
      const ma = getPieceMass(a.type);

      for (let j = i + 1; j < n; j++) {
        const b = pieces[j];
        if (b.pocketed) continue;
        const rb = getPieceRadius(b.type);
        const mb = getPieceMass(b.type);

        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const minDist = ra + rb;
        const distSq = dx * dx + dz * dz;

        if (distSq < minDist * minDist && distSq > 1e-12) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;

          // Positional correction
          const overlap = minDist - dist;
          const invMassA = 1 / ma;
          const invMassB = 1 / mb;
          const totalInvMass = invMassA + invMassB;

          a.x -= nx * overlap * (invMassA / totalInvMass);
          a.z -= nz * overlap * (invMassA / totalInvMass);
          b.x += nx * overlap * (invMassB / totalInvMass);
          b.z += nz * overlap * (invMassB / totalInvMass);

          // Relative velocity along normal
          const rvx = b.vx - a.vx;
          const rvz = b.vz - a.vz;
          const velAlongNormal = rvx * nx + rvz * nz;

          if (velAlongNormal < 0) {
            const impulse = (-(1 + COIN_RESTITUTION) * velAlongNormal) / totalInvMass;
            a.vx -= impulse * invMassA * nx;
            a.vz -= impulse * invMassA * nz;
            b.vx += impulse * invMassB * nx;
            b.vz += impulse * invMassB * nz;

            // Subtle tangential spin transfer
            const tx = -nz;
            const tz = nx;
            const tangentVel = rvx * tx + rvz * tz;
            a.spin += tangentVel * 1.5;
            b.spin -= tangentVel * 1.5;

            const impactSpeed = Math.abs(velAlongNormal);
            if (impactSpeed > 0.12) {
              collisionEvents.push({
                aId: a.id,
                bId: b.id,
                speed: impactSpeed,
                x: (a.x + b.x) * 0.5,
                z: (a.z + b.z) * 0.5,
              });
            }
          }
        }
      }
    }
  }

  let allStopped = true;
  for (const p of pieces) {
    if (!p.pocketed && (p.vx !== 0 || p.vz !== 0)) {
      allStopped = false;
      break;
    }
    if (p.pocketed && p.dropProgress < 1) {
      allStopped = false;
      break;
    }
  }

  return { pocketedEvents, collisionEvents, allStopped };
}

export function powerToSpeed(powerNormalized: number): number {
  const clamped = Math.max(0.05, Math.min(1, powerNormalized));
  return MIN_SHOT_SPEED + clamped * (MAX_SHOT_SPEED - MIN_SHOT_SPEED);
}

// Swept circle raycast for aiming preview
export function computeAimPreview(
  pieces: PieceState[],
  startX: number,
  startZ: number,
  angle: number,
  power: number,
): AimPreview {
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  const maxRayDist = 1.25 + power * 1.5;

  let bestT = maxRayDist;
  let hitPieceId: string | null = null;
  let hitNormal: Vec2 | null = null;

  // Check ray against all active coins (swept radius = STRIKER_RADIUS + COIN_RADIUS)
  for (const p of pieces) {
    if (p.pocketed || p.type === 'striker') continue;
    const sumR = STRIKER_RADIUS + getPieceRadius(p.type);
    const ocX = startX - p.x;
    const ocZ = startZ - p.z;
    const b = ocX * dx + ocZ * dz;
    const c = ocX * ocX + ocZ * ocZ - sumR * sumR;
    const disc = b * b - c;
    if (disc >= 0) {
      const t = -b - Math.sqrt(disc);
      if (t > 0.005 && t < bestT) {
        bestT = t;
        hitPieceId = p.id;
        const hx = startX + dx * t;
        const hz = startZ + dz * t;
        const nx = p.x - hx;
        const nz = p.z - hz;
        const len = Math.hypot(nx, nz) || 1;
        hitNormal = { x: nx / len, z: nz / len };
      }
    }
  }

  // Check cushion walls if no coin hit earlier
  const limit = BOARD_HALF - STRIKER_RADIUS;
  let hitWall: 'x' | 'z' | null = null;
  if (dx < -1e-6) {
    const t = (-limit - startX) / dx;
    if (t > 0 && t < bestT) {
      bestT = t;
      hitPieceId = null;
      hitWall = 'x';
    }
  } else if (dx > 1e-6) {
    const t = (limit - startX) / dx;
    if (t > 0 && t < bestT) {
      bestT = t;
      hitPieceId = null;
      hitWall = 'x';
    }
  }
  if (dz < -1e-6) {
    const t = (-limit - startZ) / dz;
    if (t > 0 && t < bestT) {
      bestT = t;
      hitPieceId = null;
      hitWall = 'z';
    }
  } else if (dz > 1e-6) {
    const t = (limit - startZ) / dz;
    if (t > 0 && t < bestT) {
      bestT = t;
      hitPieceId = null;
      hitWall = 'z';
    }
  }

  const end = {
    x: startX + dx * bestT,
    z: startZ + dz * bestT,
  };

  let bounceEnd: Vec2 | null = null;
  if (hitPieceId && hitNormal) {
    bounceEnd = {
      x: end.x + hitNormal.x * 0.28,
      z: end.z + hitNormal.z * 0.28,
    };
  } else if (hitWall) {
    const rdx = hitWall === 'x' ? -dx : dx;
    const rdz = hitWall === 'z' ? -dz : dz;
    const remain = Math.min(0.45, Math.max(0.15, maxRayDist - bestT));
    bounceEnd = {
      x: end.x + rdx * remain,
      z: end.z + rdz * remain,
    };
  }

  return {
    valid: isStrikerPositionValid(pieces, startX, startZ),
    start: { x: startX, z: startZ },
    end,
    bounceEnd,
    hitPieceId,
    hitPoint: hitPieceId ? end : null,
  };
}
