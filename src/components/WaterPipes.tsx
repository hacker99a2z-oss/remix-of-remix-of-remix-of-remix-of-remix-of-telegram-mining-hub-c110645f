import { useEffect, useRef } from "react";
import glass from "@/assets/glass-pipe-pond.png.asset.json";
import gloss from "@/assets/pipe-gloss-pond.png.asset.json";
import { createPipeFill, stepPipeFill } from "@/game/sim/pipe-fill";

// World px of the pipe patch cut from the map picture, and the pipe's centreline:
// pond -> water machine -> mining machine. The patch runs past the bank so the glass
// pipe dips under the pond's surface.
const BOX = { left: 335, top: 250, width: 235, height: 350 };
// Light stickers on the glass so the empty pipe does not look bare: flow arrows
// (x, y, turn in degrees; 0 points right) and small water drops.
const ARROWS = [[359, 462, -90], [531, 350, -90], [415, 281, 180]] as const;
const DROPS = [[359, 432], [532, 322], [455, 281]] as const;
const PATH = "M360 506 L360 438 Q360 398 393 398 L505 398 Q533 398 533 372 L533 325 Q533 280 483 280 L344 280";

/**
 * The see-through pipe. Empty it shows the ground behind the glass; while the water
 * machine is ON, water creeps along it from the pond until the whole pipe is water.
 */
export function WaterPipes({ on }: { on: boolean }) {
  const reveal = useRef<SVGPathElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const live = useRef(on);
  live.current = on;
  useEffect(() => {
    const fill = createPipeFill();
    let frame = 0, last = performance.now();
    const tick = (now: number) => {
      stepPipeFill(fill, live.current, Math.min(.05, (now - last) / 1000));
      last = now;
      // The path has length 1: skip up to the back of the water, draw up to its front.
      reveal.current?.setAttribute("stroke-dasharray", `0 ${fill.tail} ${fill.head - fill.tail} 2`);
      if (root.current) { root.current.dataset["head"] = fill.head.toFixed(2); root.current.dataset["tail"] = fill.tail.toFixed(2); }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  const box = { left: BOX.left, top: BOX.top, width: BOX.width, height: BOX.height };
  return (
    <div ref={root} className="water-pipes" data-testid="water-pipes" data-on={on} style={box} aria-hidden="true">
      <img src={glass.url} width={BOX.width} height={BOX.height} alt="" draggable={false} />
      <svg viewBox={`${BOX.left} ${BOX.top} ${BOX.width} ${BOX.height}`} className="water-pipes-water"
        style={{ maskImage: `url(${glass.url})`, maskSize: "100% 100%" }}>
        <mask id="pipe-water-reveal" maskUnits="userSpaceOnUse" x={BOX.left} y={BOX.top} width={BOX.width} height={BOX.height}>
          <path ref={reveal} d={PATH} pathLength={1} fill="none" stroke="white" strokeWidth={46} strokeDasharray="0 0 0 2" />
        </mask>
        <g mask="url(#pipe-water-reveal)">
          <path d={PATH} className="water-pipes-body" />
          <path d={PATH} className="water-pipes-current" />
          <path d={PATH} className="water-pipes-bubbles" />
        </g>
        {ARROWS.map(([x, y, turn]) => (
          <path key={`a${x}-${y}`} className="water-pipes-arrow" transform={`translate(${x} ${y}) rotate(${turn})`} d="M-7 -5 L-2 0 L-7 5 M1 -5 L6 0 L1 5" />
        ))}
        {DROPS.map(([x, y]) => (
          <path key={`d${x}-${y}`} className="water-pipes-drop" transform={`translate(${x} ${y})`} d="M0 -6 C3 -2 4.5 0.5 4.5 2.5 A4.5 4.5 0 0 1 -4.5 2.5 C-4.5 0.5 -3 -2 0 -6 Z" />
        ))}
      </svg>
      <img src={gloss.url} width={BOX.width} height={BOX.height} alt="" draggable={false} />
    </div>
  );
}
