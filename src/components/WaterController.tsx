import { useEffect, useRef, type RefObject } from "react";
import { WATER_KNOB, waterKnob } from "@/game/sim/keeper";
import type { MiningRuntime } from "@/game/sim/mining-runtime";

const KNOB = 12;
// World px of the painted ON (above) and OFF (below) words on the water machine's panel.
const ON_AT = { x: WATER_KNOB.x, y: 399 }, OFF_AT = { x: WATER_KNOB.x, y: 450 };

/**
 * The water machine's handle in its slot with the small ON (top) and OFF (bottom) signs.
 * ON glows green while water runs, OFF glows red while it is stopped.
 */
export function WaterController({ on, runtime }: { on: boolean; runtime: RefObject<MiningRuntime> }) {
  const knob = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    // Drawn by the keeper's stepper in the frame his hands move, so the handle never trails them.
    const rt = runtime.current;
    const draw = () => {
      const s = rt.keeper;
      const busy = s.phase === "reaching" || s.phase === "pushing" || s.phase === "releasing";
      const at = waterKnob(busy ? s.lever : on ? 1 : 0);
      if (knob.current) {
        knob.current.style.transitionDuration = busy ? "0ms" : "300ms";
        knob.current.style.transform = `translate(${at.x - KNOB / 2}px, ${at.y - KNOB / 2}px)`;
      }
    };
    rt.drawWaterLever = draw;
    draw();
    return () => { delete rt.drawWaterLever; };
  }, [runtime, on]);
  const rest = waterKnob(on ? 1 : 0);
  return (
    <div className="machine-controller" data-testid="water-controller" data-on={on} aria-hidden="true">
      <span className="water-slot" style={{ left: WATER_KNOB.x, top: WATER_KNOB.offY - WATER_KNOB.travel - 8, height: WATER_KNOB.travel + 16 }} />
      <span className="machine-sign" data-kind="on" data-lit={on} style={{ left: ON_AT.x, top: ON_AT.y }}>ON</span>
      <span className="machine-sign" data-kind="off" data-lit={!on} style={{ left: OFF_AT.x, top: OFF_AT.y }}>OFF</span>
      <span ref={knob} className="water-knob"
        style={{ width: KNOB, height: KNOB, transform: `translate(${rest.x - KNOB / 2}px, ${rest.y - KNOB / 2}px)` }} />
    </div>
  );
}
