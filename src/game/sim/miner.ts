import { VIEW_ELEVATION } from './player';

// Where the miner waits: the spot the owner circled on the road edge in front of the machine.
export const MINER_HOME = { x: 196, y: 432 };
// Lever pivot, knob radius and swing (degrees each side) exactly as MachineController draws them
// on the machine's front panel in the map picture.
export const LEVER_PIVOT = { x: 263, y: 357 };
export const LEVER_RADIUS = 26;
export const LEVER_SWING = 30;
// Feet positions on the yellow base plate: left of the lever to push it ON,
// right of it (the opposite side) to push it OFF.
export const MINER_STAND = { on: { x: 232, y: 400 }, off: { x: 294, y: 400 } };
// Ground in front of the plate, where the miner steps up from.
export const STEP_DEPTH = 24;
export const STEP_LIFT = 7;
export const MINER_SPEED = 66;
export const STEP_SECONDS = .5;
export const REACH_SECONDS = .7;
export const PUSH_SECONDS = 1.1;
export type MinerTarget = 'on' | 'off';
export type MinerPhase = 'waiting' | 'walking' | 'stepping' | 'turning' | 'reaching' | 'pushing' | 'releasing' | 'returning';
export type MinerState = {
  x: number; y: number; yaw: number; phase: MinerPhase; elapsed: number;
  distance: number; reach: number; lever: number;
  target: MinerTarget; lift: number;
};
export function createMiner(): MinerState {
  return { ...MINER_HOME, yaw: -.5, phase: 'waiting', elapsed: 0, distance: 0, reach: 0, lever: 0, target: 'on', lift: 0 };
}
export const smooth = (t: number) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
export function transition(s: MinerState, phase: MinerPhase) { s.phase = phase; s.elapsed = 0; }
export function face(s: MinerState, yaw: number, dt: number) {
  const difference = Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw));
  s.yaw += difference * (1 - Math.exp(-9 * dt));
}
export function walk(s: MinerState, to: { x: number; y: number }, dt: number) {
  const dx = to.x - s.x, dy = to.y - s.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) { s.x = to.x; s.y = to.y; return true; }
  const travel = Math.min(length, MINER_SPEED * dt);
  s.x += dx / length * travel; s.y += dy / length * travel; s.distance += travel;
  face(s, Math.atan2(dx, dy / Math.sin(VIEW_ELEVATION)), dt);
  return false;
}
/**
 * `want` is the state the machine should be in (a bought plan is running or not);
 * the miner only leaves his place when the machine is not in that state.
 * Returns the new mining state exactly when the miner completes a physical
 * push (true = ON, false = OFF), otherwise null.
 */
export function stepMiner(s: MinerState, want: boolean, on: boolean, delta: number): boolean | null {
  const dt = Math.min(.05, Math.max(0, delta));
  s.elapsed += dt;
  const stand = MINER_STAND[s.target];
  const direction = s.target === 'on' ? 1 : -1;
  switch (s.phase) {
    case 'waiting':
      if (want !== on) {
        s.target = want ? 'on' : 'off'; s.lever = on ? 1 : 0;
        transition(s, 'walking');
      }
      break;
    case 'walking':
      if (walk(s, { x: stand.x, y: stand.y + STEP_DEPTH }, dt)) transition(s, 'stepping');
      break;
    case 'stepping': {
      // One raised step from the grass up onto the yellow plate.
      const t = smooth(s.elapsed / STEP_SECONDS);
      const nextY = stand.y + STEP_DEPTH * (1 - t);
      s.distance += Math.abs(nextY - s.y);
      s.x = stand.x; s.y = nextY; s.lift = Math.sin(Math.PI * t) * STEP_LIFT;
      face(s, Math.PI, dt);
      if (s.elapsed >= STEP_SECONDS) { s.y = stand.y; s.lift = 0; transition(s, 'turning'); }
      break;
    }
    case 'turning':
      // Turn the whole body toward the handle.
      face(s, direction * Math.PI / 2, dt);
      if (s.elapsed >= .55) transition(s, on === (s.target === 'on') ? 'returning' : 'reaching');
      break;
    case 'reaching':
      face(s, direction * Math.PI / 2, dt);
      s.lever = s.target === 'on' ? 0 : 1;
      s.reach = smooth(s.elapsed / REACH_SECONDS);
      if (s.elapsed >= REACH_SECONDS) { s.reach = 1; transition(s, 'pushing'); }
      break;
    case 'pushing': {
      const t = smooth(s.elapsed / PUSH_SECONDS);
      s.lever = s.target === 'on' ? t : 1 - t;
      // Feet follow the knob itself, so the grip never slides along the handle.
      const nextX = stand.x + leverKnob(s.lever).x - leverKnob(s.target === 'on' ? 0 : 1).x;
      s.distance += Math.abs(nextX - s.x);
      s.x = nextX;
      if (s.elapsed >= PUSH_SECONDS) {
        s.lever = s.target === 'on' ? 1 : 0;
        transition(s, 'releasing');
        return s.target === 'on';
      }
      break;
    }
    case 'releasing':
      s.reach = 1 - smooth(s.elapsed / .65);
      if (s.elapsed >= .65) transition(s, 'returning');
      break;
    case 'returning':
      if (walk(s, MINER_HOME, dt)) { s.reach = 0; transition(s, 'waiting'); }
      break;
  }
  return null;
}

/** Map-space centre of the red knob for lever progress 0 (OFF) to 1 (ON). */
export function leverKnob(progress: number) {
  const angle = (-LEVER_SWING + 2 * LEVER_SWING * progress) * Math.PI / 180;
  return { x: LEVER_PIVOT.x + Math.sin(angle) * LEVER_RADIUS, y: LEVER_PIVOT.y - Math.cos(angle) * LEVER_RADIUS };
}
