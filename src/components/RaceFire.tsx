import { useEffect, useRef, type RefObject } from 'react';
import type { CarState } from '@/game/sim/car';
import { CAR_SCALE } from '@/game/sim/car';
import { CRASH_BLINK, RACE_MAX_SPEED, raceImpact, raceCarVisible, type RaceState, type RaceInput } from '@/game/sim/race';

declare global {
  interface Window {
    __race?: {
      state: RaceState; pedals: RaceInput; enter: () => void;
      place: (s: number, speed: number, fire?: number) => void;
      sim: (seconds: number, input: RaceInput) => void;
      resume: () => void;
    };
  }
}

const SIZE = 360, HALF = SIZE / 2;
const TILT = Math.sin(62 * Math.PI / 180);

/** Rear-attached exhaust jet and impact sparks; the race stepper draws the same simulation state, without a second clock. */
export function RaceFire({ race, car, draw }: {
  race: RefObject<RaceState>; car: RefObject<CarState>; draw: RefObject<(() => void) | null>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    draw.current = () => {
      const r = race.current, c = car.current, strength = r.fire;
      const hit = raceImpact(r), crashing = r.crash > 0;
      const anchor = crashing ? hit.base : c;
      el.style.transform = `translate3d(${anchor.x - HALF}px, ${anchor.y - HALF}px, 0)`;
      el.dataset['phase'] = !crashing ? 'driving' : hit.impactAge < 0 ? 'skid' : r.crash <= CRASH_BLINK ? 'recovery' : 'impact';
      el.dataset['tyres'] = '0';
      el.dataset['boost'] = !crashing && strength > 0 && r.speed > RACE_MAX_SPEED ? '1' : '0';
      el.style.zIndex = String(Math.round(c.y) + 1);
      el.dataset['fire'] = strength.toFixed(3);
      el.dataset['crash'] = r.crash > 0 ? '1' : '0';
      el.dataset['speed'] = r.speed.toFixed(1);
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.save();
      ctx.translate(HALF + c.x - anchor.x, HALF + c.y - anchor.y);
      ctx.scale(1, TILT);
      ctx.rotate(c.heading);
      // heading zero faces up: +y is the exhaust behind the rear wing.
      const rear = 31 * CAR_SCALE, time = still ? 0 : r.clock;
      if (strength > .001 && raceCarVisible(r)) {
        ctx.globalCompositeOperation = 'lighter';
        const length = 4 + 42 * strength;
        const glow = ctx.createRadialGradient(0, rear + length * .3, 0, 0, rear + length * .3, length * .7);
        glow.addColorStop(0, `rgba(255,125,20,${.18 * strength})`);
        glow.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(-length, rear - length * .4, length * 2, length * 1.7);
        // Three small tongues fill out into one compact jet without moving its anchor.
        for (let layer = 0; layer < 3; layer++) {
          ctx.save();
          ctx.translate((layer - 1) * (2.8 - strength * 1.2), 0);
          const len = length * (layer === 1 ? 1 : .7), width = 1 + 3 * strength;
          const sway = still ? 0 : Math.sin(time * 4 + layer * 2) * .25;
          const jet = ctx.createLinearGradient(0, rear, 0, rear + len);
          jet.addColorStop(0, layer > 2 ? '#fffce0' : '#ffd465');
          jet.addColorStop(.24, layer > 2 ? '#fff1a0' : '#ffb52b');
          jet.addColorStop(.65, '#ff6415');
          jet.addColorStop(1, 'rgba(230,35,0,0)');
          ctx.globalAlpha = strength * (.85 - layer * .08);
          ctx.fillStyle = jet;
          ctx.beginPath();
          ctx.moveTo(-width * .35, rear);
          ctx.bezierCurveTo(-width, rear + len * .25, -width + sway, rear + len * .6, sway, rear + len);
          ctx.bezierCurveTo(width + sway, rear + len * .55, width, rear + len * .15, width * .35, rear);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        if (!still) for (let i = 0; i < 6; i++) {
          const age = (time * (1.2 + i * .03) + i * .618) % 1;
          ctx.globalAlpha = strength * (1 - age);
          ctx.fillStyle = i % 2 ? '#ffe59a' : '#ff8c25';
          ctx.beginPath();
          ctx.arc(Math.sin(i * 13) * (2 + age * 5), rear + length * (.2 + age * .9), 1.3 * (1 - age), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      if (crashing) {
        ctx.save();
        ctx.translate(HALF, HALF);
        // Twin rubber trails show the car leaving its racing line for the wall.
        const skid = Math.min(1, hit.elapsed / hit.skidDuration);
        ctx.strokeStyle = 'rgba(18,18,23,.65)'; ctx.lineWidth = 3;
        for (const side of [-1, 1]) {
          const ox = Math.cos(hit.base.heading) * side * 9, oy = Math.sin(hit.base.heading) * side * 9;
          ctx.beginPath(); ctx.moveTo(ox, oy);
          ctx.lineTo(ox + hit.dx * skid, oy + hit.dy * skid);
          ctx.stroke();
        }
        const age = Math.max(0, hit.impactAge);
        if (hit.impactAge >= 0 && age < .7) {
          // Blast at the tyre wall: expanding fireball with a smoky rim.
          const t = age / .7, radius = 10 + 48 * Math.sqrt(t);
          const ball = ctx.createRadialGradient(hit.dx, hit.dy, 0, hit.dx, hit.dy, radius);
          ball.addColorStop(0, `rgba(255,250,215,${1 - t})`);
          ball.addColorStop(.35, `rgba(255,170,40,${.95 * (1 - t)})`);
          ball.addColorStop(.75, `rgba(220,60,10,${.7 * (1 - t)})`);
          ball.addColorStop(1, 'rgba(40,30,30,0)');
          ctx.globalAlpha = 1; ctx.fillStyle = ball;
          ctx.beginPath(); ctx.arc(hit.dx, hit.dy, radius, 0, Math.PI * 2); ctx.fill();
        }
        if (hit.impactAge >= 0 && age < .6) {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - age / .6;
          ctx.strokeStyle = '#ffd77b'; ctx.lineWidth = 2;
          for (let i = 0; i < 18; i++) {
            const angle = i * 2.399, radius = 7 + age * (60 + i % 4 * 16);
            ctx.beginPath(); ctx.moveTo(hit.dx + Math.cos(angle) * radius, hit.dy + Math.sin(angle) * radius);
            ctx.lineTo(hit.dx + Math.cos(angle) * (radius + 7), hit.dy + Math.sin(angle) * (radius + 7)); ctx.stroke();
          }
        }
        ctx.restore();
      }
    };
    draw.current();
    return () => { draw.current = null; };
  }, [race, car, draw]);
  return <canvas ref={canvas} width={SIZE} height={SIZE} data-testid="race-fire" aria-hidden="true"
    className="pointer-events-none absolute left-0 top-0" style={{ width: SIZE, height: SIZE }} />;
}