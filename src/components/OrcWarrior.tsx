import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import { Bone, Group, Mesh, type Object3D } from 'three';
import { SkeletonUtils } from 'three-stdlib';
import orcModel from '@/assets/models/orc-warlord.glb.asset.json';
import { createOrc, orcSwing, stepOrc, ORC_HOME, type OrcState } from '@/game/sim/orc';
import type { MiningRuntime } from '@/game/sim/mining-runtime';

type Props = {
  runtime: RefObject<MiningRuntime>;
  /** False while the player is away from the map (racing, another page): the orc only walks his beat. */
  enemyPresent: boolean;
};

// Canvas box in map px; FEET is where the boots touch the map inside it. The box is tall enough
// for the axe raised above the head.
// Seen from straight above (owner request): the feet sit at the box centre and the camera looks down.
const SIZE = 200, FEET = SIZE / 2, PPU = 25, ELEVATION = Math.PI / 2;
// The source model is 0.76 units tall; drawn a little shorter than the boy, but much broader.
const ORC_SCALE = 2.7;

type Angles = readonly [number, number, number];
type Pose = Readonly<Record<string, Angles>>;
// Axe swung up over the right shoulder, body arched back.
const RAISED: Pose = {
  Hips: [0, -.28, 0], Spine: [-.16, -.1, 0], Chest: [-.26, -.16, 0], Head: [.3, .2, 0],
  RArm: [-2.55, 0, -.35], RFore: [-.35, 0, 0], RHand: [.75, 0, 0],
  LArm: [-.5, 0, .15], LFore: [-.5, 0, 0],
  RLeg: [.12, 0, 0], LLeg: [-.3, 0, 0], LKnee: [.3, 0, 0],
};
// Axe brought down in front, body thrown forward over bent knees.
const LANDED: Pose = {
  Hips: [.1, .22, 0], Spine: [.24, .1, 0], Chest: [.3, .14, 0], Head: [-.34, -.15, 0],
  RArm: [-.75, 0, .3], RFore: [-.2, 0, 0], RHand: [1.25, 0, 0],
  LArm: [.5, 0, .25], LFore: [-.3, 0, 0],
  RLeg: [-.55, 0, 0], RKnee: [.95, 0, 0], RFoot: [-.4, 0, 0],
  LLeg: [-.2, 0, 0], LKnee: [.75, 0, 0], LFoot: [-.55, 0, 0],
};
const BONES = ['Hips', 'Spine', 'Chest', 'Head', 'RArm', 'RFore', 'RHand', 'LArm', 'LFore', 'LHand', 'RLeg', 'RKnee', 'RFoot', 'LLeg', 'LKnee', 'LFoot'] as const;
type BoneName = typeof BONES[number];

export type OrcDebug = {
  readonly state: OrcState;
  /** True stops the orc's own stepping so a test can place him and pick a pose. */
  paused: boolean;
  /** Walk blend to draw while paused, 0 standing to 1 walking. */
  blend: number;
  sim: (seconds: number, enemy?: { x: number; y: number } | null) => number;
};
declare global { interface Window { __orc?: OrcDebug } }

type ModelProps = Props & { wrapper: RefObject<HTMLDivElement | null>; impact: RefObject<HTMLDivElement | null> };

function OrcModel({ runtime, enemyPresent, wrapper, impact }: ModelProps) {
  const root = useRef<Group>(null);
  const { scene } = useGLTF(orcModel.url);
  const model = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const state = useMemo(createOrc, []);
  const bones = useMemo(() => {
    const found = new Map<BoneName, Object3D>();
    for (const name of BONES) { const bone = model.getObjectByName(name); if (bone instanceof Bone) found.set(name, bone); }
    return found;
  }, [model]);
  const hipsRest = useMemo(() => bones.get('Hips')?.position.y ?? 0, [bones]);
  const angles = useMemo(() => new Map<BoneName, [number, number, number]>(BONES.map(name => [name, [0, 0, 0]])), []);
  const motion = useRef({ blend: 0, time: 0 });
  const debug = useRef({ paused: false, blend: 0 });
  const present = useRef(enemyPresent);
  present.current = enemyPresent;

  useLayoutEffect(() => {
    model.traverse(o => { if (o instanceof Mesh) { o.castShadow = true; o.frustumCulled = false; } });
  }, [model]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const d = debug.current;
    window.__orc = {
      state,
      get paused() { return d.paused; }, set paused(v) { d.paused = v; },
      get blend() { return d.blend; }, set blend(v) { d.blend = v; },
      sim: (seconds, enemy = runtime.current.player) => {
        let hits = 0;
        for (let t = 0; t < Math.min(seconds, 120); t += 1 / 60) if (stepOrc(state, enemy, 1 / 60)) hits++;
        return hits;
      },
    };
    return () => { delete window.__orc; };
  }, [state, runtime]);

  useFrame((_, delta) => {
    const group = root.current, element = wrapper.current;
    if (!group || !element) return;
    const dt = Math.min(delta, .05);
    const enemy = present.current ? runtime.current.player : null;
    if (!debug.current.paused && stepOrc(state, enemy, delta) && enemy) {
      // The blow lands: a short burst on the enemy, in map space so panning cannot detach it.
      const burst = impact.current;
      if (burst) {
        burst.style.left = `${enemy.x}px`; burst.style.top = `${enemy.y - 34}px`;
        burst.style.zIndex = String(Math.round(Math.max(enemy.y, state.y)) + 1);
        burst.animate([
          { opacity: 1, transform: 'translate(-50%, -50%) scale(.35) rotate(0deg)' },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1.15) rotate(18deg)', offset: .35 },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(1.5) rotate(26deg)' },
        ], { duration: 420, easing: 'ease-out' });
      }
    }
    const m = motion.current;
    m.time += dt;
    const moving = state.speed > 1;
    m.blend += ((moving ? 1 : 0) - m.blend) * (1 - Math.exp(-9 * dt));
    const w = debug.current.paused ? debug.current.blend : m.blend;
    const s = Math.sin(state.gait), c = Math.cos(state.gait), t = m.time;
    const breath = Math.sin(t * 1.9);
    for (const a of angles.values()) { a[0] = 0; a[1] = 0; a[2] = 0; }
    const { raise, chop } = orcSwing(state.mode === 'attack' ? state.swing : 0);
    const add = (name: BoneName, x: number, y = 0, z = 0) => { const a = angles.get(name); if (a) { a[0] += x; a[1] += y; a[2] += z; } };
    // The model was sculpted with its arms held out, the left forearm raised and the feet wide apart:
    // both arms hang by the body and the legs come in under the hips, more so while walking.
    const ease = 1 - raise;
    add('LArm', .1 * ease, 0, -.42 * ease); add('LFore', .95 * ease); add('LHand', .2 * ease);
    add('RArm', 0, 0, .14 * ease);
    const narrow = .16 + .2 * w;
    add('RLeg', 0, 0, narrow); add('LLeg', 0, 0, -narrow);
    add('RFoot', 0, 0, -narrow); add('LFoot', 0, 0, narrow);
    // Standing: slow breathing, the axe hand and the head never quite still.
    const still = 1 - w;
    add('Chest', -.03 * breath * still); add('Spine', .015 * breath * still);
    add('Head', .03 * breath * still, .22 * Math.sin(t * .55) * still);
    add('RArm', .04 * breath * still, 0, -.03 * breath * still); add('LArm', .03 * breath * still, 0, .02 * breath * still);
    add('RHand', .08 * Math.sin(t * 1.1) * still);
    // Walking: an upright, heavy stride. The right leg swings forward as `s` rises; the pelvis turns
    // with the leading leg, the chest and arms turn against it and the head stays on the way ahead.
    add('Hips', .03 * w, .14 * s * w, .05 * s * w);
    add('Spine', .04 * w, -.08 * s * w, -.04 * s * w);
    add('Chest', .03 * w, -.2 * s * w, -.03 * s * w);
    add('Head', -.08 * w, .14 * s * w, .02 * s * w);
    add('RLeg', -.55 * s * w); add('LLeg', .55 * s * w);
    // The knee folds while its foot is in the air and is nearly straight when it carries the weight.
    const rBend = .1 + .8 * Math.max(0, c), lBend = .1 + .8 * Math.max(0, -c);
    add('RKnee', rBend * w); add('LKnee', lBend * w);
    // Heel first, flat under the body, toe last.
    add('RFoot', (.28 * s - .5 * rBend) * w); add('LFoot', (-.28 * s - .5 * lBend) * w);
    // The free arm swings from the shoulder and bends a little as it comes forward; the axe arm is held steadier.
    add('LArm', -.5 * s * w); add('LFore', -(.15 + .3 * Math.max(0, s)) * w);
    add('RArm', .2 * s * w); add('RFore', (-.08 + .08 * s) * w); add('RHand', .08 * s * w);
    // The chop, blended on top.
    if (raise > 0) for (const name of BONES) {
      const up = RAISED[name], down = LANDED[name];
      for (let i = 0; i < 3; i++) {
        const a = angles.get(name);
        if (a) a[i] = (a[i] ?? 0) + raise * ((up?.[i] ?? 0) * (1 - chop) + (down?.[i] ?? 0) * chop);
      }
    }
    for (const [name, bone] of bones) { const a = angles.get(name); if (a) bone.rotation.set(a[0], a[1], a[2], 'YXZ'); }
    // Bent knees shorten the legs: the hips drop by as much, so the boots stay on the ground.
    const hips = bones.get('Hips');
    if (hips) hips.position.y = hipsRest + .008 * w * Math.cos(state.gait * 2) - .008 * w - .006 - .05 * raise * chop + .004 * breath * still;
    group.rotation.y = state.yaw;
    element.style.transform = `translate3d(${state.x - SIZE / 2}px, ${state.y - FEET}px, 0)`;
    element.style.zIndex = String(Math.round(state.y));
    element.dataset['sceneReady'] = '1';
    element.dataset['mode'] = state.mode;
    element.dataset['hits'] = String(state.hits);
    if (import.meta.env.DEV) { element.dataset['orcX'] = state.x.toFixed(1); element.dataset['orcY'] = state.y.toFixed(1); }
  });

  return <group ref={root} scale={ORC_SCALE}><primitive object={model} /></group>;
}

useGLTF.preload(orcModel.url);

/** The owner's orc: walks a small beat on the grass and chops down on an enemy who comes close. */
export function OrcWarrior({ runtime, enemyPresent }: Props) {
  const wrapper = useRef<HTMLDivElement>(null);
  const impact = useRef<HTMLDivElement>(null);
  const half = SIZE / 2 / PPU;
  return <>
    <div ref={wrapper} className="player-character" aria-label="Orc warrior with an axe" data-testid="orc-warrior"
      style={{ width: SIZE, height: SIZE, transform: `translate3d(${ORC_HOME.x - SIZE / 2}px, ${ORC_HOME.y - FEET}px, 0)` }}>
      <Canvas style={{ pointerEvents: 'none' }} resize={{ offsetSize: true }} orthographic dpr={[1, import.meta.env.DEV ? 6 : 2]} shadows
        camera={{ position: [0, Math.sin(ELEVATION) * 10, Math.cos(ELEVATION) * 10], left: -half, right: half, top: FEET / PPU, bottom: (FEET - SIZE) / PPU, near: .1, far: 50 }}
        gl={{ alpha: true, antialias: true }} onCreated={s => { s.gl.setClearColor(0, 0); s.camera.up.set(0, 0, -1); s.camera.lookAt(0, 0, 0); }}>
        <ambientLight intensity={.6} />
        <hemisphereLight args={['#fff7df', '#536b45', 1.6]} />
        <directionalLight position={[-3, 7, 5]} intensity={2.4} color="#fff1cf" castShadow shadow-mapSize={[512, 512]}
          shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={5} shadow-camera-bottom={-4} />
        <Environment resolution={64}>
          <Lightformer intensity={1.5} position={[0, 5, 0]} scale={[8, 8, 1]} />
          <Lightformer intensity={.7} color="#a9d7ee" position={[-4, 2, 2]} rotation-y={Math.PI / 2} scale={[5, 3, 1]} />
        </Environment>
        <mesh rotation-x={-Math.PI / 2} position={[0, -.01, 0]} receiveShadow><planeGeometry args={[7, 7]} /><shadowMaterial transparent opacity={.3} /></mesh>
        <Suspense fallback={null}><OrcModel runtime={runtime} enemyPresent={enemyPresent} wrapper={wrapper} impact={impact} /></Suspense>
      </Canvas>
    </div>
    <div ref={impact} className="orc-impact" aria-hidden="true">
      <svg viewBox="-50 -50 100 100" width="64" height="64">
        <polygon points="0,-46 9,-16 34,-34 18,-7 48,0 18,8 32,36 8,17 0,46 -9,17 -33,34 -18,7 -48,0 -18,-8 -34,-33 -9,-16" fill="#fff3b0" stroke="#f59e0b" strokeWidth="4" strokeLinejoin="round" />
        <circle r="11" fill="#ffffff" />
      </svg>
    </div>
  </>;
}
