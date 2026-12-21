import { useEffect, useRef, useState } from 'react';
import doorsArt from '@/assets/palace-gate-doors.png.asset.json';
import insideArt from '@/assets/palace-gate-inside.png.asset.json';
import { GATE_OPEN_DEG, gateLeafMatrix, gateSwingAngle, type GateSide } from '@/game/palace-gate';

// The wooden gate and the stone-and-blue arch over it, cut out of the wall sprite between the two
// posts as two leaves: the wall keeps a gap there and the leaves sit just under it, so closed they
// look exactly as painted. Tapping the gate swings both leaves (each with its half of the arch) inward
// on their outer hinges and shows the cobbled road between the posts.
// Rectangle of the leaf sheet in wall sprite px, and the hinge lines inside it.
const SHEET = { x: 445, y: 840, w: 140, h: 126, hinge: 2.5 } as const;
/** Leaf thickness in map px. */
const THICKNESS = 4;

type Props = {
  /** Map px of the wall sprite's top-left corner and map px per sprite px. */
  left: number; top: number; kx: number; ky: number;
  /** Stacking level of the wall band that holds the gate. */
  wallZ: number;
};

export function PalaceGate({ left, top, kx, ky, wallZ }: Props) {
  const [open, setOpen] = useState(false);
  const angle = useRef(0);
  const leaves = useRef<Record<GateSide, HTMLDivElement | null>>({ left: null, right: null });
  const edges = useRef<Record<GateSide, HTMLDivElement | null>>({ left: null, right: null });

  useEffect(() => {
    const draw = (deg: number) => {
      angle.current = deg;
      for (const side of ['left', 'right'] as const) {
        const el = leaves.current[side];
        if (!el) continue;
        const { a, b } = gateLeafMatrix(side, deg);
        el.style.transform = `matrix(${a}, ${b}, 0, 1, 0, 0)`;
        // A leaf turned away from the light is a little darker.
        el.style.filter = `brightness(${1 - .22 * (deg / GATE_OPEN_DEG)})`;
        el.dataset['angle'] = deg.toFixed(1);
        // The leaf's thickness: a darker copy beside it, toward the opening, widest when the leaf is edge-on.
        const edge = edges.current[side];
        const shift = THICKNESS * Math.sin((deg * Math.PI) / 180) * (side === 'left' ? 1 : -1);
        if (edge) edge.style.transform = `translate(${shift}px, 0) matrix(${a}, ${b}, 0, 1, 0, 0)`;
      }
    };
    const to = open ? GATE_OPEN_DEG : 0;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(to); return; }
    const from = angle.current;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const deg = gateSwingAngle(from, to, now - start);
      draw(deg);
      if (deg !== to) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const box = { left: left + SHEET.x * kx, top: top + SHEET.y * ky, width: SHEET.w * kx, height: SHEET.h * ky };
  const half = box.width / 2;
  const leaf = (side: GateSide, part: 'face' | 'edge') => (
    <div ref={el => { (part === 'face' ? leaves : edges).current[side] = el; }}
      data-testid={part === 'face' ? `palace-gate-leaf-${side}` : undefined}
      className="absolute top-0 overflow-hidden will-change-transform"
      style={{ left: side === 'left' ? 0 : half, width: half, height: box.height,
        transformOrigin: `${(side === 'left' ? SHEET.hinge : SHEET.w / 2 - SHEET.hinge) * kx}px 100%`,
        ...(part === 'edge' ? { filter: 'brightness(.7)' } : {}) }}>
      <img src={doorsArt.url} alt="" draggable={false} className="absolute top-0 max-w-none"
        style={{ left: side === 'left' ? 0 : -half, width: box.width, height: box.height }} />
    </div>
  );

  return (
    <>
      {/* The road lies on the ground: under everyone who walks there. The leaves stack with the wall. */}
      <img aria-hidden="true" src={insideArt.url} alt="" draggable={false} className="pointer-events-none absolute max-w-none"
        style={{ ...box, zIndex: 2 }} />
      <div aria-hidden="true" className="pointer-events-none absolute" style={{ ...box, zIndex: wallZ - 1 }}>
        {leaf('left', 'edge')}
        {leaf('right', 'edge')}
        {leaf('left', 'face')}
        {leaf('right', 'face')}
      </div>
      <button type="button" data-testid="palace-gate" aria-pressed={open}
        aria-label={open ? 'Close the palace gate' : 'Open the palace gate'}
        onClick={() => setOpen(v => !v)}
        className="absolute cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-ring"
        style={{ ...box, zIndex: wallZ + 1 }} />
    </>
  );
}
