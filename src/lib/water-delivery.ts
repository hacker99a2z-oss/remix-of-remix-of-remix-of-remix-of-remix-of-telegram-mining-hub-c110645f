// Pure timeline for the pond-to-machine water carrier. Positions are map pixels (feet on the ground);
// distances, speeds and the gait are measured on the ground plane so feet never slide.
type Point = { readonly x: number; readonly y: number };

export const VIEW_ELEVATION = 35 * Math.PI / 180;
const DEPTH = 1 / Math.sin(VIEW_ELEVATION);

export const WATER_ROUTE = [
  { x: 356, y: 397 }, { x: 383, y: 374 }, { x: 395, y: 351 },
  { x: 383, y: 307 }, { x: 390, y: 270 }, { x: 352, y: 265 },
  { x: 343, y: 265 }, { x: 333, y: 259 }, { x: 323, y: 253 }, { x: 313, y: 247 },
] as const;
export const MACHINE_STEPS = WATER_ROUTE.slice(-3);
export const BUCKET_SPOT = { x: 344, y: 400 } as const;
export const INLET = { x: 292, y: 236 } as const;

// Feel constants: joystick-like ramp up, steady walk, ease down before stairs and stops.
export const WALK_SPEED = 24;
export const STAIR_SPEED = 13;
export const ACCELERATION = 22;
export const STRIDE = 26;
const STEP_DT = 1 / 120;

export const FILL_SECONDS = 7.6;
export const POUR_SECONDS = 4.6;

type Path = { points: Point[]; cum: number[]; length: number; stairFrom: number; stairTo: number };
type Profile = { dists: number[]; duration: number };

const ground = (a: Point, b: Point) => Math.hypot(b.x - a.x, (b.y - a.y) * DEPTH);
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const t = clamp01(n); return t * t * (3 - 2 * t); };
const span = (t: number, from: number, to: number) => smooth((t - from) / (to - from));
const angleDelta = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const turn = (a: number, b: number, f: number) => a + angleDelta(a, b) * smooth(f);

function chaikin(points: readonly Point[], rounds: number): Point[] {
  let out: Point[] = [...points];
  for (let r = 0; r < rounds; r++) {
    const first = out[0]; const last = out[out.length - 1];
    if (!first || !last) break;
    const next: Point[] = [first];
    for (let i = 0; i < out.length - 1; i++) {
      const a = out[i]; const b = out[i + 1];
      if (!a || !b) continue;
      next.push({ x: a.x * .75 + b.x * .25, y: a.y * .75 + b.y * .25 }, { x: a.x * .25 + b.x * .75, y: a.y * .25 + b.y * .75 });
    }
    next.push(last);
    out = next;
  }
  return out;
}

function makePath(points: Point[], stairPoints: number, stairsFirst: boolean): Path {
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]; const b = points[i];
    cum.push((cum[i - 1] ?? 0) + (a && b ? ground(a, b) : 0));
  }
  const length = cum[cum.length - 1] ?? 0;
  const edge = stairsFirst ? cum[stairPoints] ?? 0 : cum[points.length - 1 - stairPoints] ?? 0;
  return { points, cum, length, stairFrom: stairsFirst ? 0 : edge, stairTo: stairsFirst ? edge : length };
}

const flatPart = chaikin(WATER_ROUTE.slice(0, WATER_ROUTE.length - 3), 3);
const forwardPath = makePath([...flatPart, ...MACHINE_STEPS], 3, false);
const returnPath = makePath([...forwardPath.points].reverse(), 3, true);
const STAIR_SEGMENT = (forwardPath.stairTo - forwardPath.stairFrom) / 3;

function profile(path: Path): Profile {
  const dists = [0];
  let s = 0; let v = 0; let t = 0;
  while (s < path.length - 1e-4 && t < 120) {
    const onStairs = s >= path.stairFrom - .5 && s <= path.stairTo + .5;
    let target = onStairs ? STAIR_SPEED : WALK_SPEED;
    if (s < path.stairFrom) target = Math.min(target, Math.sqrt(STAIR_SPEED ** 2 + 2 * ACCELERATION * (path.stairFrom - s)));
    target = Math.min(target, Math.sqrt(2 * ACCELERATION * (path.length - s)) + .8);
    v = v < target ? Math.min(target, v + ACCELERATION * STEP_DT) : Math.max(target, v - ACCELERATION * 1.4 * STEP_DT);
    s = Math.min(path.length, s + v * STEP_DT);
    t += STEP_DT;
    dists.push(s);
  }
  return { dists, duration: t };
}
const forwardProfile = profile(forwardPath);
const returnProfile = profile(returnPath);
export const WALK_SECONDS = forwardProfile.duration;
export const RETURN_SECONDS = returnProfile.duration;
export const CYCLE_SECONDS = FILL_SECONDS + WALK_SECONDS + POUR_SECONDS + RETURN_SECONDS;

function distanceAt(p: Profile, t: number) {
  const f = Math.max(0, t) / STEP_DT; const i = Math.min(p.dists.length - 1, Math.floor(f));
  const a = p.dists[i] ?? 0; const b = p.dists[Math.min(p.dists.length - 1, i + 1)] ?? a;
  return a + (b - a) * (f - i);
}

function pointAt(path: Path, distance: number): Point {
  const s = Math.max(0, Math.min(path.length, distance));
  for (let i = 1; i < path.points.length; i++) {
    const end = path.cum[i] ?? 0;
    if (s <= end || i === path.points.length - 1) {
      const start = path.cum[i - 1] ?? 0; const a = path.points[i - 1]; const b = path.points[i];
      if (!a || !b) break;
      const f = end > start ? (s - start) / (end - start) : 0;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
  }
  return path.points[0] ?? WATER_ROUTE[0];
}

function headingAt(path: Path, s: number) {
  const from = Math.max(0, Math.min(path.length - 6, s - 3));
  const a = pointAt(path, from); const b = pointAt(path, from + 6);
  return Math.atan2(b.y - a.y, b.x - a.x);
}

// Lead foot lands at every multiple of pi; one stair = one footstep (step-over-step, like normal walking).
function gaitAt(path: Path, s: number, stairsFirst: boolean) {
  const flatLength = path.length - (path.stairTo - path.stairFrom);
  const cycles = Math.max(1, Math.round(flatLength / STRIDE));
  if (!stairsFirst) {
    if (s <= path.stairFrom) return { phi: s / path.stairFrom * cycles * Math.PI * 2, step: 0 };
    const k = (s - path.stairFrom) / STAIR_SEGMENT;
    return { phi: cycles * Math.PI * 2 + k * Math.PI, step: Math.min(3, Math.floor(k) + 1) };
  }
  if (s <= path.stairTo) { const k = s / STAIR_SEGMENT; return { phi: k * Math.PI, step: Math.min(3, Math.floor(k) + 1) }; }
  return { phi: 3 * Math.PI + (s - path.stairTo) / flatLength * cycles * Math.PI * 2, step: 0 };
}

const ARRIVE_POND = headingAt(returnPath, returnPath.length);
const FACE_BUCKET = Math.atan2(BUCKET_SPOT.y - WATER_ROUTE[0].y, BUCKET_SPOT.x - WATER_ROUTE[0].x);
const LEAVE_POND = headingAt(forwardPath, 0);
const ARRIVE_TOP = headingAt(forwardPath, forwardPath.length);
const TOP = WATER_ROUTE[WATER_ROUTE.length - 1]!;
const FACE_INLET = Math.atan2(INLET.y - TOP.y, INLET.x - TOP.x);
const LEAVE_TOP = headingAt(returnPath, 0);

export type DeliveryPhase = 'filling' | 'carrying' | 'pouring' | 'returning';
export type DeliveryAction = 'turning' | 'placing' | 'filling' | 'lifting' | 'standing' | 'walking' | 'stepping' | 'raising' | 'pouring' | 'lowering';
export type DeliveryState = ReturnType<typeof deliveryAt>;

export function deliveryAt(seconds: number) {
  const time = ((seconds % CYCLE_SECONDS) + CYCLE_SECONDS) % CYCLE_SECONDS;
  let phase: DeliveryPhase; let local: number;
  if (time < FILL_SECONDS) { phase = 'filling'; local = time; }
  else if (time < FILL_SECONDS + WALK_SECONDS) { phase = 'carrying'; local = time - FILL_SECONDS; }
  else if (time < FILL_SECONDS + WALK_SECONDS + POUR_SECONDS) { phase = 'pouring'; local = time - FILL_SECONDS - WALK_SECONDS; }
  else { phase = 'returning'; local = time - FILL_SECONDS - WALK_SECONDS - POUR_SECONDS; }

  let position: Point = WATER_ROUTE[0];
  let heading = FACE_BUCKET; let action: DeliveryAction = 'standing';
  let phi = 0; let stride = 0; let step = 0; let speed = 0;
  let stairs = 0;
  let crouch = 0; let groundBlend = 0; let raise = 0; let tilt = 0; let waterLevel = 0;

  if (phase === 'carrying' || phase === 'returning') {
    const path = phase === 'carrying' ? forwardPath : returnPath;
    const table = phase === 'carrying' ? forwardProfile : returnProfile;
    const s = distanceAt(table, local);
    position = pointAt(path, s);
    heading = headingAt(path, s);
    const gait = gaitAt(path, s, phase === 'returning');
    phi = gait.phi; step = gait.step;
    stairs = smooth((s - path.stairFrom + 5) / 5) * (1 - smooth((s - path.stairTo) / 5));
    const before = Math.max(0, local - .05);
    const after = Math.min(table.duration, local + .05);
    const measured = after > before ? (distanceAt(table, after) - distanceAt(table, before)) / (after - before) / WALK_SPEED : 0;
    speed = measured * smooth(Math.min(s, path.length - s) / 2);
    stride = clamp01(speed * 1.6);
    action = step ? 'stepping' : 'walking';
    waterLevel = phase === 'carrying' ? 1 : 0;
  } else if (phase === 'filling') {
    const t = local;
    crouch = span(t, .7, 1.1) - span(t, 1.1, 1.5) + span(t, 4.8, 5.2) - span(t, 5.2, 5.7);
    groundBlend = span(t, .75, 1.1) - span(t, 5.2, 5.5);
    waterLevel = span(t, 1.5, 4.8);
    if (t < .7) { action = 'turning'; heading = turn(ARRIVE_POND, FACE_BUCKET, t / .7); phi = smooth(t / .7) * Math.PI; stride = .35 * Math.sin(Math.PI * t / .7); }
    else if (t < 1.5) action = 'placing';
    else if (t < 4.8) action = 'filling';
    else if (t < 5.7) action = 'lifting';
    else if (t < 6.4) action = 'standing';
    else { const f = (t - 6.4) / 1.2; action = 'turning'; heading = turn(FACE_BUCKET, LEAVE_POND, f); phi = smooth(f) * Math.PI; stride = .4 * Math.sin(Math.PI * clamp01(f)); }
    if (t >= .7 && t < 6.4) heading = FACE_BUCKET;
  } else {
    const t = local;
    position = TOP;
    raise = span(t, .5, 1.1) - span(t, 3.1, 3.6);
    tilt = span(t, 1.1, 1.6) - span(t, 3, 3.4);
    waterLevel = 1 - span(t, 1.3, 3);
    if (t < .5) { action = 'turning'; heading = turn(ARRIVE_TOP, FACE_INLET, t / .5); phi = smooth(t / .5) * Math.PI; stride = .3 * Math.sin(Math.PI * t / .5); }
    else if (t < 1.1) { action = 'raising'; heading = FACE_INLET; }
    else if (t < 3) { action = 'pouring'; heading = FACE_INLET; }
    else if (t < 3.6) { action = 'lowering'; heading = FACE_INLET; }
    else { const f = (t - 3.6) / 1; action = 'turning'; heading = turn(FACE_INLET, LEAVE_TOP, f); phi = smooth(f) * 2 * Math.PI; stride = .4 * Math.sin(Math.PI * clamp01(f)); }
  }

  const leadFoot: 'left' | 'right' = Math.floor(phi / Math.PI) % 2 === 0 ? 'left' : 'right';
  return {
    x: Math.round(position.x * 100) / 100, y: Math.round(position.y * 100) / 100,
    phase, action, heading, phi, stride, speed, step, leadFoot, crouch, groundBlend, raise, tilt, waterLevel,
    stairs: phase === 'pouring' ? 0 : stairs,
    bucketFull: waterLevel >= .99,
    onSteps: step > 0 || phase === 'pouring',
    tapRunning: action === 'filling',
    pourRunning: phase === 'pouring' && tilt > .6 && waterLevel > .01,
  };
}
