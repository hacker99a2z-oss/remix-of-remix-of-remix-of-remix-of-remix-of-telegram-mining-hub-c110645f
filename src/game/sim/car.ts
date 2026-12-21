import track from './track-mask.json';
import { boundaryNormal } from './track-boundary';

// Pure F1 car physics in native map pixels. heading 0 points up the map (−y);
// a positive steer turns the front wheels and the car to screen-right.
export type CarInput = { steer: number; throttle: number };
export type CarState = {
  x: number; y: number; heading: number; speed: number;
  steer: number; wheelSpin: number; roll: number; pitch: number;
  contact: { x: number; y: number; direction: number; impactSpeed: number; steep: boolean } | null;
};

export const CAR_START = { x: 671, y: 620 };
export const MAX_SPEED = 340;
export const MAX_REVERSE = 90;
export const ACCEL = 260;
export const BRAKE = 520;
export const DRAG = 120;
export const WHEELBASE = 37;
export const MAX_STEER = 0.55;
export const STEER_RATE = 3.2;
// One size factor for the whole car: the model, its tyres and the footprint the track is
// checked against all shrink together, so the tyres reach the kerb's outer edge on both sides.
export const CAR_SCALE = .78;
export const WHEEL_RADIUS = 5.6 * CAR_SCALE;

// Car footprint (map px) checked against the track: asphalt plus the red/white kerbs,
// eroded 1px so the body stops just before where the kerb meets the fence.
export const CAR_HALF_LENGTH = 30 * CAR_SCALE;
export const CAR_HALF_WIDTH = 16 * CAR_SCALE;

export function isOnTrack(x: number, y: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const px = Math.round(x);
  return (track as number[][][])[Math.round(y)]?.some(([l, r]) => l !== undefined && r !== undefined && px >= l && px <= r) ?? false;
}

export function carFits(x: number, y: number, heading: number): boolean {
  const fx = Math.sin(heading), fy = -Math.cos(heading);
  for (const [a, b] of FOOTPRINT) {
    const along = a * CAR_HALF_LENGTH, side = b * CAR_HALF_WIDTH;
    if (!isOnTrack(x + fx * along - fy * side, y + fy * along + fx * side)) return false;
  }
  return true;
}

// Below this angle between car and kerb the car scrapes along it; at or above it the nose
// is pushed round until it faces the kerb square-on and stops, so the driver must reverse.
export const SCRAPE_ANGLE = 70 * Math.PI / 180;
export const SCRAPE_RETENTION = .9;

export function contactAngle(heading: number, normal: { x: number; y: number }) {
  return Math.asin(clamp(Math.abs(Math.sin(heading) * normal.x - Math.cos(heading) * normal.y), 0, 1));
}

export function isSteepContact(angle: number) { return angle >= SCRAPE_ANGLE - 1e-10; }

const FOOTPRINT = [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Outward unit normal of the kerb wall the car would touch at this pose, or null. */
export function wallNormal(x: number, y: number, heading: number): { x: number; y: number } | null {
  const fx = Math.sin(heading), fy = -Math.cos(heading);
  let cx = 0, cy = 0, hits = 0;
  for (const [a, b] of FOOTPRINT) {
    const px = x + fx * a * CAR_HALF_LENGTH - fy * b * CAR_HALF_WIDTH;
    const py = y + fy * a * CAR_HALF_LENGTH + fx * b * CAR_HALF_WIDTH;
    if (!isOnTrack(px, py)) { cx += px; cy += py; hits++; }
  }
  if (!hits) return null;
  cx /= hits; cy /= hits;
  // The kerb's true direction: which side of the contact point is off the track.
  let sx = 0, sy = 0;
  for (let dy = -10; dy <= 10; dy += 2) for (let dx = -10; dx <= 10; dx += 2) {
    if (dx * dx + dy * dy <= 100 && !isOnTrack(cx + dx, cy + dy)) { sx += dx; sy += dy; }
  }
  const len = Math.hypot(sx, sy);
  return boundaryNormal(cx, cy, len > 0 ? { x: sx / len, y: sy / len } : { x: cx - x, y: cy - y });
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const headingOf = (x: number, y: number) => Math.atan2(x, -y);

// Project the whole rotated footprint inward, not just its centre or front wheels.
function fitAlongWall(car: CarState, x: number, y: number, heading: number, n: { x: number; y: number }) {
  for (let push = 0; push <= 12; push += .5) {
    const px = x - n.x * push, py = y - n.y * push;
    if (carFits(px, py, heading)) { car.x = px; car.y = py; car.heading = heading; return true; }
  }
  return false;
}

function hitWall(car: CarState, nx: number, ny: number, heading: number, dt: number) {
  const n = car.contact?.steep ? car.contact : wallNormal(nx, ny, heading);
  const dir = car.contact?.steep ? car.contact.direction : Math.sign(car.speed) || 1;
  const vx = Math.sin(heading) * dir, vy = -Math.cos(heading) * dir;
  if (!n) { car.speed = 0; return; }
  const into = vx * n.x + vy * n.y;
  const angle = contactAngle(heading, n);
  if (!car.contact?.steep && !isSteepContact(angle)) {
    // A glancing touch loses only a little speed, then aligns with the local kerb.
    let tx = vx - into * n.x, ty = vy - into * n.y;
    const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const target = headingOf(tx * dir, ty * dir);
    const turn = clamp(wrap(target - car.heading), -3.5 * dt, 3.5 * dt);
    const h = car.heading + turn;
    if (!car.contact) car.speed *= SCRAPE_RETENTION;
    car.speed = approach(car.speed, 0, 45 * Math.max(0, Math.abs(into) - .03) * dt);
    car.contact = { ...n, direction: dir, impactSpeed: Math.abs(car.speed), steep: false };
    const step = Math.abs(car.speed) * dt;
    const px = car.x + tx * step, py = car.y + ty * step;
    if (!fitAlongWall(car, px, py, h, n)) {
      fitAlongWall(car, car.x, car.y, h, n);
    }
    return;
  }
  // Steep hit: momentum swings the car until it faces the kerb square-on, then it stops.
  const target = headingOf(n.x * dir, n.y * dir);
  car.contact ??= { ...n, direction: dir, impactSpeed: Math.abs(car.speed), steep: true };
  car.contact.steep = true;
  const diff = wrap(target - car.heading);
  const rate = Math.max(.5, car.contact.impactSpeed / WHEELBASE) * dt;
  const h = car.heading + clamp(diff, -rate, rate);
  fitAlongWall(car, car.x, car.y, h, n);
  car.speed = Math.abs(diff) <= .01 ? 0 : approach(car.speed, 0, Math.max(250, car.contact.impactSpeed / .3) * dt);
}

export function createCar(): CarState {
  return { ...CAR_START, heading: 0, speed: 0, steer: 0, wheelSpin: 0, roll: 0, pitch: 0, contact: null };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const approach = (v: number, target: number, step: number) =>
  v < target ? Math.min(target, v + step) : Math.max(target, v - step);

export function stepCar(car: CarState, input: CarInput, delta: number) {
  const dt = clamp(delta, 0, 0.05);
  const steerIn = clamp(input.steer, -1, 1);
  const throttle = clamp(input.throttle, -1, 1);
  // Front wheels turn gradually toward the requested angle, like a real rack.
  car.steer = approach(car.steer, steerIn * MAX_STEER, STEER_RATE * dt);

  const before = car.speed;
  if (car.contact?.steep && throttle * car.contact.direction < 0) { car.contact = null; car.speed = 0; }
  if (throttle > 0) {
    car.speed += (car.speed < 0 ? BRAKE : ACCEL * (1 - Math.max(0, car.speed) / MAX_SPEED * .6)) * throttle * dt;
  } else if (throttle < 0) {
    car.speed += (car.speed > 0 ? BRAKE : ACCEL * .5) * throttle * dt;
  } else {
    car.speed = approach(car.speed, 0, DRAG * dt);
  }
  car.speed = clamp(car.speed, -MAX_REVERSE, MAX_SPEED);

  // Rear-axle bicycle integration keeps the rear tyres following their rolling direction.
  // Swept microsteps prevent a fast car jumping through a thin or curved kerb.
  const steps = Math.max(1, Math.ceil(Math.abs(car.speed) * dt / 2));
  const sub = dt / steps;
  for (let i = 0; i < steps; i++) {
    const oldX = car.x, oldY = car.y, oldHeading = car.heading;
    const heading = oldHeading + (car.speed / WHEELBASE) * Math.tan(car.steer) * sub;
    const nx = car.x + Math.sin(oldHeading) * car.speed * sub + (Math.sin(heading) - Math.sin(oldHeading)) * WHEELBASE / 2;
    const ny = car.y - Math.cos(oldHeading) * car.speed * sub - (Math.cos(heading) - Math.cos(oldHeading)) * WHEELBASE / 2;
    if (car.contact?.steep) hitWall(car, nx, ny, heading, sub);
    else if (carFits(nx, ny, heading)) {
      car.x = nx; car.y = ny; car.heading = heading;
      // Contact hysteresis prevents every raster stair-step counting as a new impact.
      const n = car.contact;
      if (n && carFits(nx + n.x * 3, ny + n.y * 3, heading)) car.contact = null;
    } else hitWall(car, nx, ny, heading, sub);
    const travelled = (car.x - oldX) * Math.sin(oldHeading) - (car.y - oldY) * Math.cos(oldHeading);
    car.wheelSpin = (car.wheelSpin + travelled / WHEEL_RADIUS) % (Math.PI * 2);
  }

  const lateral = (car.speed * car.speed / WHEELBASE) * Math.tan(car.steer);
  car.roll = approach(car.roll, clamp(lateral / 9000, -.07, .07), .4 * dt);
  const accel = dt > 0 ? (car.speed - before) / dt : 0;
  car.pitch = approach(car.pitch, clamp(-accel / 9000, -.04, .04), .3 * dt);
}
