import track from './track-mask.json';

type Point = { x: number; y: number };
const CELL = 32;
const buckets = new Map<string, Point[]>();
const rows: number[][][] = track;
const inside = (x: number, y: number) => rows[y]?.some(([l, r]) => l !== undefined && r !== undefined && x >= l && x <= r) ?? false;
const add = (x: number, y: number) => {
  const key = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
  const points = buckets.get(key) ?? [];
  points.push({ x, y });
  buckets.set(key, points);
};
// Keep both kerbs, including horizontal sections; never infer a narrow centreline.
rows.forEach((spans, y) => {
  for (const [l, r] of spans) {
    if (l === undefined || r === undefined) continue;
    if (y % 2 === 0) { add(l, y); add(r, y); }
    for (let x = l + 1; x < r; x += 2) {
      if (!inside(x, y - 1) || !inside(x, y + 1)) add(x, y);
    }
  }
});

/** Locally fitted kerb normal: averages pixel stair-steps without moving the track. */
export function boundaryNormal(x: number, y: number, outward: Point): Point | null {
  const points: Point[] = [];
  const bx = Math.floor(x / CELL), by = Math.floor(y / CELL);
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    points.push(...(buckets.get(`${bx + dx},${by + dy}`) ?? []));
  }
  let nearest: Point | undefined, distance = Infinity;
  for (const p of points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < distance) { nearest = p; distance = d; }
  }
  if (!nearest) return null;
  let weight = 0, mx = 0, my = 0;
  const samples = points.filter(p => Math.hypot(p.x - nearest.x, p.y - nearest.y) <= 24);
  for (const p of samples) {
    const w = Math.exp(-((p.x - nearest.x) ** 2 + (p.y - nearest.y) ** 2) / 200);
    weight += w; mx += p.x * w; my += p.y * w;
  }
  if (!weight) return null;
  mx /= weight; my /= weight;
  let xx = 0, yy = 0, xy = 0;
  for (const p of samples) {
    const w = Math.exp(-((p.x - nearest.x) ** 2 + (p.y - nearest.y) ** 2) / 200);
    xx += w * (p.x - mx) ** 2; yy += w * (p.y - my) ** 2; xy += w * (p.x - mx) * (p.y - my);
  }
  const tangent = .5 * Math.atan2(2 * xy, xx - yy);
  let nx = -Math.sin(tangent), ny = Math.cos(tangent);
  if (nx * outward.x + ny * outward.y < 0) { nx = -nx; ny = -ny; }
  return { x: nx, y: ny };
}