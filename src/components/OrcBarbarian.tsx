import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import { Bone, Group, Mesh, type Object3D } from 'three';
import { SkeletonUtils } from 'three-stdlib';
import barbarianModel from '@/assets/models/orc-barbarian.glb.asset.json';
import { barbarianSwing, createBarbarian, stepBarbarian, BARBARIAN_HOME, type BarbarianState, type BarbarianSwing } from '@/game/sim/barbarian';
import type { MiningRuntime } from '@/game/sim/mining-runtime';

type Props = {
  runtime: RefObject<MiningRuntime>;
  /** False while there is nobody for him to fight: the barbarian only walks his beat. */
  enemyPresent: boolean;
};

// Canvas box in map px; FEET is where the soles touch the map inside it. The box leaves room for the
// cleaver raised above the head and swung out to either side.
// Seen from straight above (owner request): the feet sit at the box centre and the camera looks down.
const SIZE = 200, FEET = SIZE / 2, PPU = 25, ELEVATION = Math.PI / 2;
// The source model is 1 unit tall. The orc guard is 0.76 units at 2.7 but far broader and deeper, so the
// slimmer barbarian is drawn a little taller to fill the same space on the map.
const BARBARIAN_SCALE = 2.5;
// Thigh and shin lengths in model units, for keeping the standing foot on the ground.
const THIGH = .2, SHIN = .19;

type Angles = readonly [number, number, number];
type Pose = Readonly<Record<string, Angles>>;
// The four ends of the two cuts; the sides are the orc's own. Cleaver up over the right shoulder.
const HIGH_RIGHT: Pose = {
  Hips: [0, -.2, 0], Spine: [-.08, -.22, 0], Chest: [-.1, -.4, 0], Head: [.12, .5, 0],
  RArm: [-2.25, 0, -.55], RFore: [-1.15, 0, 0], RHand: [-.2, 0, 0], LArm: [-.75, 0, .1], LFore: [-.7, 0, 0],
  LLeg: [-.25, 0, 0], LKnee: [.3, 0, 0], RLeg: [.15, 0, 0], RKnee: [.1, 0, 0],
};
// Brought down across the body to the lower left, weight thrown forward over bent knees.
const LOW_LEFT: Pose = {
  Hips: [.06, .2, 0], Spine: [.2, .25, 0], Chest: [.22, .45, 0], Head: [-.3, -.5, 0],
  RArm: [-.75, 0, .75], RFore: [-.2, 0, 0], RHand: [.45, 0, 0], LArm: [.45, 0, -.3], LFore: [-.5, 0, 0],
  LLeg: [-.5, 0, 0], LKnee: [.75, 0, 0], RLeg: [.2, 0, 0], RKnee: [.45, 0, 0],
};
// Carried on up over the left shoulder, the forearm folded across in front of the face.
const HIGH_LEFT: Pose = {
  Hips: [0, .1, 0], Spine: [-.05, .12, 0], Chest: [-.08, .23, 0], Head: [.1, -.3, 0],
  RArm: [-1.8, .25, .25], RFore: [-1.4, 1, 0], RHand: [-.2, 0, 0], LArm: [.3, 0, -.35], LFore: [-.6, 0, 0],
  LLeg: [-.35, 0, 0], LKnee: [.5, 0, 0], RLeg: [.15, 0, 0], RKnee: [.2, 0, 0],
};
// Brought down and out to the lower right.
const LOW_RIGHT: Pose = {
  Hips: [.06, -.2, 0], Spine: [.2, -.25, 0], Chest: [.22, -.45, 0], Head: [-.3, .5, 0],
  RArm: [-.55, 0, -.6], RFore: [-.15, 0, 0], RHand: [.45, 0, 0], LArm: [-.5, 0, .1], LFore: [-.9, 0, 0],
  LLeg: [-.5, 0, 0], LKnee: [.75, 0, 0], RLeg: [.2, 0, 0], RKnee: [.45, 0, 0],
};
const CUTS: readonly (readonly [keyof BarbarianSwing, Pose])[] = [['highRight', HIGH_RIGHT], ['lowLeft', LOW_LEFT], ['highLeft', HIGH_LEFT], ['lowRight', LOW_RIGHT]];
const BONES = ['Hips', 'Spine', 'Chest', 'Head', 'RArm', 'RFore', 'RHand', 'LArm', 'LFore', 'LHand', 'RLeg', 'RKnee', 'RFoot', 'LLeg', 'LKnee', 'LFoot'] as const;
type BoneName = typeof BONES[number];

export type BarbarianDebug = {
  readonly state: BarbarianState;
  /** True stops the barbarian's own stepping so a test can place him and pick a pose. */
  paused: boolean;
  /** Walk blend to draw while paused, 0 standing to 1 walking. */
  blend: number;
  sim: (seconds: number, enemy?: { x: number; y: number } | null) => number;
};
declare global { interface Window { __barbarian?: BarbarianDebug } }

type ModelProps = Props & { wrapper: RefObject<HTMLDivElement | null>; impact: RefObject<HTMLDivElement | null> };

function BarbarianModel({ runtime, enemyPresent, wrapper, impact }: ModelProps) {
  const root = useRef<Group>(null);
  const { scene } = useGLTF(barbarianModel.url);
  const model = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const state = useMemo(createBarbarian, []);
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
    window.__barbarian = {
      state,
      get paused() { return d.paused; }, set paused(v) { d.paused = v; },
      get blend() { return d.blend; }, set blend(v) { d.blend = v; },
      sim: (seconds, enemy = runtime.current.player) => {
        let hits = 0;
        for (let t = 0; t < Math.min(seconds, 120); t += 1 / 60) if (stepBarbarian(state, enemy, 1 / 60)) hits++;
        return hits;
      },
    };
    return () => { delete window.__barbarian; };
  }, [state, runtime]);

  useFrame((_, delta) => {
    const group = root.current, element = wrapper.current;
    if (!group || !element) return;
    const dt = Math.min(delta, .05);
    const enemy = present.current ? runtime.current.player : null;
    if (!debug.current.paused && stepBarbarian(state, enemy, delta) && enemy) {
      // A cut lands: a short burst on the enemy, in map space so panning cannot detach it.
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
    const breath = Math.sin(t * 1.9), still = 1 - w;
    for (const a of angles.values()) { a[0] = 0; a[1] = 0; a[2] = 0; }
    const add = (name: BoneName, x: number, y = 0, z = 0) => { const a = angles.get(name); if (a) { a[0] += x; a[1] += y; a[2] += z; } };
    const cut = barbarianSwing(state.mode === 'attack' ? state.swing : 0);
    const ease = 1 - cut.highRight - cut.lowLeft - cut.highLeft - cut.lowRight;
    // Carrying: the cleaver arm a little bent so the blade clears the knee, the free arm relaxed, and
    // the feet, sculpted wide apart, brought in under the hips.
    add('RFore', -.3 * ease); add('RArm', .05 * ease, 0, -.04 * ease);
    add('LArm', 0, 0, -.1 * ease); add('LFore', -.25 * ease);
    const narrow = .1 + .07 * w;
    add('RLeg', 0, 0, narrow); add('LLeg', 0, 0, -narrow); add('RFoot', 0, 0, -narrow); add('LFoot', 0, 0, narrow);
    // Standing: slow breathing, the cleaver hand and the head never quite still.
    add('Chest', -.03 * breath * still); add('Spine', .015 * breath * still);
    add('Head', .03 * breath * still, .2 * Math.sin(t * .55) * still);
    add('RArm', .04 * breath * still); add('LArm', .03 * breath * still, 0, -.02 * breath * still);
    add('RHand', .06 * Math.sin(t * 1.1) * still);
    // Walking: a heavy, upright stride. The right leg swings forward as `s` rises; the pelvis turns
    // with the leading leg, the chest and arms turn against it and the head stays on the way ahead.
    add('Hips', .04 * w, .13 * s * w, .045 * s * w);
    add('Spine', .05 * w, -.08 * s * w, -.035 * s * w);
    add('Chest', .03 * w, -.2 * s * w, -.03 * s * w);
    add('Head', -.09 * w, .15 * s * w, .02 * s * w);
    const hipR = -.5 * s * w, hipL = .5 * s * w;
    // The knee folds while its foot is in the air and gives a little as the weight lands on it.
    const kneeR = (.12 + .85 * Math.max(0, c) ** 1.3 + .12 * Math.max(0, s) * Math.max(0, -c)) * w;
    const kneeL = (.12 + .85 * Math.max(0, -c) ** 1.3 + .12 * Math.max(0, -s) * Math.max(0, c)) * w;
    add('RLeg', hipR); add('LLeg', hipL); add('RKnee', kneeR); add('LKnee', kneeL);
    // Heel first, flat under the body, toe last, and the toes hang while the foot swings through.
    add('RFoot', (-.3 * s + .35 * Math.max(0, c)) * w - hipR - kneeR);
    add('LFoot', (.3 * s + .35 * Math.max(0, -c)) * w - hipL - kneeL);
    // The free arm swings from the shoulder against its leg; the cleaver arm, carrying weight, swings less.
    add('LArm', -.45 * s * w); add('LFore', -(.2 + .3 * Math.max(0, s)) * w);
    add('RArm', .24 * s * w); add('RFore', (-.1 + .12 * s) * w); add('RHand', .06 * s * w);
    // The two cuts, blended on top.
    for (const [key, pose] of CUTS) {
      const weight = cut[key];
      if (weight <= 0) continue;
      for (const name of BONES) {
        const target = pose[name], a = angles.get(name);
        if (target && a) { a[0] += weight * target[0]; a[1] += weight * target[1]; a[2] += weight * target[2]; }
      }
    }
    for (const [name, bone] of bones) { const a = angles.get(name); if (a) bone.rotation.set(a[0], a[1], a[2], 'YXZ'); }
    // Bent legs are shorter: the hips drop until the longer leg's foot is back on the ground.
    const reach = (leg: BoneName, knee: BoneName) => {
      const l = angles.get(leg), k = angles.get(knee);
      return l && k ? (THIGH * Math.cos(l[0]) + SHIN * Math.cos(l[0] + k[0])) * Math.cos(l[2]) : THIGH + SHIN;
    };
    const hips = bones.get('Hips');
    if (hips) hips.position.y = hipsRest - (THIGH + SHIN - Math.max(reach('RLeg', 'RKnee'), reach('LLeg', 'LKnee'))) + .003 * breath * still;
    group.rotation.y = state.yaw;
    element.style.transform = `translate3d(${state.x - SIZE / 2}px, ${state.y - FEET}px, 0)`;
    element.style.zIndex = String(Math.round(state.y));
    element.dataset['sceneReady'] = '1';
    element.dataset['mode'] = state.mode;
    element.dataset['hits'] = String(state.hits);
  });

  return <group ref={root} scale={BARBARIAN_SCALE}><primitive object={model} /></group>;
}

useGLTF.preload(barbarianModel.url);

/** The owner's barbarian orc: walks a beat of his own beside the orc guard and cuts twice at an enemy who comes close. */
export function OrcBarbarian({ runtime, enemyPresent }: Props) {
  const wrapper = useRef<HTMLDivElement>(null);
  const impact = useRef<HTMLDivElement>(null);
  const half = SIZE / 2 / PPU;
  return <>
    <div ref={wrapper} className="player-character" aria-label="Barbarian orc with a cleaver" data-testid="orc-barbarian"
      style={{ width: SIZE, height: SIZE, transform: `translate3d(${BARBARIAN_HOME.x - SIZE / 2}px, ${BARBARIAN_HOME.y - FEET}px, 0)` }}>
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
        <Suspense fallback={null}><BarbarianModel runtime={runtime} enemyPresent={enemyPresent} wrapper={wrapper} impact={impact} /></Suspense>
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
