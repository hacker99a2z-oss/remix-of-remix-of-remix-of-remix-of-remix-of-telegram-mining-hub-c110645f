import { describe, expect, it } from 'vitest';
import { BOY_WALK, BOY_SHAPE, boyGait, boyLeg, boyLowerLegInset, boyRestVertex } from './boy-gait';

describe('uploaded boy walking', () => {
  it('swings opposite arms and legs, alternating each half stride', () => {
    const a = boyGait(0, 1, 0);
    const b = boyGait(Math.PI, 1, 0);
    expect(a.leftLeg).toBeLessThan(a.rightLeg);
    expect(a.leftArm).toBeGreaterThan(0);
    expect(a.rightArm).toBe(-a.leftArm);
    expect(b.leftLeg).toBeCloseTo(a.rightLeg);
    expect(b.leftArm).toBeCloseTo(-a.leftArm);
    expect(boyGait(Math.PI * 1.5, 1, 0).leftKnee).toBeGreaterThan(boyGait(Math.PI / 2, 1, 0).leftKnee);
  });
  it('has no stride at rest and blends continuously into walking', () => {
    const idle = boyGait(1, 0, 0);
    expect(idle.leftLeg).toBeCloseTo(idle.rightLeg);
    expect(idle.leftArm).toBe(0);
    expect(idle.bob).toBe(-.001);
    expect(boyGait(1, .5, 0).leftArm).toBeCloseTo(boyGait(1, 1, 0).leftArm / 2);
  });
  it('repeats seamlessly at the end of a stride', () => {
    const a = boyGait(0, 1, 0);
    const b = boyGait(Math.PI * 2, 1, 0);
    for (const key of Object.keys(a) as (keyof typeof a)[]) expect(b[key]).toBeCloseTo(a[key]);
  });
  it('keeps the support foot down and lifts the returning foot with a bent knee', () => {
    expect(boyLeg(Math.PI / 2, 1).lift).toBe(0);
    expect(boyLeg(Math.PI * 1.5, 1).lift).toBeCloseTo(.19);
    for (let phase = 0; phase < Math.PI * 2; phase += .1) {
      const leg = boyLeg(phase, 1);
      const z = -BOY_WALK.upperLeg * Math.sin(leg.hip) - BOY_WALK.lowerLeg * Math.sin(leg.hip + leg.knee);
      expect(z).toBeCloseTo(leg.z, 3);
      expect(leg.knee).toBeGreaterThan(0);
      expect(Math.abs(leg.hip + leg.knee + leg.ankle)).toBeLessThanOrEqual(.161);
    }
  });
  it('narrows the stance and keeps elbows and wrists relaxed rather than locked', () => {
    expect(BOY_WALK.stanceInset).toBe(.06);
    const a = boyGait(0, 1, 0), b = boyGait(Math.PI / 2, 1, 0);
    expect(a.leftElbow).toBeGreaterThan(.1);
    expect(a.leftElbow).not.toBe(b.leftElbow);
    expect(a.leftWrist).not.toBe(b.leftWrist);
  });
  it('leaves more upper-leg space while bringing the shoes closer together', () => {
    expect(BOY_WALK.stanceInset).toBeLessThan(.10);
    expect(boyLowerLegInset(1.62)).toBe(0);
    expect(boyLowerLegInset(1.2)).toBeLessThan(0);
    expect(BOY_WALK.stanceInset + boyLowerLegInset(.2)).toBeGreaterThan(.10);
    expect(boyLowerLegInset(0)).toBe(boyLowerLegInset(.2));
  });
  it('stands upright with nearly straight knees and level shoes', () => {
    const idle = boyGait(0, 0, 0);
    expect(idle.leftKnee).toBeLessThan(.08);
    expect(Math.abs(idle.leftLeg)).toBeLessThan(.04);
    expect(idle.leftLeg + idle.leftKnee + idle.leftAnkle).toBeCloseTo(0);
    expect(idle.rightKnee).toBeCloseTo(idle.leftKnee);
  });
  it('fills out the waistband without widening the shirt or closing the thigh gap', () => {
    expect(boyRestVertex(.4, 1.7, .2).x).toBeGreaterThan(.4);
    expect(boyRestVertex(.4, 1.7, .2).z).toBeGreaterThan(.2);
    expect(boyRestVertex(.4, 2.2, .2).x).toBeCloseTo(.4);
    expect(boyRestVertex(0, 1.7, .2).x).toBeCloseTo(0);
  });
  it('straightens both original outward shoe axes without changing their separation', () => {
    for (const side of [1, -1]) {
      const x = side > 0 ? .5141 : -.5252, z = side > 0 ? .1872 : .1795;
      const yaw = side > 0 ? BOY_SHAPE.leftShoeYaw : BOY_SHAPE.rightShoeYaw;
      const heel = boyRestVertex(x - .2 * Math.sin(yaw), .1, z - .2 * Math.cos(yaw));
      const toe = boyRestVertex(x + .2 * Math.sin(yaw), .1, z + .2 * Math.cos(yaw));
      expect(toe.x).toBeCloseTo(heel.x);
      expect(toe.z - heel.z).toBeCloseTo(.4);
      expect((toe.x + heel.x) / 2).toBeCloseTo(x - side * BOY_WALK.shoeInset);
    }
  });
  it('swings arms more visibly with delayed elbow and wrist follow-through', () => {
    const forward = boyGait(0, 1, 0), middle = boyGait(Math.PI / 2, 1, 0);
    expect(forward.leftArm).toBeGreaterThan(.40);
    expect(forward.rightElbow).not.toBeCloseTo(forward.leftElbow);
    expect(middle.leftWrist).toBeGreaterThan(.05);
    expect(middle.leftArmOut).not.toBeCloseTo(middle.rightArmOut);
    expect(boyGait(0, 0, 0).leftArm).toBe(0);
  });
  it('opens a small inner-thigh gap below the full waistband', () => {
    for (const side of [1, -1]) {
      const innerThigh = boyRestVertex(side * .01, 1.4, -.1);
      // At this height the leg's inward pose shift is only partly weighted.
      expect(side * innerThigh.x - BOY_WALK.stanceInset).toBeGreaterThan(.02);
    }
    expect(boyLowerLegInset(1.7)).toBe(0);
  });
  it('aligns measured lower-leg cross-sections on one straight knee-to-ankle axis', () => {
    const sections = [[.4, .416], [.6, .390], [.8, .334], [1, .298], [1.2, .266]] as const;
    for (const [height, centre] of sections) {
      expect(centre - boyLowerLegInset(height)).toBeCloseTo(.36);
      const outer = boyRestVertex(centre + .2, height, 0);
      const inner = boyRestVertex(centre - .2, height, 0);
      // Translate, do not thin the calf to make it appear straight.
      expect(outer.x - inner.x).toBeCloseTo(.4);
    }
    expect(.52 - boyLowerLegInset(.2)).toBeCloseTo(.36);
  });
});