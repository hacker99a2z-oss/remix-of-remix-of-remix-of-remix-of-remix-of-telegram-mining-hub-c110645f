import { describe, expect, it } from 'vitest';
import { createPipeFill, PIPE_FILL_SECONDS, stepPipeFill } from './pipe-fill';

describe('glass pipe water', () => {
  it('stays empty while the water machine is OFF', () => {
    const s = createPipeFill();
    for (let i = 0; i < 300; i++) stepPipeFill(s, false, 1 / 60);
    expect(s).toEqual({ head: 0, tail: 0 });
  });
  it('fills gradually from the pond until the whole pipe is water', () => {
    const s = createPipeFill();
    stepPipeFill(s, true, PIPE_FILL_SECONDS / 2);
    expect(s.head).toBeCloseTo(.5); expect(s.tail).toBe(0);
    stepPipeFill(s, true, PIPE_FILL_SECONDS);
    expect(s).toEqual({ head: 1, tail: 0 });
  });
  it('empties toward the machine after OFF instead of vanishing at once', () => {
    const s = { head: 1, tail: 0 };
    stepPipeFill(s, false, PIPE_FILL_SECONDS / 4);
    expect(s.head).toBe(1); expect(s.tail).toBeCloseTo(.25);
    stepPipeFill(s, false, PIPE_FILL_SECONDS);
    expect(s).toEqual({ head: 0, tail: 0 });
  });
});
