import { VIEW_ELEVATION } from './player';
import type { Point } from './orc';

// The stone golem, in native map pixels. He walks a beat on the left palace lawn and, at each stop,
// squares up and practises one cut with his burning sword. The owner wants no enemy: he cuts the air.
export const GOLEM_HOME = { x: 890, y: 478 };
export const GOLEM_PATROL = [
  { x: 890, y: 478 }, { x: 858, y: 452 }, { x: 905, y: 436 }, { x: 928, y: 472 },
] as const;
/** Map pixels to one model unit: the golem is one unit tall. */
export const GOLEM_HEIGHT = 65;
/** Ground covered by one full walk cycle (two steps) in model units; the pose plants the feet to this. */
export const GOLEM_STRIDE_UNITS = .4;
const STRIDE = GOLEM_STRIDE_UNITS * GOLEM_HEIGHT;
/** Walking speed over the ground in map pixels a second: about three unhurried steps every two seconds. */
export const GOLEM_WALK = 19;
const ACCEL = 34, TURN = 4.5;
/** Seconds he stands at a stop before the cut, turning to face out of the map, and after it. */
export const GOLEM_PAUSE = 1.1;
export const GOLEM_REST = .9;
export const GOLEM_ATTACK_TIME = 1.7;
/** Fractions of the cut: the sword is fully raised at RAISED, lands at HIT and is held until HOLD. */
export const GOLEM_RAISED = .4;
export const GOLEM_HIT = .54;
export const GOLEM_HOLD = .68;
/** Where he faces to cut: out of the map and a little to his left, so the whole cut shows. */
export const GOLEM_DRILL_YAW = .45;

export type GolemMode = 'patrol' | 'pause' | 'attack' | 'rest';
export type GolemState = {
  x: number; y: number; yaw: number;
  /** Ground speed in map pixels a second. */
  speed: number;
  mode: GolemMode; timer: number; waypoint: number;
  /** Walk cycle angle, advanced by ground walked. */
  gait: number;
  /** Progress of the current cut, 0..1. */
  swing: number;
  /** Cuts made so far. */
  cuts: number;
};
export const createGolem = (): GolemState => ({ ...GOLEM_HOME, yaw: GOLEM_DRILL_YAW, speed: 0, mode: 'pause', timer: GOLEM_PAUSE, waypoint: 0, gait: 0, swing: 0, cuts: 0 });

const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const FLAT = Math.sin(VIEW_ELEVATION);

/** The cut as two weights: `raise` lifts the sword over the shoulder, `chop` brings it down across the body. */
export function golemSwing(swing: number): { raise: number; chop: number } {
  if (swing <= 0 || swing >= 1) return { raise: 0, chop: 0 };
  if (swing < GOLEM_RAISED) return { raise: smooth(swing / GOLEM_RAISED), chop: 0 };
  if (swing < GOLEM_HIT) { const t = (swing - GOLEM_RAISED) / (GOLEM_HIT - GOLEM_RAISED); return { raise: 1, chop: t * t }; }
  if (swing < GOLEM_HOLD) return { raise: 1, chop: 1 };
  const out = 1 - smooth((swing - GOLEM_HOLD) / (1 - GOLEM_HOLD));
  return { raise: out, chop: out };
}

/** Turns toward `want` and returns how far off he still is. */
function turn(s: GolemState, want: number, dt: number): number {
  const diff = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
  s.yaw += diff * (1 - Math.exp(-TURN * dt));
  return Math.abs(diff);
}

function slow(s: GolemState, dt: number) {
  const step = Math.min(s.speed, ACCEL * 2 * dt);
  s.speed -= step;
}

/** Advances the golem. Returns true on the single step in which the sword comes down. */
export function stepGolem(s: GolemState, delta: number): boolean {
  const dt = Math.min(Math.max(delta, 0), .05);
  if (s.mode === 'attack') {
    const before = s.swing;
    s.swing += dt / GOLEM_ATTACK_TIME;
    s.speed = 0;
    const landed = before < GOLEM_HIT && s.swing >= GOLEM_HIT;
    if (landed) s.cuts += 1;
    if (s.swing >= 1) { s.swing = 0; s.mode = 'rest'; s.timer = GOLEM_REST; }
    return landed;
  }
  if (s.mode === 'pause' || s.mode === 'rest') {
    slow(s, dt);
    s.timer -= dt;
    if (s.mode === 'pause') {
      const off = turn(s, GOLEM_DRILL_YAW, dt);
      if (s.timer <= 0 && off < .12) { s.mode = 'attack'; s.swing = 0; }
    } else if (s.timer <= 0) { s.mode = 'patrol'; s.waypoint = (s.waypoint + 1) % GOLEM_PATROL.length; }
    return false;
  }
  const target: Point = GOLEM_PATROL[s.waypoint] ?? GOLEM_HOME;
  // Distances on the ground: the map is seen from above at an angle, so up/down pixels count for more.
  const dx = target.x - s.x, dz = (target.y - s.y) / FLAT, far = Math.hypot(dx, dz);
  if (far < .5) { s.mode = 'pause'; s.timer = GOLEM_PAUSE; return false; }
  const off = turn(s, Math.atan2(dx, dz), dt);
  // He turns on the spot first, sets off gently and eases up as he arrives.
  const want = GOLEM_WALK * Math.max(0, Math.cos(Math.min(off * 1.6, Math.PI / 2))) * Math.min(1, .2 + far / 9);
  s.speed += Math.min(Math.max(want - s.speed, -ACCEL * 2 * dt), ACCEL * dt);
  const step = Math.min(far, s.speed * dt);
  s.x += dx / far * step; s.y += dz / far * step * FLAT;
  s.gait += step / STRIDE * Math.PI * 2;
  return false;
}
