import { describe, expect, it } from 'vitest';
import { groundDistance } from './orc';
import { createBarbarian, barbarianSwing, stepBarbarian, BARBARIAN_HIT_1, BARBARIAN_HIT_2, BARBARIAN_HOME, BARBARIAN_GUARD, BARBARIAN_PATROL, BARBARIAN_REACH, BARBARIAN_WIND_1, BARBARIAN_WIND_2 } from './barbarian';

const run = (s: ReturnType<typeof createBarbarian>, enemy: { x: number; y: number } | null, seconds: number) => {
  let hits = 0;
  for (let i = 0; i < seconds * 60; i++) if (stepBarbarian(s, enemy, 1 / 60)) hits++;
  return hits;
};

describe('barbarian orc', () => {
  it('walks his beat from point to point when nobody is near', () => {
    const s = createBarbarian();
    const seen = new Set<number>();
    for (let i = 0; i < 60 * 60; i++) {
      stepBarbarian(s, null, 1 / 60);
      BARBARIAN_PATROL.forEach((p, n) => { if (Math.hypot(p.x - s.x, p.y - s.y) < 1.5) seen.add(n); });
    }
    expect(seen.size).toBe(BARBARIAN_PATROL.length);
    expect(s.hits).toBe(0);
  });
  it('leaves a far-away enemy alone', () => {
    const s = createBarbarian();
    expect(run(s, { x: BARBARIAN_HOME.x - 400, y: BARBARIAN_HOME.y }, 20)).toBe(0);
    expect(s.mode === 'patrol' || s.mode === 'pause').toBe(true);
  });
  it('comes for an enemy at his post from the far end of his beat', () => {
    const s = createBarbarian();
    const far = BARBARIAN_PATROL[2];
    Object.assign(s, far, { mode: 'patrol', waypoint: 3 });
    expect(run(s, { x: BARBARIAN_HOME.x - 140, y: BARBARIAN_HOME.y + 10 }, 8)).toBeGreaterThanOrEqual(1);
  });
  it('goes up to a close enemy and lands his cuts', () => {
    const s = createBarbarian();
    const enemy = { x: BARBARIAN_HOME.x - 90, y: BARBARIAN_HOME.y + 20 };
    const hits = run(s, enemy, 4);
    expect(hits).toBeGreaterThanOrEqual(1);
    expect(s.hits).toBe(hits);
    expect(groundDistance(s, enemy)).toBeLessThanOrEqual(BARBARIAN_REACH + 1);
  });
  it('misses when the enemy steps away while the cleaver is up', () => {
    const s = createBarbarian();
    const enemy = { x: BARBARIAN_HOME.x - 60, y: BARBARIAN_HOME.y };
    while (s.mode !== 'attack') stepBarbarian(s, enemy, 1 / 60);
    expect(run(s, { x: enemy.x - 150, y: enemy.y }, 2)).toBe(0);
  });
  it('never follows an enemy beyond his post', () => {
    const s = createBarbarian();
    let farthest = 0;
    for (let i = 0; i < 30 * 60; i++) {
      stepBarbarian(s, { x: BARBARIAN_HOME.x - BARBARIAN_GUARD - 5, y: BARBARIAN_HOME.y }, 1 / 60);
      farthest = Math.max(farthest, Math.hypot(s.x - BARBARIAN_HOME.x, s.y - BARBARIAN_HOME.y));
    }
    expect(s.hits).toBe(0);
    expect(farthest).toBeLessThan(BARBARIAN_GUARD);
  });
  it('cuts twice per attack: from his upper right to the lower left, then from his upper left to the lower right', () => {
    const none = { highRight: 0, lowLeft: 0, highLeft: 0, lowRight: 0 };
    expect(barbarianSwing(0)).toEqual(none);
    expect(barbarianSwing(BARBARIAN_WIND_1)).toEqual({ ...none, highRight: 1 });
    expect(barbarianSwing(BARBARIAN_HIT_1)).toEqual({ ...none, lowLeft: 1 });
    expect(barbarianSwing(BARBARIAN_WIND_2)).toEqual({ ...none, highLeft: 1 });
    expect(barbarianSwing(BARBARIAN_HIT_2)).toEqual({ ...none, lowRight: 1 });
    expect(barbarianSwing(1)).toEqual(none);
    expect(BARBARIAN_WIND_1 < BARBARIAN_HIT_1 && BARBARIAN_HIT_1 < BARBARIAN_WIND_2 && BARBARIAN_WIND_2 < BARBARIAN_HIT_2).toBe(true);
  });
  it('lands both cuts of one attack on an enemy who stays in reach', () => {
    const s = createBarbarian();
    const enemy = { x: BARBARIAN_HOME.x - 30, y: BARBARIAN_HOME.y };
    while (s.mode !== 'attack') stepBarbarian(s, enemy, 1 / 60);
    let hits = 0;
    while (s.mode === 'attack') if (stepBarbarian(s, enemy, 1 / 60)) hits++;
    expect(hits).toBe(2);
  });
});
