import line from './race-line.json';
import { MAX_STEER, STEER_RATE, WHEELBASE, WHEEL_RADIUS } from './car';

// The race track's centreline in native map pixels: one closed loop of evenly spaced points
// traced down the middle of the map picture's asphalt and smoothed so the car never weaves. It starts on the left straight and first runs up the map.
const LINE = line as [number, number][];
const N = LINE.length;
const at = (i: number): [number, number] => LINE[((i % N) + N) % N] ?? [0, 0];

export const RACE_LENGTH = LINE.reduce((sum, p, i) => { const q = at(i + 1); return sum + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
const STEP = RACE_LENGTH / N;

/** The whole track with its kerbs and tyre walls, in native map pixels. */
export const RACE_BOUNDS = { left: 533, top: 110, right: 1319, bottom: 1143 };

export const RACE_MAX_SPEED = 420;
export const RACE_BOOST_SPEED = 840;
const BOOST_ACCEL = 1200;
/** What the speed dial reads at RACE_MAX_SPEED. */
export const RACE_TOP_KMH = 140;
/** The car's speed as the dial shows it. */
export const raceKmh = (speed: number) => Math.max(0, speed) / RACE_MAX_SPEED * RACE_TOP_KMH;
export const RACE_ACCEL = 260;
// Strong enough to stop from top speed in about a second: the car slides on a little, it does not stop dead.
export const RACE_BRAKE = 400;
export const RACE_DRAG = 70;

// The dark bends the owner marked with red lines, as index ranges on race-line.json.
const BEND_RANGES: [from: number, to: number][] = [
  [124, 164], [287, 339], [418, 468], [550, 585],
  [658, 694], [764, 816], [886, 938], [1034, 1069],
];
/** Shared dark stretches for drawing and swept full-fire collision checks. */
export const BENDS = BEND_RANGES.map(([a, b]) => ({ from: a * STEP, to: b * STEP, points: LINE.slice(a, b + 1) }));

/** steer is the front wheels' angle (positive = right) and spin how far the wheels have rolled, both in radians. crashSpeed is the speed the car arrived with, kept only for the skid and blast. */
export type RaceState = { s: number; speed: number; steer: number; spin: number; fire: number; crash: number; crashSpeed: number; crashes: number; clock: number };

export const FIRE_START_SPEED = RACE_MAX_SPEED * .82;
export const FIRE_FULL = .98;
export const CRASH_SKID = .55;
export const CRASH_RUNOUT = 64;
export const CRASH_IMPACT = .6;
export const CRASH_RETURN = .3;
export const CRASH_BLINK = 1;
export const CRASH_PAUSE = CRASH_SKID + CRASH_IMPACT + CRASH_RETURN + CRASH_BLINK;
/** Reach the wall at the speed the car arrived with, not a fixed slow animation speed. */
export const raceSkidDuration = (race: RaceState) => race.crashSpeed > 0 ? CRASH_RUNOUT / race.crashSpeed : CRASH_SKID;
export const raceCrashDuration = (race: RaceState) => raceSkidDuration(race) + CRASH_IMPACT + CRASH_RETURN + CRASH_BLINK;
const FIRE_RISE = 5, FIRE_FADE = 4;

/** Show the skid/impact first; blink exactly twice only after returning to the line. */
export const raceCarVisible = (race: RaceState) => race.crash <= 0 || race.crash > CRASH_BLINK || Math.floor((1 - race.crash / CRASH_BLINK) * 4) % 2 === 1;

/** One shared map-space crash trajectory for the car, skid marks and side blast. */
export function raceImpact(race: RaceState) {
  const base = racePose(race.s);
  const side = raceSteer(race.s + 40) >= 0 ? -1 : 1;
  // Momentum carries the car straight ahead along its heading (heading 0 = up) while the line bends away.
  const dx = Math.sin(base.heading) * CRASH_RUNOUT, dy = -Math.cos(base.heading) * CRASH_RUNOUT;
  const skidDuration = raceSkidDuration(race);
  const elapsed = raceCrashDuration(race) - race.crash;
  return { base, side, dx, dy, x: base.x + dx, y: base.y + dy, elapsed,
    skidDuration, impactAge: elapsed - skidDuration };
}

export function raceDisplayPose(race: RaceState) {
  const hit = raceImpact(race);
  if (race.crash <= 0 || race.crash <= CRASH_BLINK) return { ...hit.base, roll: 0, pitch: 0 };
  const skid = Math.min(1, hit.elapsed / hit.skidDuration);
  const back = Math.max(0, Math.min(1, (hit.impactAge - CRASH_IMPACT) / CRASH_RETURN));
  const amount = skid * (1 - back);
  const bounce = hit.impactAge >= 0 ? Math.sin(Math.min(1, hit.impactAge / CRASH_IMPACT) * Math.PI) : 0;
  return { x: hit.base.x + hit.dx * amount, y: hit.base.y + hit.dy * amount,
    heading: hit.base.heading + hit.side * bounce * .2,
    roll: hit.side * bounce * .3, pitch: -bounce * .3 };
}

/** Gas release makes zones safe immediately, independently of the fading visual flame. */
export const fullFireDanger = (race: RaceState, input: RaceInput) => input.gas && !input.brake && race.fire >= FIRE_FULL;

export type RaceInput = { gas: boolean; brake: boolean };

export const createRace = (): RaceState => ({ s: 0, speed: 0, steer: 0, spin: 0, fire: 0, crash: 0, crashSpeed: 0, crashes: 0, clock: 0 });

function pointAt(s: number) {
  const u = (((s % RACE_LENGTH) + RACE_LENGTH) % RACE_LENGTH) / STEP;
  const i = Math.floor(u), f = u - i;
  const a = at(i), b = at(i + 1);
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f };
}

/** Where the car is and which way it points (0 = up the map) after travelling s pixels along the track. */
export function racePose(s: number) {
  // The heading runs from the rear axle to the front axle, so both stay on the line.
  const p = pointAt(s), a = pointAt(s - WHEELBASE / 2), b = pointAt(s + WHEELBASE / 2);
  return { x: p.x, y: p.y, heading: Math.atan2(b.x - a.x, -(b.y - a.y)) };
}

/** The front-wheel angle a real car needs for the bend at s (positive = right), limited to the car's steering lock. */
export function raceSteer(s: number) {
  const span = 24, a = racePose(s - span / 2).heading, b = racePose(s + span / 2).heading;
  const curvature = Math.atan2(Math.sin(b - a), Math.cos(b - a)) / span;
  return Math.max(-MAX_STEER, Math.min(MAX_STEER, Math.atan(WHEELBASE * curvature)));
}

/** The car steers itself along the track: gas speeds it up, the brake stops it, and it coasts down with neither. */
export function stepRace(race: RaceState, input: RaceInput, delta: number) {
  const dt = Math.max(0, Math.min(.05, delta));
  race.clock += dt;
  if (race.crash > 0) {
    const skidTravel = Math.min(dt, Math.max(0, raceImpact(race).skidDuration - raceImpact(race).elapsed)) * race.crashSpeed;
    race.spin = (race.spin + skidTravel / WHEEL_RADIUS) % (Math.PI * 2);
    race.crash = Math.max(0, race.crash - dt);
    race.fire = Math.max(0, race.fire - FIRE_FADE * dt);
    return;
  }
  if (input.brake) race.speed = Math.max(0, race.speed - RACE_BRAKE * dt);
  else if (input.gas) {
    const boosted = race.fire >= FIRE_FULL || (race.fire > 0 && race.speed > RACE_MAX_SPEED);
    const ceiling = boosted ? RACE_BOOST_SPEED : RACE_MAX_SPEED;
    race.speed = race.speed > ceiling ? Math.max(ceiling, race.speed - RACE_DRAG * dt) : Math.min(ceiling, race.speed + (boosted ? BOOST_ACCEL : RACE_ACCEL) * dt);
  }
  else race.speed = Math.max(0, race.speed - RACE_DRAG * dt);
  const target = input.gas && !input.brake ? Math.max(0, Math.min(1, (race.speed - FIRE_START_SPEED) / (RACE_MAX_SPEED - FIRE_START_SPEED))) : 0;
  race.fire += Math.max(-FIRE_FADE * dt, Math.min(FIRE_RISE * dt, target - race.fire));
  // Keep an active boost through the flame's fade, but never carry extreme speed
  // beyond the visible fire. Braking and ordinary coasting still apply normally.
  if (race.fire <= 0) race.speed = Math.min(race.speed, RACE_MAX_SPEED);
  let travelled = race.speed * dt;
  if (fullFireDanger(race, input)) {
    // Sweep across every zone, including lap wrap, so even a long frame cannot skip a dark stretch.
    let hit = Infinity;
    for (const bend of BENDS) for (const lap of [0, RACE_LENGTH]) {
      const from = bend.from + lap, to = bend.to + lap;
      if (race.s <= to && race.s + travelled >= from) hit = Math.min(hit, Math.max(0, from - race.s));
    }
    if (hit <= travelled) {
      travelled = hit;
      // The impact keeps the arriving speed for its own skid and blast, but the car itself is
      // left standing: it only moves again once the player presses the gas.
      race.crashSpeed = race.speed;
      race.speed = 0;
      race.crash = raceCrashDuration(race);
      race.crashes++;
    }
  }
  race.s = (race.s + travelled) % RACE_LENGTH;
  race.spin = (race.spin + travelled / WHEEL_RADIUS) % (Math.PI * 2);
  // The wheels turn in gradually, a little before the bend, like a driver's hands; they hold their angle when the car stands.
  if (travelled > 0) {
    const want = raceSteer(race.s + WHEELBASE / 2), turn = STEER_RATE * dt;
    race.steer += Math.max(-turn, Math.min(turn, want - race.steer));
  }
}
