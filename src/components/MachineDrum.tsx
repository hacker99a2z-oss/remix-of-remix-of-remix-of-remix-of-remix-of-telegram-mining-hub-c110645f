import { useEffect, useRef } from "react";
import mapImage from "@/assets/mining_pond_map.png.asset.json";

// Drum geometry in world px of the map image (isometric cylinder band).
const CX = 356.5, R = 44;
const TOP_SIDE = 277, TOP_SAG = 15; // top edge: y = TOP_SIDE + TOP_SAG*cos
const BOT_SIDE = 300, BOT_SAG = 17;
const BOX = { left: 311, top: 274, width: 92, height: 46 };
const SCALE = 3;
const TEX_W = 240; // texels for half a turn
const TEX_H = 48;
// Match the top plate: one rigid drum, one angular speed and the same soft start/stop.
const MAX_SPEED = 4.5; // rad / s
const EASE = 3.2;

export function MachineDrum({ on }: { on: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onRef = useRef(on);
  onRef.current = on;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0;
    let cancelled = false;
    const img = new Image();
    img.src = mapImage.url;
    img.onload = () => {
      if (cancelled) return;
      const src = document.createElement("canvas");
      src.width = img.naturalWidth; src.height = img.naturalHeight;
      const sctx = src.getContext("2d")!;
      sctx.drawImage(img, 0, 0);
      const sd = sctx.getImageData(0, 0, src.width, src.height).data;
      const sample = (x: number, y: number, out: number[]) => {
        const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
        for (let c = 0; c < 3; c++) {
          const p = (yy: number, xx: number) => sd[(yy * src.width + xx) * 4 + c] ?? 0;
          out[c] = (p(y0, x0) * (1 - fx) + p(y0, x0 + 1) * fx) * (1 - fy) + (p(y0 + 1, x0) * (1 - fx) + p(y0 + 1, x0 + 1) * fx) * fy;
        }
      };
      // Unwrap the visible front half into a texture, mirror it to make a seamless full turn.
      const full = TEX_W * 2;
      const tex = new Float32Array(full * TEX_H * 3);
      const px = [0, 0, 0];
      for (let i = 0; i < TEX_W; i++) {
        const th = -Math.PI / 2 * 0.8 + (i / (TEX_W - 1)) * Math.PI * 0.8;
        const c = Math.cos(th);
        const x = CX + R * Math.sin(th);
        const t = TOP_SIDE + TOP_SAG * c, b = BOT_SIDE + BOT_SAG * c;
        // undo the baked side darkening a little
        const gain = 1 / (0.55 + 0.45 * Math.max(0.2, c));
        for (let j = 0; j < TEX_H; j++) {
          sample(x, t + (j / (TEX_H - 1)) * (b - t), px);
          for (const k of [i, full - 1 - i]) {
            const o = (j * full + k) * 3;
            tex[o] = px[0]! * gain; tex[o + 1] = px[1]! * gain; tex[o + 2] = px[2]! * gain;
          }
        }
      }

      const W = BOX.width * SCALE, H = BOX.height * SCALE;
      canvas.width = W; canvas.height = H;
      const out = ctx.createImageData(W, H);
      let angle = 0, speed = 0, last = performance.now();
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const draw = () => {
        const d = out.data;
        d.fill(0);
        for (let X = 0; X < W; X++) {
          const wx = BOX.left + (X + 0.5) / SCALE;
          const u = (wx - CX) / R;
          if (Math.abs(u) >= 1) continue;
          const th = Math.asin(u);
          const c = Math.cos(th);
          const t = TOP_SIDE + TOP_SAG * c, b = BOT_SIDE + BOT_SAG * c;
          let tu = ((th + angle) / (2 * Math.PI) + 0.25) * full;
          tu = ((tu % full) + full) % full;
          const ti = Math.floor(tu);
          const shade = 0.55 + 0.45 * c + 0.12 * Math.max(0, 1 - Math.abs(u + 0.25) * 3);
          const edgeA = Math.min(1, (1 - Math.abs(u)) * 40);
          for (let Y = 0; Y < H; Y++) {
            const wy = BOX.top + (Y + 0.5) / SCALE;
            if (wy < t - 0.5 || wy > b + 0.5) continue;
            const v = Math.min(TEX_H - 1, Math.max(0, ((wy - t) / (b - t)) * (TEX_H - 1)));
            const o = (Math.round(v) * full + ti) * 3;
            const a = Math.min(1, wy - t + 1, b - wy + 1) * edgeA;
            const p = (Y * W + X) * 4;
            d[p] = Math.min(255, tex[o]! * shade);
            d[p + 1] = Math.min(255, tex[o + 1]! * shade);
            d[p + 2] = Math.min(255, tex[o + 2]! * shade);
            d[p + 3] = 255 * a;
          }
        }
        ctx.putImageData(out, 0, 0);
      };
      const tick = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const target = onRef.current && !reducedMotion.matches ? MAX_SPEED : 0;
        speed += (target - speed) * Math.min(1, dt * EASE);
        if (Math.abs(speed) > 0.002) { angle += speed * dt; draw(); }
        raf = requestAnimationFrame(tick);
      };
      draw();
      raf = requestAnimationFrame(tick);
    };
    return () => { cancelled = true; cancelAnimationFrame(raf); };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="machine-drum"
      className="pointer-events-none absolute"
      style={BOX}
    />
  );
}
