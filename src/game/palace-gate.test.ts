import { describe, expect, it } from 'vitest';
import { GATE_OPEN_DEG, GATE_SWING_MS, gateLeafMatrix, gateSwingAngle } from './palace-gate';

describe('palace gate', () => {
  it('opens each leaf past square to the wall, to 100 degrees and no further', () => {
    expect(GATE_OPEN_DEG).toBe(100);
    expect(gateSwingAngle(0, GATE_OPEN_DEG, GATE_SWING_MS)).toBe(100);
    expect(gateSwingAngle(0, GATE_OPEN_DEG, GATE_SWING_MS * 5)).toBe(100);
    expect(gateSwingAngle(GATE_OPEN_DEG, 0, GATE_SWING_MS)).toBe(0);
  });

  it('swings both leaves inward and clear of the road: free edges rise on screen and end outside their hinges', () => {
    const w = 36; // leaf width, free edge at +w from the left hinge and -w from the right one
    const left = gateLeafMatrix('left', GATE_OPEN_DEG);
    const right = gateLeafMatrix('right', GATE_OPEN_DEG);
    expect(left.b * w).toBeLessThan(0);
    expect(right.b * -w).toBeLessThan(0);
    expect(left.b * w).toBeCloseTo(right.b * -w);
    // The road's edges are about 3 px outside the hinges: the open leaves must stand beyond them.
    expect(left.a * w).toBeLessThan(-3);
    expect(right.a * -w).toBeGreaterThan(3);
  });

  it('is flat against the wall when closed', () => {
    expect(gateLeafMatrix('left', 0)).toEqual({ a: 1, b: -0 });
    expect(gateSwingAngle(0, GATE_OPEN_DEG, 0)).toBe(0);
  });
});
