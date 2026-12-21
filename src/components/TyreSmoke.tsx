import { useEffect, useRef, type RefObject } from 'react';
import { RACE_BOUNDS } from '@/game/sim/race';
import { puffLook, type Smoke } from '@/game/sim/tyre-smoke';

// Smoke may drift a little past the kerbs.
const PAD = 60;
const LEFT = RACE_BOUNDS.left - PAD, TOP = RACE_BOUNDS.top - PAD;
const WIDTH = RACE_BOUNDS.right - RACE_BOUNDS.left + PAD * 2, HEIGHT = RACE_BOUNDS.bottom - RACE_BOUNDS.top + PAD * 2;

/** Draws the braking smoke on the track in map coordinates, so it stays where the tyres left it. The race stepper calls draw once a frame. */
export function TyreSmoke({ smoke, draw }: { smoke: RefObject<Smoke>; draw: RefObject<(() => void) | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext('2d');
    if (!el || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // One soft round cloud, reused for every puff.
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const s = sprite.getContext('2d');
    if (!s) return;
    const g = s.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(250,250,250,1)');
    g.addColorStop(.45, 'rgba(232,232,232,.6)');
    g.addColorStop(1, 'rgba(215,215,215,0)');
    s.fillStyle = g;
    s.fillRect(0, 0, 64, 64);
    let dirty = false;
    draw.current = () => {
      const puffs = smoke.current.puffs;
      if (!puffs.length && !dirty) return;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      for (const p of puffs) {
        const { radius, alpha } = puffLook(p);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, p.x - LEFT - radius, p.y - TOP - radius, radius * 2, radius * 2);
      }
      ctx.globalAlpha = 1;
      dirty = puffs.length > 0;
      if (import.meta.env.DEV) el.dataset['puffs'] = String(puffs.length);
    };
    return () => { draw.current = null; };
  }, [smoke, draw]);
  return (
    <canvas ref={canvas} data-testid="tyre-smoke" aria-hidden="true" width={WIDTH} height={HEIGHT}
      className="pointer-events-none absolute" style={{ left: LEFT, top: TOP, width: WIDTH, height: HEIGHT, zIndex: 1300 }} />
  );
}
