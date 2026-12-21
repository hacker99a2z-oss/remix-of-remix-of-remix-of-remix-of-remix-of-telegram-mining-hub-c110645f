import track from './sim/track-mask.json';

// Fences follow the track mask's outline (asphalt + kerb), in native map px. Each outline is
// traced as an ordered loop, pushed OFFSET px off the kerb, smoothed and resampled at even
// SPACING, so rails only join consecutive posts and never zigzag or cut across the road.
export type FenceLayout = { posts: { x: number; y: number }[]; rails: [number, number][] };
// The map's "Entry" road mouth: rails stay open here so the fence never blocks the way in.
const ENTRY = { x: 628, y: 966, r: 28 };
const SPACING = 24, OFFSET = 12, SMOOTH = 18, MIN_LOOP = 300;

export function buildFenceLayout(rows: number[][][] = track as number[][][]): FenceLayout {
  const pad = OFFSET + 4;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  rows.forEach((spans, y) => {
    for (const [l, r] of spans) {
      if (l === undefined || r === undefined) continue;
      x0 = Math.min(x0, l); x1 = Math.max(x1, r); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  });
  if (x0 > x1) return { posts: [], rails: [] };
  const ox = x0 - pad, oy = y0 - pad, w = x1 - x0 + 1 + pad * 2, h = y1 - y0 + 1 + pad * 2;

  // Chamfer (3-4) distance from every cell to the track; cells within OFFSET count as inside.
  const d = new Uint16Array(w * h).fill(65535);
  rows.forEach((spans, y) => {
    for (const [l, r] of spans) {
      if (l === undefined || r === undefined) continue;
      d.fill(0, (y - oy) * w + l - ox, (y - oy) * w + r - ox + 1);
    }
  });
  const at = (i: number) => d[i] ?? 65535;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    d[i] = Math.min(at(i), at(i - 1) + 3, at(i - w) + 3, at(i - w - 1) + 4, at(i - w + 1) + 4);
  }
  for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) {
    const i = y * w + x;
    d[i] = Math.min(at(i), at(i + 1) + 3, at(i + w) + 3, at(i + w + 1) + 4, at(i + w - 1) + 4);
  }
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && at(y * w + x) <= OFFSET * 3;

  // Directed boundary edges between cell corners (inside kept on the left), linked into loops.
  const V = w + 1;
  const next = new Map<number, number[]>();
  const add = (ax: number, ay: number, bx: number, by: number) => {
    const k = ay * V + ax, list = next.get(k);
    if (list) list.push(by * V + bx); else next.set(k, [by * V + bx]);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    if (!inside(x, y - 1)) add(x + 1, y, x, y);
    if (!inside(x, y + 1)) add(x, y + 1, x + 1, y + 1);
    if (!inside(x - 1, y)) add(x, y, x, y + 1);
    if (!inside(x + 1, y)) add(x + 1, y + 1, x + 1, y);
  }
  const posts: { x: number; y: number }[] = [];
  const rails: [number, number][] = [];
  for (const start of [...next.keys()]) {
    const loop: { x: number; y: number }[] = [];
    let k = start;
    for (;;) {
      const to = next.get(k)?.pop();
      if (to === undefined) break;
      loop.push({ x: k % V + ox, y: Math.floor(k / V) + oy });
      k = to;
    }
    if (loop.length < MIN_LOOP) continue;
    const line = resample(smooth(loop));
    const base = posts.length;
    const open = (p: { x: number; y: number } | undefined) => !p || Math.hypot(p.x - ENTRY.x, p.y - ENTRY.y) < ENTRY.r;
    line.forEach((p, i) => {
      posts.push(p);
      if (!open(p) && !open(line[(i + 1) % line.length])) rails.push([base + i, base + (i + 1) % line.length]);
    });
  }
  return { posts, rails };
}

// Circular box blur, three passes, so pixel stair-steps become one even curve.
function smooth(loop: { x: number; y: number }[]) {
  const n = loop.length, r = Math.min(SMOOTH, Math.floor((n - 1) / 2));
  let xs = loop.map(p => p.x), ys = loop.map(p => p.y);
  const blur = (v: number[]) => {
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += v[(i + n) % n] ?? 0;
    return v.map((_, i) => {
      const out = sum / (2 * r + 1);
      sum += (v[(i + r + 1) % n] ?? 0) - (v[(i - r + n) % n] ?? 0);
      return out;
    });
  };
  for (let pass = 0; pass < 3; pass++) { xs = blur(xs); ys = blur(ys); }
  return xs.map((x, i) => ({ x, y: ys[i] ?? 0 }));
}

// Evenly spaced posts along the closed loop.
function resample(loop: { x: number; y: number }[]) {
  const seg = loop.map((p, i) => { const q = loop[(i + 1) % loop.length] ?? p; return Math.hypot(q.x - p.x, q.y - p.y); });
  const total = seg.reduce((a, b) => a + b, 0);
  const count = Math.max(3, Math.round(total / SPACING)), step = total / count;
  const out: { x: number; y: number }[] = [];
  let i = 0, walked = 0;
  for (let n = 0; n < count; n++) {
    const target = n * step;
    while (walked + (seg[i] ?? 0) < target && i < loop.length - 1) { walked += seg[i] ?? 0; i++; }
    const p = loop[i], q = loop[(i + 1) % loop.length];
    if (!p || !q) continue;
    const t = seg[i] ? (target - walked) / (seg[i] ?? 1) : 0;
    out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  }
  return out;
}
