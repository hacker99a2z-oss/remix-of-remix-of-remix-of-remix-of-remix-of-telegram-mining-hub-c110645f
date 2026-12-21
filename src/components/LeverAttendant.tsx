import { Suspense, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useAnimations, useGLTF } from '@react-three/drei';
import { Bone, Box3, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3, type AnimationAction } from 'three';
import { SkeletonUtils } from 'three-stdlib';
import type { MinerState } from '@/game/sim/miner';
import type { MiningRuntime } from '@/game/sim/mining-runtime';
import { createBodyRig, type BodyRig } from './attendant-body';

const SIZE = 150, FEET = 132, PPU = 27, ELEVATION = Math.PI * 35 / 180;
// Half the gap between the two palms on the knob, in model units.
const GRIP_SPREAD = .13;
// Natural pose: palm offset under/over the knob, and the grip heights that count as hip-low and shoulder-high.
const PALM_OFFSET = .08, LOW_GRIP = 1.2, HIGH_GRIP = 2.4;
/** One character who walks to a handle and works it with both hands. */
export type AttendantSpec = {
  model: string; label: string; testId: string;
  /** Material name to colour, so each attendant looks like a different person. */
  palette: Record<string, string>;
  home: { x: number; y: number };
  state: (runtime: MiningRuntime) => MinerState;
  /** Map-space knob centre for lever progress 0..1; must match the drawn handle. */
  knob: (lever: number) => { x: number; y: number };
  /** How far behind the feet (into the screen) the hands hold the knob, in model units. */
  gripDepth: number;
  /** True when the feet travel with the handle during the push. */
  walksWhilePushing: boolean;
  /** True for the full-body working pose (bent elbows, knees and back) instead of arms only. */
  natural: boolean;
};
type Props = {
  runtime: RefObject<MiningRuntime>; spec: AttendantSpec;
  /** Advances this attendant's sim; run just before the pose is drawn so hands and handle share one frame. */
  step?: ((delta: number) => void) | undefined;
};
type ModelProps = Props & { wrapper: RefObject<HTMLDivElement | null> };

function AttendantModel({ runtime, wrapper, spec, step }: ModelProps) {
  const root = useRef<Group>(null);
  const { scene, animations } = useGLTF(spec.model);
  const model = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const rig = useRef<BodyRig | null>(null);
  // Subscribed before useAnimations: last frame's working pose is undone
  // before the mixer runs, so the clip never plays on top of a posed bone.
  useFrame(() => rig.current?.restore());
  const { actions, mixer } = useAnimations(animations, root);
  const active = useRef<AnimationAction | null>(null);
  // Both arms, each solved onto the knob: [fist, lower arm, upper arm, shoulder].
  const arms = useRef<{ fist: Bone; joints: Bone[]; side: number; key: string; held: Quaternion[]; warm: boolean }[]>([]);
  const math = useMemo(() => ({ target: new Vector3(), targetRight: new Vector3(), tip: new Vector3(), a: new Vector3(), b: new Vector3(), rotation: new Quaternion() }), []);

  useLayoutEffect(() => {
    actions['Idle']?.play(); mixer.update(0); model.updateMatrixWorld(true);
    const palette = spec.palette;
    const owned: MeshStandardMaterial[] = [];
    model.traverse(o => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = true;
      if (Array.isArray(o.material) || !(o.material instanceof MeshStandardMaterial)) return;
      const color = palette[o.material.name];
      if (color) { const m = o.material.clone(); m.color.set(color); o.material = m; owned.push(m); }
    });
    const bounds = new Box3().setFromObject(model);
    model.scale.setScalar(3.5 / Math.max(.001, bounds.max.y - bounds.min.y));
    bounds.setFromObject(model);
    const center = bounds.getCenter(new Vector3());
    model.position.set(-center.x, -bounds.min.y, -center.z);
    arms.current = [['L', 1, 'hand'] as const, ['R', -1, 'handRight'] as const].flatMap(([suffix, side, key]) => {
      const fist = model.getObjectByName(`Fist${suffix}`);
      if (!(fist instanceof Bone)) return [];
      const joints = ['LowerArm', 'UpperArm', 'Shoulder'].flatMap(name => {
        const bone = model.getObjectByName(name + suffix); return bone instanceof Bone ? [bone] : [];
      });
      return [{ fist, joints, side, key, held: joints.map(() => new Quaternion()), warm: false }];
    });
    rig.current = spec.natural ? createBodyRig(model) : null;
    return () => { rig.current?.restore(); rig.current = null; mixer.stopAllAction(); owned.forEach(m => m.dispose()); };
  }, [actions, mixer, model, spec]);

  // Rendering only: the player's single stepper advances both characters first.
  useFrame((_, delta) => {
    const group = root.current, element = wrapper.current;
    if (!group || !element) return;
    step?.(delta);
    const s = spec.state(runtime.current);
    const walking = s.phase === 'walking' || s.phase === 'stepping' || s.phase === 'returning' || (spec.walksWhilePushing && s.phase === 'pushing');
    const next = actions[walking ? 'Walk' : 'Idle'];
    if (next && next !== active.current) {
      active.current?.fadeOut(.2); next.reset().fadeIn(.2).play(); active.current = next;
    }
    if (next && walking) {
      next.paused = true;
      next.time = (s.distance / 72 % 1) * next.getClip().duration;
    } else if (next) next.paused = false;
    // useAnimations advances its mixer before this callback. Sample again at
    // zero delta for the distance-matched stride, never advance time twice.
    mixer.update(0);
    group.rotation.y = s.yaw;
    group.position.z = 0;
    group.updateMatrixWorld(true);
    const feetY = s.y - s.lift;
    const body = rig.current;
    if (s.reach > 0 && body) {
      const knob = spec.knob(s.lever);
      const height = (spec.gripDepth * Math.sin(ELEVATION) - (knob.y - feetY) / PPU) / Math.cos(ELEVATION);
      const knobX = (knob.x - s.x) / PPU;
      // Palms cup the knob from below to push it up and from above to pull it down.
      const palm = height + (s.target === 'on' ? -PALM_OFFSET : PALM_OFFSET);
      [math.target, math.targetRight].forEach((target, i) => {
        const spread = (i === 0 ? 1 : -1) * GRIP_SPREAD;
        target.set(knobX + Math.cos(s.yaw) * spread, palm, spec.gripDepth - Math.sin(s.yaw) * spread);
      });
      body.pose({ yaw: s.yaw, weight: s.reach, low: Math.min(1, Math.max(0, (HIGH_GRIP - height) / (HIGH_GRIP - LOW_GRIP))), targets: [math.target, math.targetRight] });
      body.hands.forEach((hand, i) => {
        hand.getWorldPosition(math.tip);
        const key = i === 0 ? 'hand' : 'handRight';
        element.dataset[`${key}X`] = (s.x + math.tip.x * PPU).toFixed(1);
        element.dataset[`${key}Y`] = (feetY + (math.tip.z * Math.sin(ELEVATION) - math.tip.y * Math.cos(ELEVATION)) * PPU).toFixed(1);
      });
    } else if (s.reach > 0) {
      const knob = spec.knob(s.lever);
      // Fixed depth; the grip height rises and falls with the knob's arc.
      const height = (spec.gripDepth * Math.sin(ELEVATION) - (knob.y - feetY) / PPU) / Math.cos(ELEVATION);
      const knobX = (knob.x - s.x) / PPU;
      for (const arm of arms.current) {
        // Palms sit on either side of the red knob, across the miner's facing.
        const spread = arm.side * GRIP_SPREAD;
        math.target.set(knobX + Math.cos(s.yaw) * spread, height, spec.gripDepth - Math.sin(s.yaw) * spread);
        arm.fist.getWorldPosition(math.tip);
        math.target.lerpVectors(math.tip, math.target, s.reach);
        // Continue from last frame's solved arm instead of the swinging clip
        // pose, so the grip converges fully and never trembles on the knob.
        if (arm.warm) {
          arm.joints.forEach((bone, i) => { const held = arm.held[i]; if (held) bone.quaternion.copy(held); });
          group.updateMatrixWorld(true);
        }
        // CCD seats each palm on the actual map-space lever knob.
        for (let iteration = 0; iteration < 30; iteration++) {
          for (const bone of arm.joints) {
            arm.fist.getWorldPosition(math.tip);
            if (math.tip.distanceToSquared(math.target) < 1e-6) break;
            const localTip = bone.worldToLocal(math.a.copy(math.tip));
            const localTarget = bone.worldToLocal(math.b.copy(math.target));
            if (localTip.lengthSq() < .00001 || localTarget.lengthSq() < .00001) continue;
            math.rotation.setFromUnitVectors(localTip.normalize(), localTarget.normalize());
            bone.quaternion.multiply(math.rotation);
            group.updateMatrixWorld(true);
          }
        }
        arm.joints.forEach((bone, i) => arm.held[i]?.copy(bone.quaternion));
        arm.warm = true;
        arm.fist.getWorldPosition(math.tip);
        element.dataset[`${arm.key}X`] = (s.x + math.tip.x * PPU).toFixed(1);
        element.dataset[`${arm.key}Y`] = (feetY + (math.tip.z * Math.sin(ELEVATION) - math.tip.y * Math.cos(ELEVATION)) * PPU).toFixed(1);
      }
    } else for (const arm of arms.current) arm.warm = false;
    element.style.transform = `translate3d(${s.x - SIZE / 2}px, ${feetY - FEET}px, 0)`;
    element.style.zIndex = String(Math.round(s.y));
    element.dataset['phase'] = s.phase;
    element.dataset['target'] = s.target;
    element.dataset['pose'] = body ? 'body' : 'arms';
    element.dataset['sceneReady'] = '1';
    element.dataset['minerX'] = s.x.toFixed(1); element.dataset['minerY'] = s.y.toFixed(1);
  });
  return <group ref={root}><primitive object={model} /></group>;
}

/** `badge` rides above the character's head, inside the same moving box. */
export function LeverAttendant({ runtime, spec, badge, step }: Props & { badge?: ReactNode }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const half = SIZE / 2 / PPU;
  return <div ref={wrapper} className="player-character" aria-label={spec.label} data-testid={spec.testId}
    style={{ transform: `translate3d(${spec.home.x - SIZE / 2}px, ${spec.home.y - FEET}px, 0)` }}>
    <Canvas style={{ pointerEvents: 'none' }} resize={{ offsetSize: true }} orthographic dpr={[1, 1.5]} shadows
      camera={{ position: [0, Math.sin(ELEVATION) * 10, Math.cos(ELEVATION) * 10], left: -half, right: half, top: FEET / PPU, bottom: (FEET - SIZE) / PPU, near: .1, far: 50 }}
      gl={{ alpha: true, antialias: true }} onCreated={s => { s.gl.setClearColor(0, 0); s.camera.lookAt(0, 0, 0); }}>
      <hemisphereLight args={['#fff7df', '#536b45', 1.5]} />
      <directionalLight position={[-3, 7, 5]} intensity={2.3} color="#fff1cf" castShadow shadow-mapSize={[512, 512]} />
      <Environment resolution={64}><Lightformer intensity={1.5} position={[0, 5, 0]} scale={[8, 8, 1]} /><Lightformer intensity={.7} color="#a9d7ee" position={[-4, 2, 2]} rotation-y={Math.PI / 2} scale={[5, 3, 1]} /></Environment>
      <mesh rotation-x={-Math.PI / 2} position={[0, -.01, 0]} receiveShadow><planeGeometry args={[3, 3]} /><shadowMaterial transparent opacity={.28} /></mesh>
      <Suspense fallback={null}><AttendantModel runtime={runtime} wrapper={wrapper} spec={spec} step={step} /></Suspense>
    </Canvas>
    {badge}
  </div>;
}