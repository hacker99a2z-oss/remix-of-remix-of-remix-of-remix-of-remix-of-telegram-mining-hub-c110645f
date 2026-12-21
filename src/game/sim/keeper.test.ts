import { describe, expect, it } from 'vitest';
import { createKeeper, KEEPER_HOME, KEEPER_STAND, KEEPER_STEP_DEPTH, stepKeeper, waterKnob } from './keeper';

describe('water keeper', () => {
  it('stays in front of the water machine while no boost is started', () => {
    const s = createKeeper();
    for (let i = 0; i < 600; i++) expect(stepKeeper(s, false, false, 1 / 60)).toBeNull();
    expect(s.phase).toBe('waiting'); expect(s.x).toBe(KEEPER_HOME.x); expect(s.y).toBe(KEEPER_HOME.y);
  });
  it('walks to the stone under the machine and steps up onto it', () => {
    const s = createKeeper();
    stepKeeper(s, true, false, .05);
    expect(s.phase).toBe('walking');
    for (let i = 0; i < 400 && s.phase === 'walking'; i++) stepKeeper(s, true, false, .05);
    expect(s.phase).toBe('stepping');
    expect(s.x).toBe(KEEPER_STAND.x); expect(s.y).toBe(KEEPER_STAND.y + KEEPER_STEP_DEPTH);
    let lifted = 0;
    for (let i = 0; i < 400 && s.phase === 'stepping'; i++) { stepKeeper(s, true, false, 1 / 60); lifted = Math.max(lifted, s.lift); }
    expect(lifted).toBeGreaterThan(3);
    expect(s.phase).toBe('turning'); expect(s.y).toBe(KEEPER_STAND.y);
  });
  it('lifts the handle up to turn water ON, only when the push finishes', () => {
    const s = createKeeper(); let on = false; let switches = 0; let last = waterKnob(0).y;
    for (let i = 0; i < 900; i++) {
      const before = s.phase;
      const result = stepKeeper(s, true, on, 1 / 60);
      if (s.phase === 'pushing') {
        // Turned toward the handle (into the screen, knob on his right), and the knob only ever rises.
        expect(Math.cos(s.yaw)).toBeLessThan(0); expect(Math.sin(s.yaw)).toBeGreaterThan(0);
        expect(waterKnob(s.lever).x).toBeGreaterThan(s.x);
        expect(waterKnob(s.lever).y).toBeLessThanOrEqual(last); last = waterKnob(s.lever).y;
      }
      if (result !== null) {
        expect(result).toBe(true); expect(before).toBe('pushing'); expect(s.lever).toBe(1);
        on = true; switches++;
      }
    }
    expect(on).toBe(true); expect(switches).toBe(1); expect(s.phase).toBe('waiting');
    expect(s.x).toBe(KEEPER_HOME.x); expect(s.y).toBe(KEEPER_HOME.y);
  });
  it('pulls the handle back down to turn water OFF on the next visit', () => {
    const s = createKeeper(); let on = true; let switches = 0; let last = waterKnob(1).y;
    for (let i = 0; i < 900; i++) {
      const result = stepKeeper(s, false, on, 1 / 60);
      if (s.phase === 'pushing') { expect(waterKnob(s.lever).y).toBeGreaterThanOrEqual(last); last = waterKnob(s.lever).y; }
      if (result !== null) { expect(result).toBe(false); expect(s.lever).toBe(0); on = false; switches++; }
    }
    expect(on).toBe(false); expect(switches).toBe(1); expect(s.phase).toBe('waiting');
  });
  it('ignores the player: one trip per Start, and none until Stop', () => {
    const s = createKeeper(); let on = false; let switches = 0;
    for (let i = 0; i < 1800; i++) { const r = stepKeeper(s, true, on, 1 / 60); if (r !== null) { on = r; switches++; } }
    expect(switches).toBe(1); expect(s.phase).toBe('waiting');
    stepKeeper(s, false, on, .05);
    expect(s.phase).toBe('walking'); expect(s.target).toBe('off');
  });
});
