import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import { Group } from 'three';
import heroModel from '@/assets/models/red-hoodie-boy.glb.asset.json';
import { createRedHoodieRig } from '@/game/red-hoodie-rig';
import { BOY_WALK } from '@/game/sim/boy-gait';
import { createPlayer, keyboardInput, loadPlayerPosition, savePlayerPosition, stepPlayer, WALK_SPEED, type MoveInput } from '@/game/sim/player';
import { stepMiner } from '@/game/sim/miner';
import { stepKeeper } from '@/game/sim/keeper';
import type { MiningRuntime } from '@/game/sim/mining-runtime';
import { spotAt, type SpotId } from '@/game/sim/spots';
import { plans } from '@/game/plans';

type Props = {
  input: RefObject<MoveInput>;
  follow: RefObject<((x: number, y: number) => void) | null>;
  runtime: RefObject<MiningRuntime>;
  onMiningChange: (on: boolean) => void;
  onWaterChange: (on: boolean) => void;
  /** Told whenever the character steps onto or off a green standing spot. */
  onSpotChange?: ((spot: SpotId | null) => void) | undefined;
  disabled?: boolean | undefined;
};

// Canvas box in map px; FEET is where the shoes touch the map inside it.
const SIZE = 150;
const FEET = 132;
const PIXELS_PER_UNIT = 25;
const MODEL_HEIGHT = 4.4;
const CHARACTER_SCALE = .8;
const VIEW_ELEVATION = 35 * Math.PI / 180;
const HALF = SIZE / 2 / PIXELS_PER_UNIT;

type HeroProps = Props & { wrapper: RefObject<HTMLDivElement | null> };

function Hero({ input, follow, wrapper, runtime, onMiningChange, onWaterChange, onSpotChange, disabled }: HeroProps) {
  const root = useRef<Group>(null);
  const { scene } = useGLTF(heroModel.url);
  const rig = useMemo(() => createRedHoodieRig(scene, MODEL_HEIGHT), [scene]);
  const state = runtime.current.player;
  const keys = useMemo(() => new Set<string>(), []);
  const gait = useRef({ phase: 0, blend: 0, time: 0 });
  const lastSaved = useRef<{ x: number; y: number } | null>(null);
  const saveDelay = useRef(0);
  const spot = useRef<SpotId | null>(null);

  useLayoutEffect(() => {
    rig.pose(0, 0, 0);
    return () => rig.dispose();
  }, [rig]);

  useEffect(() => {
    const codes = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const down = (e: KeyboardEvent) => { if (codes.has(e.code)) { e.preventDefault(); keys.add(e.code); } };
    const up = (e: KeyboardEvent) => { keys.delete(e.code); };
    const blur = () => keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [keys]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__game = {
      get state() { return runtime.current; },
      movePlayer: (x, y) => { state.x = x; state.y = y; },
      setMining: onMiningChange,
      setWater: onWaterChange,
      sim: seconds => {
        for (let t = 0; t < Math.min(seconds, 120); t += 1 / 60) {
          stepPlayer(state, { x: input.current.x + keyboardInput(keys).x, y: input.current.y + keyboardInput(keys).y }, 1 / 60);
          const pushed = stepMiner(runtime.current.miner, runtime.current.wantMining, runtime.current.on, 1 / 60);
          if (pushed !== null) onMiningChange(pushed);
          const pumped = stepKeeper(runtime.current.keeper, runtime.current.wantWater, runtime.current.waterOn, 1 / 60);
          if (pumped !== null) onWaterChange(pumped);
          plans.tick(1000 / 60, runtime.current.on, runtime.current.waterOn);
        }
      },
    };
    return () => { delete window.__game; };
  }, [runtime, state, onMiningChange, onWaterChange]);

  useFrame((_, delta) => {
    const group = root.current;
    const element = wrapper.current;
    if (!group || !element) return;
    if (disabled) keys.clear();
    const keyboard = keyboardInput(keys);
    stepPlayer(state, { x: input.current.x + keyboard.x, y: input.current.y + keyboard.y }, delta);
    // The miner and the water keeper are stepped by their own components, so they work whether or not the player is on the map.
    const standing = spotAt(state.x, state.y);
    if (standing !== spot.current) { spot.current = standing; onSpotChange?.(standing); }
    const moving = state.speed > 1;
    const dt = Math.min(delta, .05);
    gait.current.time += dt;
    gait.current.blend += ((moving ? 1 : 0) - gait.current.blend) * (1 - Math.exp(-10 * dt));
    gait.current.phase += dt * BOY_WALK.cadence * (moving ? state.speed / WALK_SPEED : gait.current.blend);
    const hands = rig.pose(gait.current.phase, gait.current.blend, gait.current.time);
    // The GLB faces the camera (+Z) at yaw 0; yaw grows toward screen-right.
    group.rotation.y = state.yaw;
    element.style.transform = `translate3d(${state.x - SIZE / 2}px, ${state.y - FEET}px, 0)`;
    element.style.zIndex = String(Math.round(state.y));
    element.dataset['sceneReady'] = '1';
    element.dataset['moving'] = String(moving);
    // Remember the spot often enough that a closed app or another page finds the player where they stopped.
    saveDelay.current += delta;
    const last = lastSaved.current;
    if (last === null || Math.hypot(state.x - last.x, state.y - last.y) > 2) {
      if (saveDelay.current > .15 || !moving) {
        saveDelay.current = 0;
        lastSaved.current = { x: state.x, y: state.y };
        savePlayerPosition(state);
      }
    }
    if (import.meta.env.DEV) {
      element.dataset['playerX'] = state.x.toFixed(1);
      element.dataset['playerY'] = state.y.toFixed(1);
      element.dataset['playerYaw'] = state.yaw.toFixed(3);
      element.dataset['gaitPhase'] = gait.current.phase.toFixed(3);
      element.dataset['gaitBlend'] = gait.current.blend.toFixed(3);
      element.dataset['fingerCurl'] = hands.fingers.toFixed(3);
    }
    if (moving) follow.current?.(state.x, state.y);
  });

  return <group ref={root} scale={CHARACTER_SCALE}><primitive object={rig.group} /></group>;
}

useGLTF.preload(heroModel.url);

export function PlayerCharacter({ input, follow, runtime, onMiningChange, onWaterChange, onSpotChange, disabled }: Props) {
  const wrapper = useRef<HTMLDivElement>(null);
  const start = createPlayer();
  useLayoutEffect(() => {
    // A player who already walked the map stands where they were left, before the first paint.
    const saved = loadPlayerPosition();
    if (!saved) return;
    const player = runtime.current.player;
    player.x = saved.x;
    player.y = saved.y;
    const element = wrapper.current;
    if (element) element.style.transform = `translate3d(${saved.x - SIZE / 2}px, ${saved.y - FEET}px, 0)`;
  }, [runtime]);
  return (
    <div
      ref={wrapper}
      className="player-character"
      aria-label="3D explorer character"
      title="An animated boy in red hoodie — vamshi280598, CC BY 4.0. Adapted with walking animation."
      data-testid="player-character"
      style={{ transform: `translate3d(${start.x - SIZE / 2}px, ${start.y - FEET}px, 0)` }}
    >
      <Canvas
        resize={{ offsetSize: true }}
        shadows
        orthographic
        dpr={[1, 2]}
        camera={{
          position: [0, Math.sin(VIEW_ELEVATION) * 10, Math.cos(VIEW_ELEVATION) * 10],
          left: -HALF, right: HALF,
          top: FEET / PIXELS_PER_UNIT, bottom: (FEET - SIZE) / PIXELS_PER_UNIT,
          near: .1, far: 50, zoom: 1,
        }}
        gl={{ alpha: true, antialias: true }}
        onCreated={(s) => { s.gl.setClearColor(0x000000, 0); s.camera.lookAt(0, 0, 0); }}
      >
        <ambientLight intensity={.65} />
        <hemisphereLight args={['#fff7df', '#536b45', 1.65]} />
        <directionalLight castShadow position={[-3, 7, 5]} intensity={2.3} color="#fff1cf"
          shadow-mapSize={[512, 512]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={4} shadow-camera-bottom={-3} />
        <Environment resolution={64}>
          <Lightformer intensity={1.5} position={[0, 5, 0]} scale={[8, 8, 1]} />
          <Lightformer intensity={.7} color="#a9d7ee" position={[-4, 2, 2]} rotation-y={Math.PI / 2} scale={[5, 3, 1]} />
        </Environment>
        <mesh rotation-x={-Math.PI / 2} position={[0, -.01, 0]} receiveShadow>
          <planeGeometry args={[4, 4]} />
          <shadowMaterial transparent opacity={.28} />
        </mesh>
        <Suspense fallback={null}>
          <Hero disabled={disabled} input={input} follow={follow} wrapper={wrapper} runtime={runtime} onMiningChange={onMiningChange} onWaterChange={onWaterChange} onSpotChange={onSpotChange} />
        </Suspense>
      </Canvas>
    </div>
  );
}
