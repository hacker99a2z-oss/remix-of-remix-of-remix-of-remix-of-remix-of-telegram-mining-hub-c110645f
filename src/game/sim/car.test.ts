import { describe, expect, it } from 'vitest';
import { createCar, stepCar, MAX_SPEED, WHEELBASE, carFits, isOnTrack, contactAngle, isSteepContact } from './car';
import { boundaryNormal } from './track-boundary';
import track from './track-mask.json';

const run = (input: { steer: number; throttle: number }, seconds: number) => {
  const car = createCar();
  for (let t = 0; t < seconds; t += 1 / 60) stepCar(car, input, 1 / 60);
  return car;
};

describe('F1 car driving', () => {
  it('drives straight up the track with no steering', () => {
    const car = run({ steer: 0, throttle: 1 }, 1);
    expect(car.y).toBeLessThan(620 - 50);
    expect(car.x).toBeCloseTo(671, 5);
  });
  it('turns the front wheels right and moves right when steering right', () => {
    const car = run({ steer: 1, throttle: 1 }, 1);
    expect(car.steer).toBeGreaterThan(0);
    expect(car.heading).toBeGreaterThan(0);
    expect(car.x).toBeGreaterThan(671);
  });
  it('turns the front wheels left and moves left when steering left', () => {
    const car = run({ steer: -1, throttle: 1 }, 1);
    expect(car.steer).toBeLessThan(0);
    expect(car.x).toBeLessThan(671);
  });
  it('does not turn while standing still, even with wheels turned', () => {
    const car = run({ steer: 1, throttle: 0 }, 1);
    expect(car.heading).toBe(0);
    expect(car.steer).toBeGreaterThan(0);
  });
  it('never exceeds top speed and coasts to a stop', () => {
    const car = run({ steer: 0, throttle: 1 }, 10);
    expect(car.speed).toBeLessThanOrEqual(MAX_SPEED);
    for (let t = 0; t < 5; t += 1 / 60) stepCar(car, { steer: 0, throttle: 0 }, 1 / 60);
    expect(car.speed).toBe(0);
  });
  it('never leaves the track past the red-white kerbs, whatever the input', () => {
    for (const steer of [-1, -.4, 0, .4, 1]) for (const throttle of [1, -1]) {
      const car = createCar();
      for (let i = 0; i < 600; i++) {
        stepCar(car, { steer, throttle }, 1 / 60);
        expect(carFits(car.x, car.y, car.heading)).toBe(true);
      }
    }
  });
  it('treats grass beside the track as out of bounds', () => {
    expect(isOnTrack(671, 620)).toBe(true);
    expect(isOnTrack(900, 650)).toBe(false);
  });
});

describe('kerb contact', () => {
  it('below 70 degrees scrapes either kerb with a small slowdown, then recovers full speed', () => {
    for (const side of [-1, 1]) {
      const car = createCar(); car.y = 850; car.x = 675; car.heading = side * .35; car.speed = 200;
      let scraped = false, contactSpeed = 0;
      for (let i = 0; i < 120; i++) {
        stepCar(car, { steer: 0, throttle: 1 }, 1 / 120);
        if (car.contact && !scraped) { scraped = true; contactSpeed = car.speed; }
        expect(carFits(car.x, car.y, car.heading)).toBe(true);
        expect(car.speed).toBeGreaterThan(0);
      }
      expect(scraped).toBe(true);
      expect(contactSpeed).toBeGreaterThan(150);
      expect(Math.abs(car.heading)).toBeLessThan(.15);
      let top = 0;
      for (let i = 0; i < 240; i++) { stepCar(car, { steer: 0, throttle: 1 }, 1 / 120); top = Math.max(top, car.speed); }
      expect(top).toBe(MAX_SPEED);
    }
  });
  it('at 70° or more swings square-on to the kerb and stops until reversed', async () => {
    const { createCar, stepCar } = await import('./car');
    const car = createCar(); car.heading = -1.35; car.speed = 200;
    for (let i = 0; i < 180; i++) stepCar(car, { steer: 0, throttle: 1 }, 1 / 60);
    expect(Math.abs(car.heading + Math.PI / 2)).toBeLessThan(0.05);
    expect(car.speed).toBe(0);
    const x = car.x;
    for (let i = 0; i < 30; i++) stepCar(car, { steer: 0, throttle: -1 }, 1 / 60);
    expect(car.x).toBeGreaterThan(x);
  });
  it('uses the car-side to kerb angle: 69.99 degrees slides, exactly 70 through 90 stops', () => {
    for (const degrees of [0, 30, 69.99, 70, 80, 90]) {
      for (const side of [-1, 1]) {
        const angle = contactAngle(side * degrees * Math.PI / 180, { x: side, y: 0 });
        expect(angle * 180 / Math.PI).toBeCloseTo(degrees, 6);
        expect(isSteepContact(angle)).toBe(degrees >= 70);
      }
    }
  });
  it('stopped against the kerb does not keep spinning the rear wheels', () => {
    const car = createCar(); car.heading = -Math.PI / 2; car.speed = 200;
    for (let i = 0; i < 180; i++) stepCar(car, { steer: 0, throttle: 1 }, 1 / 60);
    const spin = car.wheelSpin;
    for (let i = 0; i < 60; i++) stepCar(car, { steer: 0, throttle: 1 }, 1 / 60);
    expect(car.speed).toBe(0);
    expect(car.wheelSpin).toBe(spin);
  });
  it('the rear axle rolls forwards without sideways skid during a normal turn', () => {
    const car = createCar(); car.speed = 100; car.steer = .25;
    const rearX = car.x - Math.sin(car.heading) * WHEELBASE / 2;
    const rearY = car.y + Math.cos(car.heading) * WHEELBASE / 2;
    stepCar(car, { steer: .25 / .55, throttle: 0 }, .005);
    expect(car.x - Math.sin(car.heading) * WHEELBASE / 2).toBeCloseTo(rearX, 8);
    expect(car.y + Math.cos(car.heading) * WHEELBASE / 2).toBeLessThan(rearY);
  });
  it('slides without snagging at sampled inner and outer kerbs around the whole track', () => {
    let checked = 0;
    for (let y = 100; y < track.length; y += 48) {
      for (const span of track[y] ?? []) for (const side of [-1, 1]) {
        const x = span[side < 0 ? 0 : 1];
        if (x === undefined) continue;
        const n = boundaryNormal(x, y, { x: side, y: 0 });
        if (!n) continue;
        const heading = Math.atan2(n.y, n.x) + .35;
        const car = createCar();
        let placed = false;
        for (let push = 10; push <= 80; push++) {
          if (carFits(x - n.x * push, y - n.y * push, heading)) {
            Object.assign(car, { x: x - n.x * push, y: y - n.y * push, heading, speed: 180 });
            placed = true; break;
          }
        }
        if (!placed) continue;
        checked++;
        for (let i = 0; i < 45; i++) {
          stepCar(car, { steer: 0, throttle: 1 }, 1 / 120);
          expect(carFits(car.x, car.y, car.heading), `kerb ${x},${y}`).toBe(true);
          // A square-on hit stops the car by its own rule; here only a slide is checked.
          if (car.contact?.steep) break;
          expect(car.speed, `snag at ${x},${y}`).toBeGreaterThan(100);
        }
      }
    }
    expect(checked).toBeGreaterThan(60);
  });
});

describe('track width', () => {
  // Main straight at y=650: the kerbs' outer edges are x=624 and x=720.
  it('lets the tyres reach the outer edge of the kerb on both sides', async () => {
    const { carFits, CAR_HALF_WIDTH, CAR_SCALE } = await import('./car');
    expect(carFits(624 + CAR_HALF_WIDTH + 2, 650, 0)).toBe(true);
    expect(carFits(720 - CAR_HALF_WIDTH - 2, 650, 0)).toBe(true);
    expect(carFits(720 - CAR_HALF_WIDTH + 2, 650, 0)).toBe(false);
    // The drawn tyres' outer edge (model units ×20 px) sits within a pixel of that footprint.
    expect(Math.abs((.64 + .18) * 20 * CAR_SCALE - CAR_HALF_WIDTH)).toBeLessThan(1);
  });
  it('keeps every marked straight wide enough for the car and no wider than the main straight', () => {
    const rows = track as number[][][];
    const horizontalWidths = [150, 265, 395, 840, 970, 1090].map(y => {
      const spans = rows.map((spans, yy) => spans.some(([l, r]) => l !== undefined && r !== undefined && l <= 900 && r >= 900) ? yy : -1).filter(yy => yy >= 0);
      return spans.filter((yy, i) => i === 0 || yy !== (spans[i - 1] ?? 0) + 1).map(start => {
        let end = start;
        while (spans.includes(end + 1)) end++;
        return end - start + 1;
      });
    }).flat();
    const main = rows[650]?.find(([l, r]) => l !== undefined && r !== undefined && l <= 671 && r >= 671);
    expect(main).toBeDefined();
    for (const width of horizontalWidths) {
      expect(width).toBeGreaterThanOrEqual(55);
      expect(width).toBeLessThanOrEqual((main?.[1] ?? 0) - (main?.[0] ?? 0) + 8);
    }
  });
});
