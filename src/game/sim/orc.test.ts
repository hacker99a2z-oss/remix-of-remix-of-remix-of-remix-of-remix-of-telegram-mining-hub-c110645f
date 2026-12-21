import { describe, expect, it } from 'vitest';
import { createOrc, groundDistance, orcSwing, stepOrc, ORC_HIT, ORC_HOME, ORC_GUARD, ORC_PATROL, ORC_RAISED, ORC_REACH } from './orc';

const run = (s: ReturnType<typeof createOrc>, enemy: { x: number; y: number } | null, seconds: number) => {
  let hits = 0;
  for (let i = 0; i < seconds * 60; i++) if (stepOrc(s, enemy, 1 / 60)) hits++;
  return hits;
};

describe('orc guard', () => {
  it('walks his beat from point to point when nobody is near', () => {
    const s = createOrc();
    const seen = new Set<number>();
    for (let i = 0; i < 60 * 60; i++) {
      stepOrc(s, null, 1 / 60);
      ORC_PATROL.forEach((p, n) => { if (Math.hypot(p.x - s.x, p.y - s.y) < 1.5) seen.add(n); });
    }
    expect(seen.size).toBe(ORC_PATROL.length);
    expect(s.hits).toBe(0);
  });
  it('leaves a far-away enemy alone', () => {
    const s = createOrc();
    expect(run(s, { x: ORC_HOME.x - 400, y: ORC_HOME.y }, 20)).toBe(0);
    expect(s.mode === 'patrol' || s.mode === 'pause').toBe(true);
  });
  it('comes for an enemy at his post from the far end of his beat', () => {
    const s = createOrc();
    const far = ORC_PATROL[2];
    Object.assign(s, far, { mode: 'patrol', waypoint: 3 });
    expect(run(s, { x: ORC_HOME.x - 140, y: ORC_HOME.y + 10 }, 8)).toBeGreaterThanOrEqual(1);
  });
  it('goes up to a close enemy and lands one blow per swing', () => {
    const s = createOrc();
    const enemy = { x: ORC_HOME.x - 90, y: ORC_HOME.y + 20 };
    const hits = run(s, enemy, 4);
    expect(hits).toBeGreaterThanOrEqual(1);
    expect(s.hits).toBe(hits);
    expect(groundDistance(s, enemy)).toBeLessThanOrEqual(ORC_REACH + 1);
  });
  it('misses when the enemy steps away while the axe is up', () => {
    const s = createOrc();
    const enemy = { x: ORC_HOME.x - 60, y: ORC_HOME.y };
    while (s.mode !== 'attack') stepOrc(s, enemy, 1 / 60);
    expect(run(s, { x: enemy.x - 150, y: enemy.y }, 2)).toBe(0);
  });
  it('never follows an enemy beyond his post', () => {
    const s = createOrc();
    let farthest = 0;
    for (let i = 0; i < 30 * 60; i++) {
      stepOrc(s, { x: ORC_HOME.x - ORC_GUARD - 5, y: ORC_HOME.y }, 1 / 60);
      farthest = Math.max(farthest, Math.hypot(s.x - ORC_HOME.x, s.y - ORC_HOME.y));
    }
    expect(s.hits).toBe(0);
    expect(farthest).toBeLessThan(ORC_GUARD);
  });
  it('swings from above the head down: fully raised first, landing at the hit moment', () => {
    expect(orcSwing(0)).toEqual({ raise: 0, chop: 0 });
    expect(orcSwing(ORC_RAISED)).toEqual({ raise: 1, chop: 0 });
    expect(orcSwing(ORC_HIT).chop).toBe(1);
    expect(orcSwing(ORC_RAISED * .5).chop).toBe(0);
    expect(orcSwing(1)).toEqual({ raise: 0, chop: 0 });
  });
});
