import frames from '@/assets/palace-flag-frames.webp.asset.json';

// The red flags' cloth, cut off the wall and castle sprites (which keep only the bare poles) and
// redrawn as one wind cycle: a sheet of 8 rows (one per flag) x 24 frames of 98 x 76 sprite px.
// The sheet slides one cell per step, so a flag is a single element and nothing else is redrawn.
const CELL = { w: 98, h: 76, frames: 24, rows: 8 } as const;

type Props = {
  row: number;
  /** Sprite px of the cell's top-left corner inside its parent sprite. */
  x: number;
  y: number;
  /** Map px per sprite px of the parent sprite. */
  kx: number;
  ky: number;
  /** Map px of the parent sprite's top-left corner (0 when mounted inside the sprite's own box). */
  left?: number;
  top?: number;
  zIndex?: number;
};

export function PalaceFlag({ row, x, y, kx, ky, left = 0, top = 0, zIndex }: Props) {
  const w = CELL.w * kx;
  const h = CELL.h * ky;
  return (
    <div data-testid="palace-flag" aria-hidden="true" className="pointer-events-none absolute overflow-hidden"
      style={{ left: left + x * kx, top: top + y * ky, width: w, height: h, ...(zIndex === undefined ? {} : { zIndex }) }}>
      <img src={frames.url} alt="" draggable={false} className="palace-flag-frames absolute left-0 max-w-none"
        style={{ top: -row * h, width: w * CELL.frames, height: h * CELL.rows, animationDelay: `${-row * 0.37}s` }} />
    </div>
  );
}
