import { useCallback, useEffect, useRef, useState } from "react";
import { TabBar } from "./TabBar";
import { ReferPage } from "./ReferPage";
import { TaskPage } from "./TaskPage";
import { WithdrawPage } from "./WithdrawPage";
import { TelegramProfile } from "./TelegramProfile";
import { PlayerAccount } from "./PlayerAccount";
import type { MoveInput } from "@/game/sim/player";
import { PalaceBuildings } from './PalaceBuildings';
import { PalaceDecor } from './PalaceDecor';
import { DriveView3D } from "@/components/DriveView3D";
import { createCar } from "@/game/sim/car";
import mapImage from "@/assets/pinewood-map-left-cleared.webp.asset.json";
import { MAP_ART, WORLD } from "@/game/map-size";
import { MapWidthRuler } from "@/components/MapWidthRuler";
import { createMiningRuntime } from '@/game/sim/mining-runtime';
import { TransformWrapper, TransformComponent, type ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import { Button } from '@/components/ui/button';
import { browseMapScale, centerMapOn, fitMapRegion, followMapPlayer, OVERVIEW_TILT } from '@/game/map-view';
import grassApron from '@/assets/grass-apron.webp.asset.json';
import { createRace, racePose, raceDisplayPose, stepRace, RACE_BOUNDS, type RaceInput } from '@/game/sim/race';
import { createSmoke, stepSmoke } from '@/game/sim/tyre-smoke';
import { loadPlans, plans } from '@/game/plans';
import { lazy, Suspense } from 'react';
const OrcWarrior = lazy(() => import('./OrcWarrior').then(m => ({ default: m.OrcWarrior })));
const OrcBarbarian = lazy(() => import('./OrcBarbarian').then(m => ({ default: m.OrcBarbarian })));
const GolemWarrior = lazy(() => import('./GolemWarrior').then(m => ({ default: m.GolemWarrior })));
const MapFigurines = lazy(() => import('./MapFigurine').then(m => ({ default: () => <>{m.FIGURINES.map(f => <m.MapFigurine key={f.id} spec={f} />)}</> })));

// Map world size in px; the map is shown at one fixed scale, a little larger than the screen.
const WORLD_WIDTH = WORLD.width;
const WORLD_HEIGHT = WORLD.height;

/** The palace: where the home view opens. */
const HOME_FOCUS = { x: 1022, y: 360 };

export function GameMap() {
  const viewRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<ReactZoomPanPinchRef>(null);
  const gesture = useRef(false);
  // The map cannot be zoomed: one fixed scale, a little larger than the screen, so the
  // whole map is reached by dragging it around.
  const [browse, setBrowse] = useState(1);
  const playerInput = useRef<MoveInput>({ x: 0, y: 0 });
  const followRef = useRef<((x: number, y: number, heading?: number) => void) | null>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const runtime = useRef(createMiningRuntime());
  // The current baked track has different boundaries from the old driving mask.
  // Display the selected car on its left straight without enabling that old simulation.
  const carRef = useRef({ ...createCar(), ...racePose(0) });
  // Race mode: entered from the Entry circle. The whole track is shown and the car steers itself
  // along the track's centreline; the player only holds the gas or the brake.
  const [racing, setRacing] = useState(false);
  const racingRef = useRef(false);
  const race = useRef(createRace());
  const pedals = useRef<RaceInput>({ gas: false, brake: false });
  // Tyre smoke from braking: stepped with the car, drawn by TyreSmoke on the track.
  const smoke = useRef(createSmoke());
  const drawSmoke = useRef<(() => void) | null>(null);
  const drawFire = useRef<(() => void) | null>(null);
  const manualRace = useRef(false);
  const setRace = (on: boolean) => {
    manualRace.current = false;
    racingRef.current = on;
    playerInput.current = { x: 0, y: 0 };
    pedals.current.gas = false; pedals.current.brake = false;
    race.current.speed = 0;
    race.current.fire = 0; race.current.crash = 0; race.current.crashSpeed = 0;
    drawFire.current?.();
    setRacing(on);
  };
  const stepRaceCar = useCallback((delta: number, manualStep = false) => {
    if (manualRace.current && !manualStep) return;
    if (!racingRef.current) {
      if (smoke.current.puffs.length) { smoke.current.puffs.length = 0; drawSmoke.current?.(); }
      return;
    }
    stepRace(race.current, pedals.current, delta);
    Object.assign(carRef.current, raceDisplayPose(race.current), {
      speed: race.current.speed, steer: race.current.steer, wheelSpin: race.current.spin,
    });
    stepSmoke(smoke.current, carRef.current, pedals.current.brake, delta);
    drawSmoke.current?.();
    drawFire.current?.();
  }, []);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__race = {
      state: race.current, pedals: pedals.current,
      enter: () => setRace(true),
      place: (s, speed, fire = 0) => { manualRace.current = true; Object.assign(race.current, { s, speed, fire, crash: 0 }); stepRaceCar(0, true); },
      sim: (seconds, input) => {
        manualRace.current = true;
        Object.assign(pedals.current, input);
        for (let t = 0; t < Math.min(seconds, 120); t += 1 / 120) stepRaceCar(Math.min(1 / 120, seconds - t), true);
        Object.assign(pedals.current, { gas: false, brake: false });
      },
      resume: () => { manualRace.current = false; },
    };
    return () => { delete window.__race; };
  }, [stepRaceCar]);
  // The whole race track, fitted between the profile row at the top and the tabs at the bottom.
  const bars = useCallback(() => {
    const view = viewRef.current;
    let top = 0, bottom = 0;
    if (!view) return { top, bottom };
    const box = view.getBoundingClientRect();
    view.querySelectorAll('[data-testid="telegram-profile"], [data-testid="neno-balance"]').forEach(e => { top = Math.max(top, e.getBoundingClientRect().bottom - box.top); });
    const tabs = view.querySelector('[data-testid="tab-bar"]');
    if (tabs) bottom = box.bottom - tabs.getBoundingClientRect().top;
    return { top, bottom };
  }, []);
  // Home: a close view from above with a slight lean, opened on the palace; the rest is reached by dragging.
  const homeView = useCallback(() => {
    const view = viewRef.current;
    if (!view) return null;
    const size = { width: view.clientWidth, height: view.clientHeight };
    return centerMapOn(size, WORLD, browseMapScale(size, WORLD), HOME_FOCUS);
  }, []);
  const raceView = useCallback(() => {
    const view = viewRef.current;
    if (!view) return null;
    const { top, bottom } = bars();
    return fitMapRegion({ width: view.clientWidth, height: view.clientHeight }, RACE_BOUNDS, { top, bottom }, WORLD);
  }, [bars]);
  const wasRacing = useRef(false);
  useEffect(() => {
    const api = zoomRef.current, view = viewRef.current;
    if (!api || !view) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (racing) {
      wasRacing.current = true;
      const r = raceView();
      if (r) void api.setTransform(r.x, r.y, r.scale, still ? 0 : 900, 'easeInOutCubic');
    } else if (wasRacing.current) {
      wasRacing.current = false;
      const c = homeView();
      if (c) void api.setTransform(c.x, c.y, c.scale, still ? 0 : 700, 'easeInOutCubic');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [racing]);
  const [driving, setDriving] = useState(false);
  const [tab, setTab] = useState<"refer" | "home" | "task" | "withdraw">("home");
  // Refer and Task are full-screen pages: the map, the profile plank and the joystick
  // all step aside while one of them is open.
  const fullPage = tab === "refer" || tab === "task" || tab === "withdraw";
  const drivingRef = useRef(false);
  const idleInput = useRef<MoveInput>({ x: 0, y: 0 });
  // Car: joystick only steers; pedals set throttle (-1 gas forward, +1 reverse).
  const pedal = useRef(0);
  const carInput = useRef<MoveInput>({ get x() { return playerInput.current.x; }, get y() { return pedal.current; } } as MoveInput);
  const toggleDriving = () => { drivingRef.current = !drivingRef.current;
    if (!drivingRef.current) { const c = carRef.current; const api = zoomRef.current; if (api) { const v = viewRef.current!; void api.setTransform(v.clientWidth / 2 - c.x, v.clientHeight / 2 - c.y, api.state.scale, 0); } } playerInput.current = { x: 0, y: 0 }; pedal.current = 0; setDriving(drivingRef.current); };
  // The owner cleared the map's left side: the mine, pump, pond, roads, their workers and the boy are not mounted,
  // so nothing can switch mining or water on from the map for now.
  // Bought plans run on the wall clock, so time spent on another tab or page still counts.
  useEffect(() => {
    loadPlans();
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      plans.tick(now - last, runtime.current.on, runtime.current.waterOn);
      last = now;
    }, 250);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const resize = () => {
      const home = homeView();
      if (!home) return;
      setBrowse(home.scale);
      const api = zoomRef.current;
      // Open on the spot the player is standing on, not on the middle of the map.
      const fit = racingRef.current ? raceView() : null;
      if (api && fit) void api.setTransform(fit.x, fit.y, fit.scale, 0);
      else if (api) void api.setTransform(home.x, home.y, home.scale, 0);
    };
    followRef.current = (x, y, heading) => {
      const api = zoomRef.current;
      if (heading !== undefined) {
        // Follow camera: no world rotation; the view leads ahead of the car so it is seen from behind.
        if (!api) return;
        const w = view.clientWidth, h = view.clientHeight, sc = api.state.scale, lead = Math.min(w, h) * .28;
        const cx = x + Math.sin(heading) * lead / sc, cy = y - Math.cos(heading) * lead / sc;
        const { positionX, positionY } = api.state;
        const tx = w / 2 - cx * sc, ty = h / 2 - cy * sc;
        void api.setTransform(positionX + (tx - positionX) * .12, positionY + (ty - positionY) * .12, sc, 0);
        return;
      }
      if (!api || gesture.current) return;
      const { positionX, positionY, scale } = api.state;
      const next = followMapPlayer({ x: positionX, y: positionY, scale }, { width: view.clientWidth, height: view.clientHeight }, WORLD, { x, y });
      if (Math.abs(next.x - positionX) > .01 || Math.abs(next.y - positionY) > .01) {
        void api.setTransform(next.x, next.y, scale, 0);
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(view);
    return () => {
      followRef.current = null;
      observer.disconnect();
    };
  }, [raceView, homeView]);

  return (
    <div
      ref={viewRef}
      data-testid="game-map"
      className="fixed inset-0 cursor-grab touch-none overflow-hidden bg-background select-none active:cursor-grabbing"
      // Anything past the map's grass apron is grass-coloured, never white.
      style={{ backgroundColor: '#4fa814' }}
    >
      <div ref={cameraRef} className="absolute inset-0" data-testid="map-camera">
      <TransformWrapper
        ref={zoomRef}
        initialScale={1}
        minScale={racing ? .05 : browse}
        maxScale={racing ? 8 : browse}
        centerZoomedOut
        disablePadding
        wheel={{ disabled: true }}
        limitToBounds={!driving && !racing}
        panning={{ excluded: ['button'], disabled: driving || racing }}
        pinch={{ disabled: true }}
        doubleClick={{ disabled: true }}
        onPanningStart={() => { gesture.current = true; }}
        onPanningStop={() => { gesture.current = false; }}
      >
      <TransformComponent wrapperClass="map-zoom-viewport" contentClass="map-zoom-content">
      <div
        data-testid="map-world"
        className="relative shrink-0"
        // --map-inv undoes the map's scale for small labels that must stay readable at any screen size.
        style={{
          width: WORLD_WIDTH, height: WORLD_HEIGHT, '--map-inv': 1 / browse,
          // Seen from above with a slight lean; the race keeps its flat view.
          transform: racing ? undefined : `perspective(${OVERVIEW_TILT.perspective}px) rotateX(${OVERVIEW_TILT.degrees}deg)`,
        } as React.CSSProperties}
        onMouseDownCapture={event => {
          if (event.target instanceof Element && event.target.closest('button, [data-map-control]')) event.stopPropagation();
        }}
        onTouchStartCapture={event => {
          if (event.target instanceof Element && event.target.closest('button, [data-map-control]')) event.stopPropagation();
        }}
      >
        {/* More grass all round, leaning with the map, so a tall screen shows field instead of an empty strip. */}
        <div aria-hidden className="pointer-events-none absolute" style={{ inset: -2400, backgroundImage: `url(${grassApron.url})`, backgroundPosition: '2400px 2400px' }} />
        <img
          src={mapImage.url}
          alt="Open green grass field with a palace on the right"
          draggable={false}
          fetchPriority="high"
          className="map-art pointer-events-none absolute top-0 left-0"
          width={MAP_ART.width}
          height={MAP_ART.height}
        />
        <PalaceBuildings />
        <PalaceDecor />
        <MapWidthRuler width={WORLD_WIDTH} y={WORLD_HEIGHT / 2} />
        {!racing && <Suspense fallback={null}>{/* The owner wants no enemy for now: the orc only walks his beat. */}<OrcWarrior runtime={runtime} enemyPresent={false} /></Suspense>}
        {!racing && <Suspense fallback={null}><OrcBarbarian runtime={runtime} enemyPresent={false} /></Suspense>}
        {!racing && <Suspense fallback={null}><GolemWarrior /></Suspense>}
        {!racing && <Suspense fallback={null}><MapFigurines /></Suspense>}
      </div>
      </TransformComponent>
      </TransformWrapper>
      </div>
      {racing && !fullPage && (
        <button type="button" data-testid="race-exit" onClick={() => setRace(false)}
          className="race-exit absolute left-4 z-50 rounded-xl border-2 border-zinc-900 bg-linear-to-b from-amber-300 to-amber-600 px-4 py-2 text-sm font-extrabold text-zinc-900 shadow-[0_4px_0_#18181b]">
          Exit
        </button>
      )}
      {/* On the race track the profile, balance and tabs step aside; the account stays mounted so saving carries on. */}
      {!driving && !racing && !fullPage && <TelegramProfile />}
      {!driving && !fullPage && <div hidden={racing}><PlayerAccount /></div>}
      {!driving && tab === "refer" && <ReferPage />}
      {!driving && tab === "task" && <TaskPage />}
      {!driving && tab === "withdraw" && <WithdrawPage />}
      {!driving && !racing && <TabBar onTabChange={setTab} />}
    </div>
  );
}
