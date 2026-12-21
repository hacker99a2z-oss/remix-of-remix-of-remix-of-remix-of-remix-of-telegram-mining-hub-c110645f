import { describe, expect, it } from 'vitest';
import { SPOTS, SPOT_RX, SPOT_RY, spotAt } from './spots';
import { isOnRoad, moveOnRoad } from './road';

describe('green standing spots', () => {
  it('has the three spots: mining worker, water worker and Entry board', () => {
    expect(SPOTS.map((s) => s.id)).toEqual(['mining', 'water', 'entry']);
  });
  it('lies fully on walkable road so the character can stand anywhere on it', () => {
    for (const s of SPOTS) {
      for (const [dx, dy] of [[0, 0], [SPOT_RX, 0], [-SPOT_RX, 0], [0, SPOT_RY], [0, -SPOT_RY]]) {
        expect(isOnRoad(s.x + (dx ?? 0), s.y + (dy ?? 0))).toBe(true);
      }
    }
  });
  it('opens only while the feet are on the circle and closes once they step off', () => {
    for (const s of SPOTS) {
      expect(spotAt(s.x, s.y)).toBe(s.id);
      expect(spotAt(s.x + SPOT_RX - 1, s.y)).toBe(s.id);
      expect(spotAt(s.x + SPOT_RX + 2, s.y)).toBeNull();
      expect(spotAt(s.x, s.y + SPOT_RY + 2)).toBeNull();
    }
    expect(spotAt(503, 1077)).toBeNull();
  });
  it('is reached by walking down the road onto it', () => {
    const walked = moveOnRoad({ x: 451, y: 1021 }, 150, 0);
    expect(spotAt(walked.x, walked.y)).toBe('entry');
  });
});
