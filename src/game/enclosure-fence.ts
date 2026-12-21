// Native map pixels: ground line (post bases) of the clearing fence, drawn as 3D wood.
// The road-side run sits inside the old baked fence so the dirt road stays wide.
type P = readonly [number, number];
export const FENCE_RUNS: readonly (readonly P[])[] = [
  [[0, 1138], [30, 1092], [42, 1047], [52, 1000], [60, 960], [95, 908], [140, 902], [185, 930], [235, 950], [285, 970], [340, 990], [395, 1010], [442, 1028], [442, 1100]],
  [[442, 1172], [442, 1195], [415, 1240], [380, 1300], [320, 1272], [270, 1255], [220, 1235], [170, 1212], [120, 1190], [70, 1168], [15, 1140], [0, 1138]],
];
// back: the run the player stands in front of from inside the clearing.
export type FenceSpan = { a: P; b: P; postA: boolean; postB: boolean; back: boolean };
// Splits each run into spans of at most `max` px with a post at every joint.
export function fenceSpans(max = 48): FenceSpan[] {
  const spans: FenceSpan[] = [];
  FENCE_RUNS.forEach((run, r) => {
    for (let i = 0; i + 1 < run.length; i++) {
      const a = run[i], b = run[i + 1];
      if (!a || !b) continue;
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / max));
      for (let k = 0; k < n; k++) {
        const p: P = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n];
        const q: P = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n];
        spans.push({ a: p, b: q, postA: true, postB: i + 2 === run.length && k + 1 === n, back: r === 0 });
      }
    }
  });
  return spans;
}
