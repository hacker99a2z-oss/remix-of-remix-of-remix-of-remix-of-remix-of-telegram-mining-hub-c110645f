import { VIEW_ELEVATION } from './player';
import { groundDistance, type Point } from './orc';

// The barbarian orc, in native map pixels. He strolls a beat of his own beside the orc guard, just inside
// the palace gate, and cuts twice at an enemy who comes close, never leaving the neighbourhood of his post.
export const BARBARIAN_HOME = { x: 1078, y: 532 };
export const BARBARIAN_PATROL = [
  { x: 1078, y: 532 }, { x: 1070, y: 492 }, { x: 1086, y: 452 }, { x: 1089, y: 506 },
] as const;
export const BARBARIAN_WALK = 24;
export const BARBARIAN_CHARGE = 58;
/** An enemy this close to his post is his business, wherever on his beat he is; farther away he lets them be. */
export const BARBARIAN_GUARD = 165;
/** Ground distance at which the cleaver lands on the enemy. */
export const BARBARIAN_REACH = 42;
export const BARBARIAN_ATTACK_TIME = 1.7;
/**
 * Fractions of one attack, which is two cuts: the cleaver is up over the right shoulder at WIND_1 and
 * lands low on the left at HIT_1, is up over the left shoulder at WIND_2 and lands low on the right at HIT_2.
 */
export const BARBARIAN_WIND_1 = .2;
export const BARBARIAN_HIT_1 = .31;
export const BARBARIAN_HOLD_1 = .38;
export const BARBARIAN_WIND_2 = .56;
export const BARBARIAN_HIT_2 = .67;
export const BARBARIAN_HOLD_2 = .76;
export const BARBARIAN_REST = .5;
export const BARBARIAN_PAUSE = 1.8;
/** Map pixels covered by one full walk cycle (two steps), so the feet do not slide. */
export const BARBARIAN_STRIDE = 36;
const TURN = 9;

export type BarbarianMode = 'patrol' | 'pause' | 'chase' | 'attack' | 'rest';
export type BarbarianState = {
  x: number; y: number; yaw: number; speed: number;
  mode: BarbarianMode; timer: number; waypoint: number;
  /** Walk cycle angle, advanced by distance walked. */
  gait: number;
  /** Progress of the current two-cut attack, 0..1. */
  swing: number;
  /** Cuts that landed on an enemy. */
  hits: number;
};
export const createBarbarian = (): BarbarianState => ({ ...BARBARIAN_HOME, yaw: 0, speed: 0, mode: 'pause', timer: BARBARIAN_PAUSE, waypoint: 0, gait: 0, swing: 0, hits: 0 });

const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

export type BarbarianSwing = { highRight: number; lowLeft: number; highLeft: number; lowRight: number };

/**
 * The two cuts as weights of four poses, the sides being the orc's own: up on the right, down to the
 * lower left, up on the left, down to the lower right. The weights never add up to more than 1.
 */
export function barbarianSwing(swing: number): BarbarianSwing {
  const w: BarbarianSwing = { highRight: 0, lowLeft: 0, highLeft: 0, lowRight: 0 };
  if (swing <= 0 || swing >= 1) return w;
  if (swing < BARBARIAN_WIND_1) w.highRight = smooth(swing / BARBARIAN_WIND_1);
  else if (swing < BARBARIAN_HIT_1) { const t = ((swing - BARBARIAN_WIND_1) / (BARBARIAN_HIT_1 - BARBARIAN_WIND_1)) ** 2; w.highRight = 1 - t; w.lowLeft = t; }
  else if (swing < BARBARIAN_HOLD_1) w.lowLeft = 1;
  else if (swing < BARBARIAN_WIND_2) { const t = smooth((swing - BARBARIAN_HOLD_1) / (BARBARIAN_WIND_2 - BARBARIAN_HOLD_1)); w.lowLeft = 1 - t; w.highLeft = t; }
  else if (swing < BARBARIAN_HIT_2) { const t = ((swing - BARBARIAN_WIND_2) / (BARBARIAN_HIT_2 - BARBARIAN_WIND_2)) ** 2; w.highLeft = 1 - t; w.lowRight = t; }
  else if (swing < BARBARIAN_HOLD_2) w.lowRight = 1;
  else w.lowRight = 1 - smooth((swing - BARBARIAN_HOLD_2) / (1 - BARBARIAN_HOLD_2));
  return w;
}

function face(s: BarbarianState, target: Point, dt: number): number {
  const want = Math.atan2(target.x - s.x, (target.y - s.y) / Math.sin(VIEW_ELEVATION));
  const diff = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
  s.yaw += diff * (1 - Math.exp(-TURN * dt));
  return Math.abs(diff);
}

function walk(s: BarbarianState, target: Point, speed: number, dt: number) {
  const dx = target.x - s.x, dy = target.y - s.y, far = Math.hypot(dx, dy);
  const step = Math.min(far, speed * dt);
  if (far > 0) { s.x += dx / far * step; s.y += dy / far * step; }
  s.speed = dt > 0 ? step / dt : 0;
  s.gait += step / BARBARIAN_STRIDE * Math.PI * 2;
}

/**
 * Advances the barbarian. `enemy` is whoever he should attack, or null when nobody is around.
 * Returns true on each step in which a cut lands on the enemy: up to twice per attack.
 */
export function stepBarbarian(s: BarbarianState, enemy: Point | null, delta: number): boolean {
  const dt = Math.min(Math.max(delta, 0), .05);
  if (s.mode === 'attack') {
    const before = s.swing;
    s.swing += dt / BARBARIAN_ATTACK_TIME;
    s.speed = 0;
    // He lines the blows up while the cleaver first rises; once it falls they go where they were aimed.
    if (enemy && s.swing < BARBARIAN_WIND_1) face(s, enemy, dt);
    const cut = [BARBARIAN_HIT_1, BARBARIAN_HIT_2].some(at => before < at && s.swing >= at);
    const landed = cut && enemy !== null && groundDistance(s, enemy) <= BARBARIAN_REACH * 1.35;
    if (landed) s.hits += 1;
    if (s.swing >= 1) { s.swing = 0; s.mode = 'rest'; s.timer = BARBARIAN_REST; }
    return landed;
  }
  if (s.mode === 'rest') {
    s.speed = 0;
    s.timer -= dt;
    if (s.timer <= 0) s.mode = 'patrol';
    return false;
  }
  const noticed = enemy !== null && Math.hypot(enemy.x - BARBARIAN_HOME.x, enemy.y - BARBARIAN_HOME.y) <= BARBARIAN_GUARD;
  if (noticed && enemy) {
    s.mode = 'chase';
    const off = face(s, enemy, dt);
    if (groundDistance(s, enemy) > BARBARIAN_REACH) { walk(s, enemy, BARBARIAN_CHARGE, dt); return false; }
    s.speed = 0;
    if (off < .3) { s.mode = 'attack'; s.swing = 0; }
    return false;
  }
  if (s.mode === 'chase') s.mode = 'patrol';
  if (s.mode === 'pause') {
    s.speed = 0;
    s.timer -= dt;
    if (s.timer <= 0) { s.mode = 'patrol'; s.waypoint = (s.waypoint + 1) % BARBARIAN_PATROL.length; }
    return false;
  }
  const target = BARBARIAN_PATROL[s.waypoint] ?? BARBARIAN_HOME;
  if (Math.hypot(target.x - s.x, target.y - s.y) < 1) { s.mode = 'pause'; s.timer = BARBARIAN_PAUSE; s.speed = 0; return false; }
  face(s, target, dt);
  walk(s, target, BARBARIAN_WALK, dt);
  return false;
}
