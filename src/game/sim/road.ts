import rows from './road-mask.json';
import { isWalkingObstacle, walkingRows } from './walking-area';
const walkableRows = walkingRows;

// Interpolate matching native rows so the grass edge is a slope, not pixel stairs.
function spansAt(y: number, source = walkableRows): number[][] {
  const index = Math.floor(y), a = source[index], b = source[index + 1];
  if (!a || !b || a.length !== b.length) return source[Math.round(y)] ?? [];
  const t = y - index;
  return a.map((span, i) => {
    const next = b[i];
    if (!next || span[0] === undefined || span[1] === undefined || next[0] === undefined || next[1] === undefined) return span;
    return [span[0] + (next[0] - span[0]) * t, span[1] + (next[1] - span[1]) * t];
  });
}

type Point = { x: number; y: number };
// Current 1400 × 1281 map: only dirt, never the fenced grass or race track.
export function isOnRoad(x: number, y: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  return spansAt(y, rows).some(([left, right]) =>
    left !== undefined && right !== undefined && x >= left - .5 && x <= right + .5,
  ) ?? false;
}

/** Shoe-safe road or fenced field; scenery and closed fence edges are excluded. */
export function isWalkable(x: number, y: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  return !isWalkingObstacle(x, y) && spansAt(y).some(([left, right]) => left !== undefined && right !== undefined && x >= left - .5 && x <= right + .5);
}

export function nearestRoadPoint(point: Point, localRadius?: number): Point {
  if (isWalkable(point.x, point.y)) return point;
  let best = point;
  let distance = Infinity;
  const first = localRadius === undefined ? 0 : Math.max(0, Math.floor(point.y - localRadius));
  const last = localRadius === undefined ? walkableRows.length - 1 : Math.min(walkableRows.length - 1, Math.ceil(point.y + localRadius));
  const consider = (x: number, y: number) => {
    if (!isWalkable(x, y)) return;
    const d = (x - point.x) ** 2 + (y - point.y) ** 2;
    if (d < distance) { best = { x, y }; distance = d; }
  };
  for (const [left, right] of spansAt(point.y)) {
    if (left !== undefined && right !== undefined) consider(Math.max(left - .499, Math.min(right + .499, point.x)), point.y);
  }
  for (let y = first; y <= last; y++) {
    for (const [left, right] of walkableRows[y] ?? []) {
      if (left === undefined || right === undefined) continue;
      const next = {
        x: Math.max(left - .499, Math.min(right + .499, point.x)),
        y: Math.max(y - .499, Math.min(y + .499, point.y)),
      };
      consider(next.x, next.y);
      const following = walkableRows[y + 1];
      const current = walkableRows[y];
      if (following && current && following.length === current.length) {
        const i = current.findIndex(span => span[0] === left && span[1] === right);
        const nextSpan = following[i];
        if (!nextSpan) continue;
        for (const side of [0, 1]) {
          const start = side === 0 ? left - .499 : right + .499;
          const end = nextSpan[side];
          if (end === undefined) continue;
          const vx = end + (side === 0 ? -.499 : .499) - start;
          const t = Math.max(0, Math.min(1, ((point.x - start) * vx + point.y - y) / (vx * vx + 1)));
          consider(start + vx * t, y + t);
        }
      }
    }
  }
  return best;
}

export function moveOnRoad(point: Point, dx: number, dy: number): Point {
  let next = isWalkable(point.x, point.y) ? point : nearestRoadPoint(point);
  // Sub-pixel sweeps cannot skip a grass strip; projection slides at the edge.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .75));
  for (let i = 0; i < steps; i++) {
    const sx = dx / steps, sy = dy / steps;
    const wanted = { x: next.x + sx, y: next.y + sy };
    let best = nearestRoadPoint(wanted, 2);
    let progress = (best.x - next.x) * sx + (best.y - next.y) * sy;
    // A one-pixel inward notch must not cancel movement along the road.
    // Keep the requested forward row when its edge is within this swept step.
    for (const [left, right] of spansAt(wanted.y)) {
      if (left === undefined || right === undefined) continue;
      const x = Math.max(left - .499, Math.min(right + .499, wanted.x));
      if (Math.abs(x - next.x) > Math.abs(sx) + Math.abs(sy) + .01) continue;
      const score = (x - next.x) * sx + sy * sy;
      const followsEdge = Math.abs(sy) > 0 && Math.abs(best.y - wanted.y) > .001;
      if ((score > progress || followsEdge) && isWalkable(x, wanted.y)) { best = { x, y: wanted.y }; progress = score; }
    }
    if (isWalkable(best.x, best.y) && Math.hypot(best.x-next.x, best.y-next.y) <= Math.hypot(sx,sy) + .05) next = best;
  }
  return next;
}