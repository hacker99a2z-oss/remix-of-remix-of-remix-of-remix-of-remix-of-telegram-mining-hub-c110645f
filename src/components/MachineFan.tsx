import { useEffect, useRef } from "react";

// The dark round opening on top of the mining machine in the map picture (world px).
const HOLE = { cx: 262, cy: 247, rx: 29, ry: 10 };
const BOX = { left: HOLE.cx - 32, top: HOLE.cy - 13, width: 64, height: 26 };
const SCALE = 4;
const BLADES = 4;
// Top speed in rad/s, and how gently it is approached: the fan turns slowly first, then races.
const MAX_SPEED = 16, SPIN_UP = .38, SPIN_DOWN = .8;

/** A metal fan lying inside the machine's top opening; it spins up slowly while mining is ON. */
export function MachineFan({ on }: { on: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onRef = useRef(on);
  onRef.current = on;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = BOX.width * SCALE;
    canvas.height = BOX.height * SCALE;
    const cx = (HOLE.cx - BOX.left) * SCALE, cy = (HOLE.cy - BOX.top) * SCALE;
    const rx = HOLE.rx * SCALE, ry = HOLE.ry * SCALE;

    const blade = () => {
      const metal = ctx.createLinearGradient(0, -.3, 0, .3);
      metal.addColorStop(0, "#f2f5f7");
      metal.addColorStop(.5, "#aab6bf");
      metal.addColorStop(1, "#56636d");
      ctx.beginPath();
      ctx.moveTo(.12, -.06);
      ctx.bezierCurveTo(.32, -.4, .8, -.42, .95, -.12);
      ctx.quadraticCurveTo(1, 0, .93, .1);
      ctx.bezierCurveTo(.78, .3, .32, .28, .12, .06);
      ctx.closePath();
      ctx.fillStyle = metal;
      ctx.fill();
      ctx.lineWidth = .025;
      ctx.strokeStyle = "rgba(12, 18, 24, .75)";
      ctx.stroke();
    };

    const draw = (angle: number, speed: number) => {
      const blur = Math.min(1, speed / MAX_SPEED);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      // Nothing is drawn outside the opening, so the rim in the picture stays in front.
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(cx, cy + ry * .12);
      ctx.scale(rx * .9, ry * .9);
      // At speed the blades smear into a soft silver disc.
      if (blur > .05) {
        ctx.beginPath();
        ctx.arc(0, 0, .95, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(190, 202, 210, ${.4 * blur})`;
        ctx.fill();
      }
      ctx.rotate(angle);
      ctx.globalAlpha = 1 - .5 * blur;
      for (let i = 0; i < BLADES; i++) { ctx.save(); ctx.rotate(i * Math.PI * 2 / BLADES); blade(); ctx.restore(); }
      ctx.globalAlpha = 1;
      const hub = ctx.createRadialGradient(-.05, -.05, .02, 0, 0, .2);
      hub.addColorStop(0, "#eef2f4");
      hub.addColorStop(1, "#39434b");
      ctx.beginPath();
      ctx.arc(0, 0, .2, 0, Math.PI * 2);
      ctx.fillStyle = hub;
      ctx.fill();
      ctx.restore();
      canvas.dataset["angle"] = angle.toFixed(3);
      canvas.dataset["speed"] = speed.toFixed(2);
    };

    let raf = 0, angle = .4, speed = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      const target = onRef.current ? MAX_SPEED : 0;
      speed += (target - speed) * (1 - Math.exp(-(target > speed ? SPIN_UP : SPIN_DOWN) * dt));
      if (speed > .03 || target > 0) {
        angle = (angle + speed * dt) % (Math.PI * 2);
        draw(angle, speed);
      } else if (speed !== 0) { speed = 0; draw(angle, 0); }
      raf = requestAnimationFrame(tick);
    };
    draw(angle, 0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" data-testid="machine-fan" className="pointer-events-none absolute z-10" style={BOX} />;
}
