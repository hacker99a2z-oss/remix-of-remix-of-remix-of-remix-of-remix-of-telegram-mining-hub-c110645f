import { describe, expect, it } from 'vitest';
import { golemFoot, golemPose, GOLEM_STANCE } from './golem-pose';
import { GOLEM_STRIDE_UNITS } from './sim/golem';

const TURN = Math.PI * 2;
const at = (phase: number, walk = 1, raise = 0, chop = 0) => golemPose({ gait: phase * TURN, walk, time: 1.3, raise, chop }, GOLEM_STRIDE_UNITS);
const lowest = (pose: ReturnType<typeof at>, side: 'R' | 'L') => { const f = golemFoot(pose, side); return Math.min(f.heel[1], f.toe[1]); };

describe('stone golem pose', () => {
  it('keeps a sole on the ground at every moment of the walk, the stand and the cut', () => {
    for (let p = 0; p < 1; p += .01) for (const [walk, raise, chop] of [[1, 0, 0], [0, 0, 0], [.5, 0, 0], [0, 1, 0], [0, 1, 1]] as const) {
      const pose = at(p, walk, raise, chop);
      expect(Math.abs(Math.min(lowest(pose, 'R'), lowest(pose, 'L')))).toBeLessThan(.003);
    }
  });
  it('leaves no gap under the planted foot and has both feet down between steps', () => {
    // The right foot is on the ground for the first GOLEM_STANCE of the cycle, the left half a cycle later.
    for (let p = .02; p < GOLEM_STANCE - .02; p += .01) {
      expect(lowest(at(p), 'R')).toBeLessThan(.001);
      expect(lowest(at(p + .5), 'L')).toBeLessThan(.001);
    }
    const both = at(.04);
    expect(lowest(both, 'R')).toBeLessThan(.001); expect(lowest(both, 'L')).toBeLessThan(.001);
  });
  it('lifts the swinging foot only a little and carries it forward past the other', () => {
    const mid = at(GOLEM_STANCE + (1 - GOLEM_STANCE) / 2);
    const lift = lowest(mid, 'R');
    expect(lift).toBeGreaterThan(.01); expect(lift).toBeLessThan(.06);
    const start = golemFoot(at(GOLEM_STANCE + .01), 'R').ankle[2], end = golemFoot(at(.999), 'R').ankle[2];
    expect(end - start).toBeGreaterThan(GOLEM_STRIDE_UNITS * .5);
  });
  it('moves the planted foot back exactly as fast as the body goes forward', () => {
    const first = golemFoot(at(.05), 'R').ankle[2];
    for (let p = .05; p < GOLEM_STANCE - .05; p += .02) {
      const z = golemFoot(at(p), 'R').ankle[2];
      expect(Math.abs(z + (p - .05) * GOLEM_STRIDE_UNITS - first)).toBeLessThan(.004);
    }
  });
});
