import { VIEW_ELEVATION } from './player';

// The orc guard, in native map pixels. He strolls a small beat on the paved path just inside the
// palace gate and chops down on an enemy who comes close, never leaving the neighbourhood of his post.
export const ORC_HOME = { x: 1030, y: 532 };
export const ORC_PATROL = [
  { x: 1030, y: 532 }, { x: 1021, y: 492 }, { x: 1037, y: 452 }, { x: 1041, y: 506 },
] as const;
export const ORC_WALK = 24;
export const ORC_CHARGE = 58;
/** An enemy this close to his post is his business, wherever on his beat he is; farther away he lets them be. */
export const ORC_GUARD = 165;
/** Ground distance at which the axe head lands on the enemy. */
export const ORC_REACH = 42;
export const ORC_ATTACK_TIME = 1.15;
/** Fractions of the swing: the axe is fully raised at RAISED and lands at HIT. */
export const ORC_RAISED = .46;
export const ORC_HIT = .6;
export const ORC_HOLD = .76;
export const ORC_REST = .5;
export const ORC_PAUSE = 1.8;
/** Map pixels covered by one full walk cycle (two steps), so the feet do not slide. */
export const ORC_STRIDE = 28;
const TURN = 9;

export type OrcMode = 'patrol' | 'pause' | 'chase' | 'attack' | 'rest';
export type OrcState = {
  x: number; y: number; yaw: number; speed: number;
  mode: OrcMode; timer: number; waypoint: number;
  /** Walk cycle angle, advanced by distance walked. */
  gait: number;
  /** Progress of the current swing, 0..1. */
  swing: number;
  /** Swings that landed on an enemy. */
  hits: number;
};
export type Point = { x: number; y: number };

export const createOrc = (): OrcState => ({ ...ORC_HOME, yaw: 0, speed: 0, mode: 'pause', timer: ORC_PAUSE, waypoint: 0, gait: 0, swing: 0, hits: 0 });

/** Distance on the ground: the map is seen from above at an angle, so up/down pixels count for more. */
export function groundDistance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, (b.y - a.y) / Math.sin(VIEW_ELEVATION));
}

const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

/** The overhead chop as two weights: `raise` lifts the axe above the head, `chop` brings it down in front. */
export function orcSwing(swing: number): { raise: number; chop: number } {
  if (swing <= 0 || swing >= 1) return { raise: 0, chop: 0 };
  if (swing < ORC_RAISED) return { raise: smooth(swing / ORC_RAISED), chop: 0 };
  if (swing < ORC_HIT) { const t = (swing - ORC_RAISED) / (ORC_HIT - ORC_RAISED); return { raise: 1, chop: t * t }; }
  if (swing < ORC_HOLD) return { raise: 1, chop: 1 };
  const out = 1 - smooth((swing - ORC_HOLD) / (1 - ORC_HOLD));
  return { raise: out, chop: out };
}

function face(s: OrcState, target: Point, dt: number): number {
  const want = Math.atan2(target.x - s.x, (target.y - s.y) / Math.sin(VIEW_ELEVATION));
  const diff = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
  s.yaw += diff * (1 - Math.exp(-TURN * dt));
  return Math.abs(diff);
}

function walk(s: OrcState, target: Point, speed: number, dt: number) {
  const dx = target.x - s.x, dy = target.y - s.y, far = Math.hypot(dx, dy);
  const step = Math.min(far, speed * dt);
  if (far > 0) { s.x += dx / far * step; s.y += dy / far * step; }
  s.speed = dt > 0 ? step / dt : 0;
  s.gait += step / ORC_STRIDE * Math.PI * 2;
}

/**
 * Advances the orc. `enemy` is whoever he should attack, or null when nobody is around.
 * Returns true on the single step in which the axe lands on the enemy.
 */
export function stepOrc(s: OrcState, enemy: Point | null, delta: number): boolean {
  const dt = Math.min(Math.max(delta, 0), .05);
  if (s.mode === 'attack') {
    const before = s.swing;
    s.swing += dt / ORC_ATTACK_TIME;
    s.speed = 0;
    // He lines the blow up while the axe rises; once it falls it goes where it was aimed.
    if (enemy && s.swing < ORC_RAISED) face(s, enemy, dt);
    const landed = before < ORC_HIT && s.swing >= ORC_HIT && enemy !== null && groundDistance(s, enemy) <= ORC_REACH * 1.35;
    if (landed) s.hits += 1;
    if (s.swing >= 1) { s.swing = 0; s.mode = 'rest'; s.timer = ORC_REST; }
    return landed;
  }
  if (s.mode === 'rest') {
    s.speed = 0;
    s.timer -= dt;
    if (s.timer <= 0) s.mode = 'patrol';
    return false;
  }
  const noticed = enemy !== null && Math.hypot(enemy.x - ORC_HOME.x, enemy.y - ORC_HOME.y) <= ORC_GUARD;
  if (noticed && enemy) {
    s.mode = 'chase';
    const off = face(s, enemy, dt);
    if (groundDistance(s, enemy) > ORC_REACH) { walk(s, enemy, ORC_CHARGE, dt); return false; }
    s.speed = 0;
    if (off < .3) { s.mode = 'attack'; s.swing = 0; }
    return false;
  }
  if (s.mode === 'chase') s.mode = 'patrol';
  if (s.mode === 'pause') {
    s.speed = 0;
    s.timer -= dt;
    if (s.timer <= 0) { s.mode = 'patrol'; s.waypoint = (s.waypoint + 1) % ORC_PATROL.length; }
    return false;
  }
  const target = ORC_PATROL[s.waypoint] ?? ORC_HOME;
  if (Math.hypot(target.x - s.x, target.y - s.y) < 1) { s.mode = 'pause'; s.timer = ORC_PAUSE; s.speed = 0; return false; }
  face(s, target, dt);
  walk(s, target, ORC_WALK, dt);
  return false;
}
