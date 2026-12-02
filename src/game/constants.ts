import type { PocketDef, SeatIndex } from '../types/carrom';

// Normalized playable inner board spans [-1.0, +1.0] in X and Z.
// Standard tournament Carrom board inner surface is 74cm x 74cm.
// Scaling 37cm = 1.0 unit gives crisp physical proportions:
export const BOARD_HALF = 1.0;
export const FRAME_THICKNESS = 0.14;
export const POCKET_INSET = 0.085;
export const POCKET_RADIUS = 0.072; // ~2.65cm radius relative to 37cm half-board
export const COIN_RADIUS = 0.044;   // ~1.6cm radius
export const STRIKER_RADIUS = 0.056; // ~2.06cm radius
export const BASELINE_OFFSET = 0.725; // distance of baseline center from board center
export const BASELINE_HALF_SPAN = 0.56; // striker slides [-0.56, +0.56] along baseline

export const MAX_SHOT_SPEED = 4.6;
export const MIN_SHOT_SPEED = 0.55;
export const SURFACE_FRICTION = 2.15; // linear deceleration factor
export const STOP_SPEED_SQ = 0.00035;
export const CUSHION_RESTITUTION = 0.82;
export const COIN_RESTITUTION = 0.89;
export const STRIKER_MASS = 2.4; // heavier than standard carrom men (5.5g vs 15g)
export const COIN_MASS = 1.0;

export const POCKETS: PocketDef[] = [
  { index: 0, x: -(BOARD_HALF - POCKET_INSET), z: -(BOARD_HALF - POCKET_INSET) },
  { index: 1, x: BOARD_HALF - POCKET_INSET, z: -(BOARD_HALF - POCKET_INSET) },
  { index: 2, x: BOARD_HALF - POCKET_INSET, z: BOARD_HALF - POCKET_INSET },
  { index: 3, x: -(BOARD_HALF - POCKET_INSET), z: BOARD_HALF - POCKET_INSET },
];

export function getBaselinePose(seat: SeatIndex, offsetNormalized: number): { x: number; z: number; minAngle: number; maxAngle: number } {
  const clamped = Math.max(-1, Math.min(1, offsetNormalized));
  const slide = clamped * BASELINE_HALF_SPAN;
  switch (seat) {
    case 0: // Bottom (+Z), shoots toward -Z
      return { x: slide, z: BASELINE_OFFSET, minAngle: -Math.PI, maxAngle: 0 };
    case 1: // Right (+X), shoots toward -X
      return { x: BASELINE_OFFSET, z: -slide, minAngle: Math.PI / 2, maxAngle: (3 * Math.PI) / 2 };
    case 2: // Top (-Z), shoots toward +Z
      return { x: -slide, z: -BASELINE_OFFSET, minAngle: 0, maxAngle: Math.PI };
    case 3: // Left (-X), shoots toward +X
      return { x: -BASELINE_OFFSET, z: slide, minAngle: -Math.PI / 2, maxAngle: Math.PI / 2 };
  }
}

// Compute forward-facing default aim angle for a seat (in radians, where x=cos(a), z=sin(a))
export function getDefaultAimAngle(seat: SeatIndex): number {
  switch (seat) {
    case 0: return -Math.PI / 2; // straight up (-Z)
    case 1: return Math.PI;      // straight left (-X)
    case 2: return Math.PI / 2;  // straight down (+Z)
    case 3: return 0;            // straight right (+X)
  }
}
