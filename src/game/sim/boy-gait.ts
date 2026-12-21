export const BOY_WALK = { stanceInset: .06, shoeInset: .16, stride: .43, footLift: .19, cadence: 6.8, upperLeg: .73, lowerLeg: .67 };
export const BOY_SHAPE = { waistWidth: .20, waistDepth: .08, leftShoeYaw: .1972, rightShoeYaw: -.2192 };
export const BOY_ARMS = { swing: .46, followThrough: .035, elbow: .28, elbowSwing: .14 };

const smoothBand = (start: number, end: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

/** Local rest-shape corrections preserve the upload's clothes and texture. */
export function boyRestVertex(x: number, y: number, z: number) {
  const waist = smoothBand(1.36, 1.60, y) * (1 - smoothBand(1.84, 2.04, y));
  const shoe = 1 - smoothBand(.30, .55, y);
  const left = x > 0;
  const pivotX = left ? .5141 : -.5252;
  const pivotZ = left ? .1872 : .1795;
  const yaw = -(left ? BOY_SHAPE.leftShoeYaw : BOY_SHAPE.rightShoeYaw) * shoe;
  const dx = x - pivotX, dz = z - pivotZ;
  const straightX = pivotX + dx * Math.cos(yaw) + dz * Math.sin(yaw);
  const straightZ = pivotZ - dx * Math.sin(yaw) + dz * Math.cos(yaw);
  return {
    x: straightX * (1 + BOY_SHAPE.waistWidth * waist) - Math.sign(x) * boyLowerLegInset(y),
    z: straightZ * (1 + BOY_SHAPE.waistDepth * waist),
  };
}

// Native cross-section centres, measured on both sides of the supplied mesh.
// A single straight leg axis replaces the old curved inward displacement.
const LEG_INSETS: readonly (readonly [number, number])[] = [
  [.30, BOY_WALK.shoeInset], [.40, .416 - .36], [.60, .390 - .36],
  [.80, .334 - .36], [1.00, .298 - .36], [1.20, .266 - .36],
  [1.40, .223 - .30], [1.62, 0],
];

/** Translate whole cross-sections: separate the thighs, align calves and shoes. */
export function boyLowerLegInset(height: number) {
  if (height <= .30) return BOY_WALK.shoeInset;
  for (let i = 1; i < LEG_INSETS.length; i++) {
    const lower = LEG_INSETS[i - 1], upper = LEG_INSETS[i];
    if (!lower || !upper || height > upper[0]) continue;
    const t = (height - lower[0]) / (upper[0] - lower[0]);
    return lower[1] + (upper[1] - lower[1]) * t;
  }
  return 0;
}

/** Solve a foot target: grounded support, then a lifted return, with a bending knee. */
export function boyLeg(phase: number, blend: number) {
  const z = BOY_WALK.stride * Math.cos(phase) * blend;
  const lift = BOY_WALK.footLift * Math.pow(Math.max(0, -Math.sin(phase)), 2) * blend;
  const { upperLeg: a, lowerLeg: b } = BOY_WALK;
  const down = (a + b - .001) * (1 - blend) + 1.31 * blend - lift;
  const distance = Math.min(a + b - .001, Math.hypot(down, z));
  const knee = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - distance * distance) / (2 * a * b))));
  const hip = -Math.atan2(z, down) - Math.acos(Math.max(-1, Math.min(1, (a * a + distance * distance - b * b) / (2 * a * distance))));
  const roll = .16 * Math.sin(phase) * blend;
  return { hip, knee, ankle: -hip - knee + roll, lift, z };
}

/** Visual pose only: road movement and turning remain in player.ts. */
export function boyGait(phase: number, walking: number, time: number) {
  const blend = Math.max(0, Math.min(1, walking));
  const swing = Math.sin(phase) * blend;
  const arm = (BOY_ARMS.swing * Math.cos(phase + .12) + BOY_ARMS.followThrough * Math.cos(3 * phase + .01)) * blend;
  const left = boyLeg(phase, blend), right = boyLeg(phase + Math.PI, blend);
  return {
    leftLeg: left.hip,
    rightLeg: right.hip,
    leftKnee: left.knee,
    rightKnee: right.knee,
    leftAnkle: left.ankle,
    rightAnkle: right.ankle,
    leftArm: arm,
    rightArm: -arm,
    leftArmOut: .025 + .035 * (1 + Math.sin(phase + .3)) * blend,
    rightArmOut: .025 + .035 * (1 - Math.sin(phase + .3)) * blend,
    leftElbow: BOY_ARMS.elbow + BOY_ARMS.elbowSwing * (1 + Math.cos(phase - .35)) * blend,
    rightElbow: BOY_ARMS.elbow + BOY_ARMS.elbowSwing * (1 - Math.cos(phase - .35)) * blend,
    leftWrist: .075 * Math.sin(phase - .5) * blend,
    rightWrist: -.075 * Math.sin(phase - .5) * blend,
    bob: -.001 - .089 * blend + .009 * Math.sin(time * 2) * (1 - blend) + .018 * (1 - Math.cos(phase * 2)) * blend,
    sway: .018 * swing,
    twist: .065 * Math.cos(phase) * blend,
  };
}