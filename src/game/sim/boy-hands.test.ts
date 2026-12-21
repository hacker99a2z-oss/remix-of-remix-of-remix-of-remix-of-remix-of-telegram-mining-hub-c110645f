import { describe, expect, it } from 'vitest';
import { BOY_FINGERS, boyFingerSkin, boyHandPose } from './boy-hands';

describe('player finger posture', () => {
  it('keeps every finger and thumb straight when standing', () => {
    expect(boyHandPose(0)).toEqual({ fingers: 0, tips: 0, thumb: 0, thumbTip: 0 });
  });
  it('makes a loose fist while walking, rather than a fully clenched hand', () => {
    const pose = boyHandPose(1);
    expect(pose.fingers).toBeGreaterThan(.5);
    expect(pose.tips).toBeGreaterThan(.4);
    expect(pose.fingers + pose.tips).toBeLessThan(Math.PI / 2);
    expect(pose.thumb).toBeGreaterThan(0);
    expect(pose.thumb).toBeLessThan(pose.fingers);
  });
  it('opens and closes gradually with the walking transition', () => {
    const full = boyHandPose(1), half = boyHandPose(.5);
    expect(half.fingers).toBeCloseTo(full.fingers / 2);
    expect(half.tips).toBeCloseTo(full.tips / 2);
    expect(boyHandPose(-1)).toEqual(boyHandPose(0));
    expect(boyHandPose(2)).toEqual(full);
  });
  it('bends the actual fingers on both hands without curling the wrist or palm', () => {
    expect(boyFingerSkin(1.58, .07).finger).toBe(0);
    for (let i = 0; i < BOY_FINGERS.length; i++) {
      const finger = BOY_FINGERS[i];
      if (!finger) throw new Error('Missing finger');
      const left = boyFingerSkin(finger.x + finger.tipX + .05, finger.z + finger.tipZ);
      expect(left.digit).toBe(i);
      expect(left.finger).toBe(1);
      expect(left.tip).toBe(1);
      expect(boyFingerSkin(-(finger.x + finger.tipX + .05), finger.z + finger.tipZ)).toEqual(left);
    }
  });
});