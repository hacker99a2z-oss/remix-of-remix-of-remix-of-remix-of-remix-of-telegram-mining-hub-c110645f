/** Measured finger rows on the supplied T-pose, including the separate thumb. */
export const BOY_FINGERS = [
  { x: 1.70, z: -.05, tipX: .08, tipZ: 0 },
  { x: 1.70, z: .07, tipX: .08, tipZ: 0 },
  { x: 1.70, z: .19, tipX: .08, tipZ: 0 },
  { x: 1.70, z: .28, tipX: .07, tipZ: 0 },
  { x: 1.61, z: -.12, tipX: .07, tipZ: -.03 },
] as const;

const smooth = (a: number, b: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Only finger pixels leave the palm; mirrored hands use the same assignment. */
export function boyFingerSkin(x: number, z: number) {
  const thumb = z < -.11;
  let digit = 4;
  if (!thumb) {
    let distance = Infinity;
    for (let i = 0; i < 4; i++) {
      const finger = BOY_FINGERS[i];
      if (!finger) continue;
      const next = Math.abs(z - finger.z);
      if (next < distance) { distance = next; digit = i; }
    }
  }
  const ax = Math.abs(x);
  return {
    digit,
    finger: smooth(thumb ? 1.61 : 1.66, thumb ? 1.68 : 1.73, ax),
    tip: smooth(thumb ? 1.67 : 1.76, thumb ? 1.72 : 1.81, ax),
  };
}

/** Idle is fully open; the existing eased walking blend closes a loose fist. */
export function boyHandPose(walking: number) {
  const grip = Math.max(0, Math.min(1, walking));
  return { fingers: .72 * grip, tips: .60 * grip, thumb: .42 * grip, thumbTip: .30 * grip };
}