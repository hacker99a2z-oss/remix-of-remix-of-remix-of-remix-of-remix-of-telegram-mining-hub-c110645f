import { useEffect, useRef, type RefObject } from "react";
import { LEVER_PIVOT, LEVER_RADIUS, LEVER_SWING } from "@/game/sim/miner";
import type { MiningRuntime } from "@/game/sim/mining-runtime";

// World px on the machine's front panel in the map picture.
const OFF_AT = { x: 240, y: 313 }, ON_AT = { x: 286, y: 313 };
const LAMP_Y = 340;
const KNOB = 11;

/**
 * The handle on the machine's front panel with its small OFF (left) and ON (right) signs.
 * OFF glows red while the machine is stopped, ON glows green while it runs.
 */
export function MachineController({ on, runtime }: { on: boolean; runtime: RefObject<MiningRuntime> }) {
  const arm = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    // Drawn by the miner's stepper in the frame his hands move, so the handle never trails them.
    const rt = runtime.current;
    const draw = () => {
      const s = rt.miner;
      const busy = s.phase === "reaching" || s.phase === "pushing" || s.phase === "releasing";
      const value = busy ? s.lever : on ? 1 : 0;
      if (arm.current) {
        arm.current.style.transitionDuration = busy ? "0ms" : "300ms";
        arm.current.style.transform = `translateX(-50%) rotate(${-LEVER_SWING + 2 * LEVER_SWING * value}deg)`;
      }
    };
    rt.drawLever = draw;
    draw();
    return () => { delete rt.drawLever; };
  }, [runtime, on]);

  return (
    <div className="machine-controller" data-testid="machine-controller" data-on={on} aria-hidden="true">
      <span className="machine-sign" data-kind="off" data-lit={!on} style={{ left: OFF_AT.x, top: OFF_AT.y }}>OFF</span>
      <span className="machine-sign" data-kind="on" data-lit={on} style={{ left: ON_AT.x, top: ON_AT.y }}>ON</span>
      <span className="machine-lamp" data-kind="off" data-lit={!on} style={{ left: OFF_AT.x + 1, top: LAMP_Y }} />
      <span className="machine-lamp" data-kind="on" data-lit={on} style={{ left: ON_AT.x - 1, top: LAMP_Y }} />
      <span className="machine-lever" style={{ left: LEVER_PIVOT.x, top: LEVER_PIVOT.y }}>
        <span ref={arm} className="machine-lever-arm"
          style={{ height: LEVER_RADIUS + KNOB / 2, transform: `translateX(-50%) rotate(${on ? LEVER_SWING : -LEVER_SWING}deg)` }}>
          <span className="machine-lever-rod" />
          <span className="machine-lever-knob" style={{ width: KNOB, height: KNOB }} />
        </span>
        <span className="machine-lever-base" />
      </span>
    </div>
  );
}
