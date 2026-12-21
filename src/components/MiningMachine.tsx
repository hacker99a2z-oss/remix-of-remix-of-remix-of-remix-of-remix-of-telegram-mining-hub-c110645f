import { useEffect, useRef, useState } from "react";
import machineAsset from "@/assets/machine-clean.png.asset.json";
import { Slider } from "@/components/ui/slider";

// Fan speed in degrees per second at full power; speed eases up/down so start and stop look smooth.
const FAN_MAX_SPEED = 540;
const FAN_EASE = 2.5;

type Props = { left: number; top: number; width: number };

export function MiningMachine({ left, top, width }: Props) {
  const [isOn, setIsOn] = useState(true);
  const bladesRef = useRef<SVGGElement>(null);
  const onRef = useRef(isOn);
  onRef.current = isOn;

  useEffect(() => {
    let angle = 0;
    let speed = 0;
    let lastTime = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const target = onRef.current ? FAN_MAX_SPEED : 0;
      speed += (target - speed) * (1 - Math.exp(-FAN_EASE * dt));
      angle = (angle + speed * dt) % 360;
      bladesRef.current?.setAttribute("transform", `rotate(${angle})`);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const blades = Array.from({ length: 10 }, (_, i) => i * 36);

  return (
    <div className="absolute" style={{ left, top, width }}>
      <img
        src={machineAsset.url}
        alt="Mining machine"
        draggable={false}
        className="pointer-events-none block w-full"
        style={{ filter: "drop-shadow(6px 10px 8px rgba(0,0,0,0.35))" }}
      />
      <svg
        viewBox="-100 -100 200 200"
        className="pointer-events-none absolute"
        style={{ left: "37.7%", top: "29.4%", width: "21%", height: "13.9%" }}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="fan-hub" cx="35%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#dfe6ff" />
            <stop offset="55%" stopColor="#7a8fd6" />
            <stop offset="100%" stopColor="#3b4a8a" />
          </radialGradient>
          <linearGradient id="fan-blade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#c9cfe0" />
            <stop offset="100%" stopColor="#8a93ad" />
          </linearGradient>
        </defs>
        <circle r="100" fill="#1c1f2b" />
        <g ref={bladesRef}>
          {blades.map((deg) => (
            <path
              key={deg}
              transform={`rotate(${deg})`}
              d="M 0 -30 C 18 -45 30 -70 22 -92 L 6 -94 C 4 -70 -4 -50 0 -30 Z"
              fill="url(#fan-blade)"
              stroke="#5b627a"
              strokeWidth="2"
            />
          ))}
        </g>
        <circle r="34" fill="url(#fan-hub)" stroke="#2c3566" strokeWidth="3" />
      </svg>
      <Slider
        data-map-control
        aria-label="Mining power controller"
        aria-valuetext={isOn ? "ON" : "OFF"}
        orientation="vertical"
        min={0}
        max={1}
        step={1}
        value={[isOn ? 1 : 0]}
        onValueChange={(value) => setIsOn(value[0] === 1)}
        className="mining-lever"
      />
      <button
        type="button"
        aria-label="Turn mining machine on"
        aria-pressed={isOn}
        
        onClick={() => setIsOn(true)}
        className="absolute cursor-pointer rounded-md"
        style={{ left: "34.9%", top: "71.3%", width: "16%", height: "8.9%" }}
      />
      <button
        type="button"
        aria-label="Turn mining machine off"
        aria-pressed={!isOn}
        
        onClick={() => setIsOn(false)}
        className="absolute cursor-pointer rounded-md"
        style={{ left: "34.9%", top: "81.2%", width: "16%", height: "8.5%" }}
      />
    </div>
  );
}
