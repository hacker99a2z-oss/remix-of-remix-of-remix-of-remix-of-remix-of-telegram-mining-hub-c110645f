import { CAR_SCALE } from './car';
import { RACE_MAX_SPEED } from './race';

// Tyre smoke thrown up by hard braking, in native map pixels. Pure: the renderer only draws these puffs.
export type Puff = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number };
export type Smoke = { puffs: Puff[]; owed: number; wheel: number };
export type SmokeCar = { x: number; y: number; heading: number; speed: number };

/** Below this speed the tyres no longer smoke. */
export const SMOKE_MIN_SPEED = 60;
export const SMOKE_MAX_PUFFS = 240;
// Wheel centres from the car's middle: along the car and across it. The map is seen from 62° up, so depth is squeezed.
const AXLE = 20 * CAR_SCALE, TRACK = 11 * CAR_SCALE, TILT = Math.sin(62 * Math.PI / 180);
const FULL_SPEED = RACE_MAX_SPEED;

export const createSmoke = (): Smoke => ({ puffs: [], owed: 0, wheel: 0 });

/** Where the four tyres touch the road (heading 0 = up the map). */
export function wheelPoints(car: SmokeCar): [number, number][] {
  const fx = Math.sin(car.heading), fy = -Math.cos(car.heading), rx = -fy, ry = fx;
  const points: [number, number][] = [];
  for (const along of [AXLE, -AXLE]) for (const side of [-1, 1]) {
    points.push([car.x + fx * along + rx * side * TRACK, car.y + (fy * along + ry * side * TRACK) * TILT]);
  }
  return points;
}

/** How big and how see-through a puff is now: it swells and thins out as it ages. */
export function puffLook(p: Puff) {
  const t = Math.min(1, p.age / p.life);
  return { radius: p.size * (1 + 3.4 * t), alpha: .5 * Math.min(1, t * 10) * (1 - t) ** 1.4 };
}

/** Ages the smoke and, while a moving car brakes, adds new puffs at its tyres: the faster the car, the thicker the smoke. */
export function stepSmoke(smoke: Smoke, car: SmokeCar, braking: boolean, delta: number, rand: () => number = Math.random) {
  const dt = Math.max(0, Math.min(.05, delta));
  const slow = Math.exp(-3 * dt);
  let kept = 0;
  for (const p of smoke.puffs) {
    p.age += dt;
    if (p.age >= p.life) continue;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= slow; p.vy = p.vy * slow - 5 * dt; // drifts to a rest and rises a little
    smoke.puffs[kept++] = p;
  }
  smoke.puffs.length = kept;
  if (!braking || car.speed <= SMOKE_MIN_SPEED) { smoke.owed = 0; return; }
  const fx = Math.sin(car.heading), fy = -Math.cos(car.heading), wheels = wheelPoints(car);
  smoke.owed += (50 + 130 * Math.min(1, car.speed / FULL_SPEED)) * dt;
  while (smoke.owed >= 1) {
    smoke.owed -= 1;
    const w = wheels[smoke.wheel++ % wheels.length] ?? [car.x, car.y];
    const carry = car.speed * (.16 + rand() * .1);
    smoke.puffs.push({
      x: w[0] + (rand() - .5) * 4, y: w[1] + (rand() - .5) * 4,
      vx: fx * carry + (rand() - .5) * 26, vy: fy * carry * TILT + (rand() - .5) * 26,
      age: 0, life: .6 + rand() * .7, size: 4 + rand() * 4,
    });
    if (smoke.puffs.length > SMOKE_MAX_PUFFS) smoke.puffs.shift();
  }
}
