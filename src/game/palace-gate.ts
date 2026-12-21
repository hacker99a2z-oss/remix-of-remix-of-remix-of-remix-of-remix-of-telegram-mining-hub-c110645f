// The palace gate's two leaves swing inward (away from the camera) on their outer hinges.
// The map is a flat picture seen from the south and above, so a leaf turned by `deg` keeps its
// height, narrows to cos(deg) of its width (negative past 90 degrees: its free edge is then outside the hinge) and its free edge climbs the screen by the ground it
// covers northward, flattened by the picture's camera tilt.

/**
 * How far each leaf opens, measured from the stone wall it is hinged on. The owner first asked for 60
 * degrees, then for more: past square, so the open leaves stand just outside the cobbled road's edges.
 */
export const GATE_OPEN_DEG = 100;
/** Screen px a point climbs per map px it moves north on the ground. */
export const GATE_GROUND_TILT = 0.55;
export const GATE_SWING_MS = 900;

export type GateSide = 'left' | 'right';

/** CSS matrix(a, b, 0, 1, 0, 0) for a leaf turned `deg` about its hinge (the transform origin). */
export function gateLeafMatrix(side: GateSide, deg: number): { a: number; b: number } {
  const rad = (deg * Math.PI) / 180;
  const lift = GATE_GROUND_TILT * Math.sin(rad);
  // The left leaf's free edge is to the right of its hinge (+x), the right leaf's to the left (-x):
  // both must rise (negative screen y).
  return { a: Math.cos(rad), b: side === 'left' ? -lift : lift };
}

/** Leaf angle `elapsed` ms into a swing from `from` to `to` degrees, eased in and out. */
export function gateSwingAngle(from: number, to: number, elapsed: number): number {
  const t = Math.min(1, Math.max(0, elapsed / GATE_SWING_MS));
  const eased = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  return from + (to - from) * eased;
}
