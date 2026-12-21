import { describe, expect, it } from 'vitest';
import { createRace, stepRace, racePose, RACE_MAX_SPEED } from './race';
import { createSmoke, stepSmoke, wheelPoints, puffLook, SMOKE_MAX_PUFFS } from './tyre-smoke';

const rand = () => .5;

describe('braking', () => {
  it('slows the car down over about a second instead of stopping it at once', () => {
    const race = createRace();
    race.speed = RACE_MAX_SPEED; // isolate braking from the new full-fire zone collisions
    expect(race.speed).toBe(RACE_MAX_SPEED);
    let seconds = 0, travelled = 0;
    while (race.speed > 0 && seconds < 5) { stepRace(race, { gas: false, brake: true }, 1 / 60); seconds += 1 / 60; travelled += race.speed / 60; }
    expect(seconds).toBeGreaterThan(.9);
    expect(seconds).toBeLessThan(1.4);
    expect(travelled).toBeGreaterThan(200); // slower top speed retains about one second of braking travel
    expect(travelled).toBeLessThan(230);
  });
});

describe('tyre smoke', () => {
  const car = { x: 700, y: 600, heading: 0, speed: 800 };

  it('comes from the four tyres only while a moving car brakes', () => {
    const smoke = createSmoke();
    for (let i = 0; i < 60; i++) stepSmoke(smoke, car, false, 1 / 60, rand);
    expect(smoke.puffs).toHaveLength(0); // driving without the brake
    stepSmoke(smoke, { ...car, speed: 0 }, true, 1 / 60, rand);
    expect(smoke.puffs).toHaveLength(0); // brake held on a standing car
    for (let i = 0; i < 4; i++) stepSmoke(smoke, car, true, 1 / 60, rand);
    expect(smoke.puffs.length).toBeGreaterThanOrEqual(4);
    const wheels = wheelPoints(car);
    for (const p of smoke.puffs) {
      expect(Math.min(...wheels.map(w => Math.hypot(w[0] - p.x, w[1] - p.y)))).toBeLessThan(8);
    }
  });

  it('is thicker at high speed than at low speed', () => {
    const fast = createSmoke(), slow = createSmoke();
    for (let i = 0; i < 30; i++) { stepSmoke(fast, car, true, 1 / 60, rand); stepSmoke(slow, { ...car, speed: 100 }, true, 1 / 60, rand); }
    expect(fast.puffs.length).toBeGreaterThan(slow.puffs.length * 1.5);
  });

  it('swells, thins out and is gone soon after the brake is released', () => {
    const smoke = createSmoke();
    for (let i = 0; i < 6; i++) stepSmoke(smoke, car, true, 1 / 60, rand);
    const puff = smoke.puffs[0]!;
    const young = puffLook({ ...puff, age: puff.life * .2 }), old = puffLook({ ...puff, age: puff.life * .9 });
    expect(old.radius).toBeGreaterThan(young.radius);
    expect(old.alpha).toBeLessThan(young.alpha);
    for (let i = 0; i < 120; i++) stepSmoke(smoke, car, false, 1 / 60, rand);
    expect(smoke.puffs).toHaveLength(0);
  });

  it('never piles up without limit and follows the car round a bend', () => {
    const smoke = createSmoke();
    for (let i = 0; i < 600; i++) stepSmoke(smoke, car, true, 1 / 60);
    expect(smoke.puffs.length).toBeLessThanOrEqual(SMOKE_MAX_PUFFS);
    const turned = { ...car, ...racePose(900) };
    const wheels = wheelPoints(turned);
    for (const w of wheels) expect(Math.hypot(w[0] - turned.x, w[1] - turned.y)).toBeLessThan(22);
  });
});
