import { useEffect, useRef, useState } from "react";
import nLogo from "@/assets/neno_logo.png.asset.json";
import { usePlans } from "@/game/plans";

// Tokens rise from inside the chimney smoke and disappear with it at the top.
const HOLE = { x: 430, y: 216 };

/** One +0.01 floats up each time the bought plan gives one; the plan itself credits the balance. */
export function MiningCoins() {
  const popped = usePlans().mining?.popped ?? 0;
  const seen = useRef(popped);
  const [pops, setPops] = useState<number[]>([]);
  useEffect(() => {
    if (popped > seen.current) setPops((p) => [...p.slice(-4), popped]);
    seen.current = popped;
  }, [popped]);
  return (
    <div className="pointer-events-none absolute z-40" style={{ left: HOLE.x, top: HOLE.y }}>
      {pops.map((k) => (
        <div key={k} className="mining-pop hud-text absolute flex items-center gap-[2px] whitespace-nowrap font-extrabold"
          onAnimationEnd={() => setPops((p) => p.filter((x) => x !== k))}>
          <span style={{ fontSize: 9 }}>+0.01</span>
          <img src={nLogo.url} alt="" className="h-[10px] w-[10px]" />
        </div>
      ))}
    </div>
  );
}
