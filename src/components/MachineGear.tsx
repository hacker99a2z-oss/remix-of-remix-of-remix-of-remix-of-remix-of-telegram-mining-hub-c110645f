import { useEffect, useRef, useState } from "react";
import bodyAsset from "@/assets/mining_machine_blades_only.png.asset.json";

// Native-map placement aligned to the machine body, rails and water pipe.
const BOX = { left: 267, top: 227, width: 139, height: 86 };
// Rotor geometry in the original 124 × 77 fan coordinate system.
const SOURCE = { width: 124, height: 77 };
const ROTOR = { cx: 62, cy: 26, rx: 49, ry: 26 };
const SCALE = 3;
const MAX_SPEED = 4.5;
const FAN_SIZE = .8;

type SmokePuff = { id: number; dx: number; opacity: number; size: number };

function MachineSmoke({ on }: { on: boolean }) {
  const [puffs, setPuffs] = useState<SmokePuff[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    if (!on) return;
    const started = performance.now();
    const emit = () => {
      const id = nextId.current++;
      // Density and opacity build gently over the first 4.5 seconds of mining.
      const strength = Math.min(1, .25 + (performance.now() - started) / 4500 * .75);
      setPuffs(current => [...current.slice(-13), {
        id,
        dx: -18 + (id % 3) * 6,
        opacity: .45 + strength * .45,
        size: .75 + strength * .25,
      }]);
    };
    emit();
    const interval = setInterval(emit, 360);
    // OFF stops emission only: existing puffs keep rising until their own animation ends.
    return () => clearInterval(interval);
  }, [on]);

  if (puffs.length === 0) return null;
  return <div aria-hidden="true" data-testid="machine-smoke" data-emitting={on} className="pointer-events-none absolute z-30" style={{ left: 430, top: 225 }}>
    {puffs.map(puff => <span
      key={puff.id}
      className="machine-smoke"
      onAnimationEnd={() => setPuffs(current => current.filter(item => item.id !== puff.id))}
      style={{
        ['--dx' as string]: `${puff.dx}px`,
        ['--puff-opacity' as string]: String(puff.opacity),
        ['--puff-mid' as string]: String(puff.opacity * .62),
        ['--puff-start' as string]: String(.4 * puff.size),
        ['--puff-end' as string]: String(3.2 * puff.size),
      }}
    />)}
  </div>;
}

export function MachineGear({ on }: { on: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onRef = useRef(on);
  onRef.current = on;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    canvas.width = BOX.width * SCALE;
    canvas.height = BOX.height * SCALE;
    const xScale = canvas.width / SOURCE.width;
    const yScale = canvas.height / SOURCE.height;
    const cx = ROTOR.cx * xScale;
    const cy = ROTOR.cy * yScale;
    const rx = ROTOR.rx * xScale;
    const ry = ROTOR.ry * yScale;

    // Symmetric blade along +x so no pose leans to one side; FAN_SIZE shrinks it inside the opening.
    const drawBlade = () => {
      const metal = ctx.createLinearGradient(0, -.2, 0, .2);
      metal.addColorStop(0, "#eef2f4");
      metal.addColorStop(.45, "#aeb9c1");
      metal.addColorStop(1, "#4a5660");
      ctx.beginPath();
      ctx.moveTo(.1, -.07);
      ctx.bezierCurveTo(.3, -.42, .8, -.42, .92, -.1);
      ctx.quadraticCurveTo(.98, 0, .92, .1);
      ctx.bezierCurveTo(.8, .36, .3, .34, .1, .07);
      ctx.closePath();
      ctx.fillStyle = metal;
      ctx.fill();
      ctx.lineWidth = .02;
      ctx.strokeStyle = "rgba(13, 20, 26, .8)";
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(.2, -.08);
      ctx.quadraticCurveTo(.55, -.18, .82, -.08);
      ctx.lineWidth = .02;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(255, 255, 255, .45)";
      ctx.stroke();
    };

    const draw = (angle: number) => {
      // Transparent canvas: no grille, rim, hub, guard or stationary metal is drawn.
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Round off the opening's flat top: paint metal over the top corners and a rim along the ellipse.
      const oy = cy + ry * .06, ory = ry * .92;
      if (cover) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, canvas.width, oy);
        ctx.clip();
        ctx.beginPath();
        ctx.rect(0, 0, canvas.width, canvas.height);
        ctx.ellipse(cx, oy, rx, ory, 0, 0, Math.PI * 2, true);
        ctx.clip("evenodd");
        ctx.drawImage(cover, 0, 0);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.ellipse(cx, oy, rx, ory, 0, Math.PI, Math.PI * 2);
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#a9b4bb";
      ctx.stroke();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx * FAN_SIZE, ry * FAN_SIZE);
      ctx.rotate(angle);
      ctx.shadowColor = "rgba(0, 0, 0, .42)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      for (let blade = 0; blade < 3; blade++) {
        ctx.save();
        ctx.rotate(blade * Math.PI * 2 / 3);
        drawBlade();
        ctx.restore();
      }
      // Small centre hub so the blades read as one balanced rotor.
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(0, 0, .14, 0, Math.PI * 2);
      const hub = ctx.createRadialGradient(-.04, -.04, .01, 0, 0, .14);
      hub.addColorStop(0, "#dfe5e8");
      hub.addColorStop(1, "#3a444c");
      ctx.fillStyle = hub;
      ctx.fill();
      ctx.restore();
      canvas.dataset['angle'] = String(angle);
      canvas.dataset['sceneReady'] = 'true';
    };

    // Metal-coloured copy of only the dark opening pixels, used to hide its flat top corners.
    let cover: HTMLCanvasElement | null = null;
    const body = new Image();
    body.crossOrigin = "anonymous";
    body.onload = () => {
      const c = document.createElement("canvas");
      c.width = canvas.width; c.height = canvas.height;
      const g = c.getContext("2d");
      if (!g) return;
      // Body sits at (215,214) size 244x253 in map space; this canvas starts at BOX.
      const sx = body.naturalWidth / 244, sy = body.naturalHeight / 253;
      g.drawImage(body, (BOX.left - 215) * sx, (BOX.top - 214) * sy, BOX.width * sx, BOX.height * sy, 0, 0, c.width, c.height);
      const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const dark = d[i + 3]! > 200 && d[i]! + d[i + 1]! + d[i + 2]! < 110;
        if (dark) { const y = i / 4 / c.width / c.height; d[i] = 118 - y * 40; d[i + 1] = 131 - y * 40; d[i + 2] = 140 - y * 40; } else d[i + 3] = 0;
      }
      g.putImageData(img, 0, 0);
      cover = c;
      draw(angle);
    };
    body.src = bodyAsset.url;

    let raf = 0;
    let angle = 0, speed = 0, last = performance.now();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const tick = (now: number) => {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      speed += ((onRef.current && !reducedMotion.matches ? MAX_SPEED : 0) - speed) * Math.min(1, dt * 3.2);
      if (speed > .005) {
        angle = (angle + speed * dt) % (Math.PI * 2);
        draw(angle);
      } else speed = 0;
      raf = requestAnimationFrame(tick);
    };
    draw(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <>
    {/* The original grille, rim, hub and baked blades are removed from this body. */}
    <img src={bodyAsset.url} alt="" aria-hidden="true" draggable={false} data-testid="machine-body" className="pointer-events-none absolute" style={{ left: 215, top: 214, width: 244, height: 253 }} />
    <MachineSmoke on={on} />
    <canvas ref={canvasRef} aria-hidden="true" data-testid="machine-gear" className="pointer-events-none absolute" style={BOX} />
  </>;
}
