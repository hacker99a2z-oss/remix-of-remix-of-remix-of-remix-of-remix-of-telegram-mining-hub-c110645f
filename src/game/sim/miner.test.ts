import { describe, expect, it } from 'vitest';
import { createMiner, leverKnob, LEVER_PIVOT, MINER_HOME, MINER_STAND, STEP_DEPTH, stepMiner } from './miner';

const KNOB_TRAVEL = leverKnob(1).x - leverKnob(0).x;

/** Runs one full trip to the handle; returns every mining change the miner's push made. */
function visit(s: ReturnType<typeof createMiner>, on: boolean) {
  const changes: boolean[] = [];
  let mining = on;
  const want = !on;
  for (let i = 0; i < 900; i++) {
    const result = stepMiner(s, want, mining, 1 / 60);
    if (result !== null) { mining = result; changes.push(result); }
  }
  return changes;
}

describe('mining attendant', () => {
  it('has OFF on the left of the handle and ON on the right', () => {
    expect(leverKnob(0).x).toBeLessThan(LEVER_PIVOT.x); expect(leverKnob(1).x).toBeGreaterThan(LEVER_PIVOT.x);
  });
  it('stays beside the tree while no plan asks for the machine', () => {
    const s = createMiner();
    for (let i = 0; i < 600; i++) stepMiner(s, false, false, 1 / 60);
    expect(s.phase).toBe('waiting'); expect(s.x).toBe(MINER_HOME.x); expect(s.y).toBe(MINER_HOME.y);
  });
  it('walks to the yellow plate and steps up onto it', () => {
    const s = createMiner();
    stepMiner(s, true, false, .05);
    expect(s.phase).toBe('walking');
    for (let i = 0; i < 400 && s.phase === 'walking'; i++) stepMiner(s, true, false, .05);
    expect(s.phase).toBe('stepping');
    expect(s.x).toBe(MINER_STAND.on.x); expect(s.y).toBe(MINER_STAND.on.y + STEP_DEPTH);
    let lifted = 0;
    for (let i = 0; i < 400 && s.phase === 'stepping'; i++) { stepMiner(s, true, false, 1 / 60); lifted = Math.max(lifted, s.lift); }
    expect(lifted).toBeGreaterThan(3);
    expect(s.phase).toBe('turning'); expect(s.y).toBe(MINER_STAND.on.y); expect(s.lift).toBe(0);
  });
  it('turns toward the handle, grips it, then pushes it to ON', () => {
    const s = createMiner(); let on = false; let switches = 0;
    for (let i = 0; i < 900; i++) {
      const before = s.phase;
      const result = stepMiner(s, true, on, 1 / 60);
      if (s.phase === 'reaching' || s.phase === 'pushing') {
        // Faces screen-right, with the knob ahead of the body.
        expect(Math.sin(s.yaw)).toBeGreaterThan(.9); expect(leverKnob(s.lever).x).toBeGreaterThan(s.x);
      }
      if (result !== null) {
        expect(result).toBe(true); expect(before).toBe('pushing');
        expect(s.lever).toBe(1); expect(s.reach).toBe(1);
        expect(s.x).toBeCloseTo(MINER_STAND.on.x + KNOB_TRAVEL);
        on = true; switches++;
      }
    }
    expect(on).toBe(true); expect(switches).toBe(1); expect(s.phase).toBe('waiting');
    expect(s.x).toBe(MINER_HOME.x); expect(s.y).toBe(MINER_HOME.y);
  });
  it('stands on the opposite side and pushes the handle back to OFF', () => {
    const s = createMiner(); let on = true; let switches = 0;
    for (let i = 0; i < 900; i++) {
      const result = stepMiner(s, false, on, 1 / 60);
      if (s.phase === 'reaching' || s.phase === 'pushing') {
        // Faces screen-left from the far side of the lever.
        expect(Math.sin(s.yaw)).toBeLessThan(-.9); expect(leverKnob(s.lever).x).toBeLessThan(s.x);
      }
      if (result !== null) {
        expect(result).toBe(false); expect(s.lever).toBe(0);
        expect(s.x).toBeCloseTo(MINER_STAND.off.x - KNOB_TRAVEL);
        on = false; switches++;
      }
    }
    expect(on).toBe(false); expect(switches).toBe(1); expect(s.phase).toBe('waiting');
  });
  it('keeps the same grip distance to the knob for the whole push', () => {
    for (const startOn of [false, true]) {
      const s = createMiner(); let on = startOn; const gaps: number[] = [];
      for (let i = 0; i < 900; i++) {
        const result = stepMiner(s, !startOn, on, 1 / 60);
        if (s.phase === 'pushing') gaps.push(leverKnob(s.lever).x - s.x);
        if (result !== null) on = result;
      }
      expect(gaps.length).toBeGreaterThan(30);
      expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(.001);
    }
  });
  it('switches ON then OFF on consecutive trips', () => {
    const s = createMiner();
    expect(visit(s, false)).toEqual([true]);
    expect(visit(s, true)).toEqual([false]);
  });
  it('ignores the player and leaves only when the machine is not as wanted', () => {
    const s = createMiner();
    for (let i = 0; i < 900; i++) expect(stepMiner(s, true, true, 1 / 60)).toBeNull();
    expect(s.phase).toBe('waiting'); expect(s.x).toBe(MINER_HOME.x);
    stepMiner(s, false, true, .05);
    expect(s.phase).toBe('walking'); expect(s.target).toBe('off');
  });
});
