import { describe, expect, it } from 'vitest';
import { CYCLE_SECONDS, deliveryAt, FILL_SECONDS, POUR_SECONDS, WALK_SECONDS, WATER_ROUTE, MACHINE_STEPS } from '@/lib/water-delivery';

const walkStart = FILL_SECONDS;
const walkEnd = FILL_SECONDS + WALK_SECONDS;
const angle = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));

describe('Pond water delivery', () => {
  it('fills the bucket at the pond tap, with no gate in the way', () => {
    const state = deliveryAt(3);
    expect(state).toMatchObject({ phase: 'filling', action: 'filling', x: 356, y: 397, tapRunning: true });
    expect(state).not.toHaveProperty('gateOpen');
  });
  it('carries water along the road rather than cutting across the pond', () => {
    const state = deliveryAt(walkStart + WALK_SECONDS / 2);
    expect(state.phase).toBe('carrying');
    expect(state.x).toBeGreaterThanOrEqual(370);
    expect(state.y).toBeLessThan(330);
    expect(state.y).toBeGreaterThan(265);
  });
  it('pours only at the machine inlet at the top of the steps', () => {
    expect(deliveryAt(walkEnd + 2)).toMatchObject({ phase: 'pouring', action: 'pouring', x: 313, y: 247, onSteps: true, pourRunning: true });
    expect(deliveryAt(walkEnd + .3).pourRunning).toBe(false);
  });
  it('returns with the empty bucket and repeats at the pond', () => {
    expect(deliveryAt(walkEnd + POUR_SECONDS + 1)).toMatchObject({ phase: 'returning', bucketFull: false, waterLevel: 0 });
    expect(deliveryAt(CYCLE_SECONDS)).toMatchObject({ phase: 'filling', ...WATER_ROUTE[0] });
  });
  it('climbs exactly three steps on the machine approach', () => {
    expect(MACHINE_STEPS).toEqual([{ x: 333, y: 259 }, { x: 323, y: 253 }, { x: 313, y: 247 }]);
    expect(deliveryAt(walkEnd - .2).onSteps).toBe(true);
  });
  it('puts the bucket down before the tap fills it and lifts it only after it is full', () => {
    expect(deliveryAt(1.3)).toMatchObject({ action: 'placing', tapRunning: false, waterLevel: 0 });
    expect(deliveryAt(1.2).groundBlend).toBe(1);
    expect(deliveryAt(3.15).waterLevel).toBeCloseTo(.5, 1);
    expect(deliveryAt(5.25)).toMatchObject({ action: 'lifting', tapRunning: false, waterLevel: 1 });
    expect(deliveryAt(6)).toMatchObject({ action: 'standing', groundBlend: 0, crouch: 0, bucketFull: true });
  });
  it('steps up the stairs one foot after the other, like normal walking', () => {
    const lead = new Map<number, string>();
    for (let t = walkStart; t < walkEnd; t += 1 / 60) {
      const s = deliveryAt(t);
      if (s.step && !lead.has(s.step)) lead.set(s.step, s.leadFoot);
    }
    expect([...lead.entries()]).toEqual([[1, 'left'], [2, 'right'], [3, 'left']]);
  });
  it('moves like a joystick: no frame-to-frame jumps in position, speed or facing', () => {
    let prev = deliveryAt(0);
    for (let t = 1 / 60; t < CYCLE_SECONDS; t += 1 / 60) {
      const s = deliveryAt(t);
      expect(Math.hypot(s.x - prev.x, s.y - prev.y)).toBeLessThan(.6);
      expect(Math.abs(s.speed - prev.speed)).toBeLessThan(.05);
      expect(angle(prev.heading, s.heading)).toBeLessThan(.12);
      prev = s;
    }
  });
  it('eases in from a stop and back to a stop at each end of the road', () => {
    expect(deliveryAt(walkStart + .05).speed).toBeLessThan(.15);
    expect(deliveryAt(walkStart + WALK_SECONDS / 3).speed).toBeGreaterThan(.9);
    expect(deliveryAt(walkEnd - .05).speed).toBeLessThan(.25);
  });
});
