import { useEffect, useRef } from 'react';
import { WaterWorker3D } from './WaterWorker3D';
import { deliveryAt, type DeliveryState } from '@/lib/water-delivery';

const ACTOR_HALF_WIDTH = 66;
const ACTOR_FEET_Y = 119;

export function WaterCarrier() {
  const actorRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const bucketRef = useRef<SVGSVGElement>(null);
  const waterRef = useRef<SVGEllipseElement>(null);
  const stateRef = useRef<DeliveryState>(deliveryAt(0));
  const debugTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (import.meta.env.DEV) {
      (window as unknown as { __waterWorker: unknown }).__waterWorker = {
        get state() { return stateRef.current; },
        seek: (seconds: number) => { debugTimeRef.current = seconds; },
        resume: () => { debugTimeRef.current = null; },
      };
    }
    const actor = actorRef.current;
    const scene = sceneRef.current;
    const bucket = bucketRef.current;
    const water = waterRef.current;
    if (!actor || !scene || !bucket || !water) return;
    let raf = 0;
    const start = performance.now();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = (now: number) => {
      const state = deliveryAt(debugTimeRef.current ?? (now - start) / 1000);
      stateRef.current = state;
      actor.style.transform = `translate(${state.x - ACTOR_HALF_WIDTH}px, ${state.y - ACTOR_FEET_Y}px)`;

      const bob = state.speed > .05 && !reduced ? -Math.abs(Math.sin(state.phi)) * .8 : 0;
      const left = Math.cos(state.heading) < -.2;
      let bucketX = state.x + (left ? -13 : 13);
      let bucketY = state.y - 8 + bob;
      let tilt = Math.sin(state.phi) * Math.min(3, state.speed * 3);
      if (state.phase === 'filling') {
        bucketX = 344;
        bucketY = 403 - (1 - state.groundBlend) * 14;
        tilt = 0;
      }
      if (state.phase === 'pouring') {
        const tip = Math.min(1, state.tilt);
        bucketX = state.x - 13 - tip * 9;
        bucketY = state.y - 8 - tip * 4;
        tilt = -tip * 65;
      }
      bucket.style.transform = `translate(${bucketX - 12}px, ${bucketY - 28}px) rotate(${tilt}deg)`;
      bucket.style.zIndex = Math.sin(state.heading) < -.2 ? '1' : '3';
      water.style.opacity = String(state.waterLevel);
      water.setAttribute('ry', String(1 + state.waterLevel * 2));

      scene.dataset['phase'] = state.phase;
      scene.dataset['action'] = state.action;
      scene.dataset['tapRunning'] = String(state.tapRunning);
      scene.dataset['pourRunning'] = String(state.pourRunning);
      scene.dataset['gateOpen'] = String(state.phase === 'filling');
      actor.dataset['x'] = state.x.toFixed(1);
      actor.dataset['y'] = state.y.toFixed(1);
      actor.dataset['bucket'] = state.waterLevel > .01 ? 'full' : 'empty';
      actor.dataset['onSteps'] = String(state.onSteps);
      actor.dataset['step'] = String(state.step);
      actor.dataset['foot'] = state.leadFoot;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div ref={sceneRef} className="water-delivery-scene pointer-events-none absolute inset-0" data-phase="filling" data-gate-open="true" aria-label="3D worker collecting pond water, carrying it to the mining machine and pouring it into the inlet">
      <svg className="pond-access" viewBox="0 0 80 65" aria-label="Pond water collection gate">
        <path className="dock-edge" d="M8 37 36 13 68 29 39 55Z" />
        <path className="dock-top" d="M8 32 36 8 68 24 39 50Z" />
        {[0, 1, 2, 3, 4].map((i) => <path key={i} className="dock-seam" d={`M${14 + i * 6} ${27 - i * 5}l31 17`} />)}
        <path className="gate-post" d="M32 10V-7m35 35V10" />
        <g className="pond-gate"><path className="gate-rail-shadow" d="m34 0 31 17m-31-10 31 17" /><path className="gate-rail" d="m34-2 31 17m-31-10 31 17" /><path className="gate-brace" d="m35 10 29 3" /></g>
      </svg>
      <svg className="machine-water-inlet" viewBox="0 0 34 38" aria-label="Mining machine water inlet">
        <path className="inlet-body" d="M3 9 8 24 23 24 29 9M15 24V35H3" />
        <ellipse className="inlet-rim" cx="16" cy="9" rx="13" ry="6" />
        <ellipse className="inlet-water" cx="16" cy="9" rx="9" ry="3" />
      </svg>
      <div className="pond-ripple" />
      <svg className="pond-pump" viewBox="0 0 30 50" aria-label="Pond tap filling the bucket">
        <path className="pump-pipe" d="M8 59V15Q8 8 15 8H23V14" />
        <path className="pump-handle" d="M5 8 1 1m4 7h11" />
        <ellipse className="pump-base" cx="8" cy="58" rx="6" ry="3" />
        <path className="pump-flow" d="M23 14V44" />
      </svg>
      <div className="inlet-splash"><i /><i /><i /></div>
      <svg className="pour-stream" viewBox="0 0 35 35"><path d="M12 6Q6 19 17 28" /></svg>
      <div ref={actorRef} className="water-carrier" data-testid="water-carrier" data-scene-ready="false">
        <WaterWorker3D stateRef={stateRef} onReady={() => {
          if (actorRef.current) actorRef.current.dataset['sceneReady'] = 'true';
        }} />
      </div>
      <svg ref={bucketRef} className="delivery-bucket" viewBox="0 0 24 28" aria-label="Water bucket">
        <path className="bucket-handle" d="M3 10V6C3-1 21-1 21 6V10" />
        <path className="bucket-body" d="M2 9 5 25Q12 29 19 25L22 9Z" />
        <path className="bucket-band" d="m4 20q8 5 16 0m-17-7q9 5 18 0" />
        <ellipse className="bucket-rim" cx="12" cy="9" rx="10" ry="4" />
        <ellipse ref={waterRef} className="bucket-water" cx="12" cy="9" rx="8" ry="3" />
      </svg>
    </div>
  );
}
