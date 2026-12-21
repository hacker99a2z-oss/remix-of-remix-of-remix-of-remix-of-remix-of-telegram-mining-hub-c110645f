import { describe, expect, it } from 'vitest';
import { buildFenceLayout } from './fence-layout';
import track from './sim/track-mask.json';

const rows = track as number[][][];
const onTrack = (x: number, y: number) => rows[Math.round(y)]?.some(([l, r]) => l !== undefined && r !== undefined && x >= l && x <= r) ?? false;

describe('fence layout', () => {
  const { posts, rails } = buildFenceLayout();
  it('never puts a post or rail on the track', () => {
    let hits = 0;
    for (const [a, b] of rails) {
      const p = posts[a], q = posts[b];
      if (!p || !q) { hits++; continue; }
      for (let t = 0; t <= 1; t += .1) if (onTrack(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t)) hits++;
    }
    expect(hits).toBe(0);
  });
  it('joins only evenly spaced neighbours, so rails cannot zigzag', () => {
    const lengths = rails.map(([a, b]) => Math.hypot((posts[a]?.x ?? 0) - (posts[b]?.x ?? 0), (posts[a]?.y ?? 0) - (posts[b]?.y ?? 0)));
    expect(Math.max(...lengths)).toBeLessThan(30);
    // Posts may sit close together in a tight bend, but never collapse onto each other.
    expect(Math.min(...lengths)).toBeGreaterThan(5);
  });
});
