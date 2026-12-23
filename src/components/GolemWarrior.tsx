import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import { AdditiveBlending, Bone, CanvasTexture, Color, Group, InstancedMesh, Matrix4, Mesh, PointLight, Quaternion, Vector3 } from 'three';
import { SkeletonUtils } from 'three-stdlib';
import golemModel from '@/assets/models/stone-golem.glb.asset.json';
import { createGolemPose, golemPose, GOLEM_BONES, type GolemBone } from '@/game/golem-pose';
import { createGolem, golemSwing, stepGolem, GOLEM_HEIGHT, GOLEM_HOME, GOLEM_STRIDE_UNITS, GOLEM_WALK, type GolemState } from '@/game/sim/golem';

// Canvas box in map px; FEET is where the soles touch the map inside it. The box leaves room for the
// sword raised over the shoulder, swung out to the side, and the flames above it.
// Seen from straight above (owner request): the feet sit at the box centre and the camera looks down.
const SIZE = 210, FEET = SIZE / 2, PPU = 25, ELEVATION = Math.PI / 2;
// The model is 1 unit tall.
const GOLEM_SCALE = GOLEM_HEIGHT / PPU;

// The sword blade in the right hand's own space (model units), measured from the model: from the guard to
// the point, and the direction across its flat, whose two ends are the cutting edges.
const BLADE_BASE = new Vector3(-.03, -.16, .05), BLADE_TIP = new Vector3(-.2, -.41, .15);
const BLADE_ACROSS = new Vector3(-.849, .523, .079), BLADE_HALF_WIDTH = .05;
const FLAMES = 110;
/** Flames born each second with the sword at rest, and extra ones per scene unit the point travels. */
const FLAME_RATE = 75, FLAME_TRAIL = 26;
// Colours stay bright to the end: a flame dies by thinning away, because a dim one would draw as dark smoke over the map.
const HOT = new Color(1, .86, .42), WARM = new Color(1, .42, .06), EMBER = new Color(.95, .16, 0);

export type GolemDebug = {
  readonly state: GolemState;
  /** True stops the golem's own stepping so a test can place him and pick a pose. */
  paused: boolean;
  /** Walk blend to draw while paused, 0 standing to 1 walking. */
  blend: number;
  sim: (seconds: number) => number;
};
declare global { interface Window { __golem?: GolemDebug } }

function flameTexture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(.3, 'rgba(255,255,255,.55)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, 64, 64);
  }
  return new CanvasTexture(canvas);
}

function GolemModel({ wrapper }: { wrapper: RefObject<HTMLDivElement | null> }) {
  const root = useRef<Group>(null);
  const flames = useRef<InstancedMesh>(null);
  const { scene } = useGLTF(golemModel.url);
  const model = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const state = useMemo(createGolem, []);
  const pose = useMemo(createGolemPose, []);
  const bones = useMemo(() => {
    const found = new Map<GolemBone, Bone>();
    for (const name of GOLEM_BONES) { const bone = model.getObjectByName(name); if (bone instanceof Bone) found.set(name, bone); }
    return found;
  }, [model]);
  const hipsRest = useMemo(() => bones.get('Hips')?.position.clone() ?? new Vector3(), [bones]);
  const glow = useMemo(flameTexture, []);
  // The fire lights the stone beside it; it rides on the sword hand.
  const light = useMemo(() => { const l = new PointLight('#ff8a2a', 0, 2.2, 1.6); l.position.copy(BLADE_BASE).lerp(BLADE_TIP, .5); return l; }, []);
  const fire = useMemo(() => ({
    at: new Float32Array(FLAMES * 3), speed: new Float32Array(FLAMES * 3), age: new Float32Array(FLAMES).fill(1), life: new Float32Array(FLAMES).fill(1),
    size: new Float32Array(FLAMES), next: 0, owed: 0, tip: new Vector3(), started: false,
  }), []);
  const scratch = useMemo(() => ({ a: new Vector3(), b: new Vector3(), tip: new Vector3(), matrix: new Matrix4(), scale: new Vector3(), colour: new Color(), turn: new Quaternion() }), []);
  const motion = useRef({ blend: 0, time: 0 });
  const debug = useRef({ paused: false, blend: 0 });

  useLayoutEffect(() => {
    model.traverse(o => { if (o instanceof Mesh) { o.castShadow = true; o.frustumCulled = false; } });
    const hand = bones.get('RHand');
    hand?.add(light);
    const mesh = flames.current;
    if (mesh) { const dark = new Color(0, 0, 0), none = new Matrix4().makeScale(0, 0, 0); for (let i = 0; i < FLAMES; i++) { mesh.setColorAt(i, dark); mesh.setMatrixAt(i, none); } }
    return () => { hand?.remove(light); };
  }, [model, bones, light]);
  useEffect(() => () => glow.dispose(), [glow]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const d = debug.current;
    window.__golem = {
      state,
      get paused() { return d.paused; }, set paused(v) { d.paused = v; },
      get blend() { return d.blend; }, set blend(v) { d.blend = v; },
      sim: seconds => { let cuts = 0; for (let t = 0; t < Math.min(seconds, 300); t += 1 / 60) if (stepGolem(state, 1 / 60)) cuts++; return cuts; },
    };
    return () => { delete window.__golem; };
  }, [state]);

  useFrame(({ camera }, delta) => {
    const group = root.current, element = wrapper.current;
    if (!group || !element) return;
    const dt = Math.min(delta, .05);
    if (!debug.current.paused) stepGolem(state, delta);
    const m = motion.current;
    m.time += dt;
    m.blend += (Math.min(1, state.speed / (GOLEM_WALK * .55)) - m.blend) * (1 - Math.exp(-8 * dt));
    const cut = golemSwing(state.mode === 'attack' ? state.swing : 0);
    golemPose({ gait: state.gait, walk: debug.current.paused ? debug.current.blend : m.blend, time: m.time, raise: cut.raise, chop: cut.chop }, GOLEM_STRIDE_UNITS, pose);
    for (const [name, bone] of bones) { const a = pose.angles[name]; bone.rotation.set(a[0], a[1], a[2], 'YXZ'); }
    bones.get('Hips')?.position.set(hipsRest.x + pose.hips.x, hipsRest.y + pose.hips.y, hipsRest.z);
    group.rotation.y = state.yaw;
    element.style.transform = `translate3d(${state.x - SIZE / 2}px, ${state.y - FEET}px, 0)`;
    element.style.zIndex = String(Math.round(state.y));
    element.dataset['sceneReady'] = '1';
    element.dataset['mode'] = state.mode;
    element.dataset['cuts'] = String(state.cuts);

    // Fire along both edges of the blade: flames are born on the steel, rise and die, so a moving sword trails them.
    const hand = bones.get('RHand'), mesh = flames.current;
    if (!hand || !mesh) return;
    group.updateWorldMatrix(true, true);
    const s = scratch, f = fire;
    s.tip.copy(BLADE_TIP).applyMatrix4(hand.matrixWorld);
    const travelled = f.started ? Math.min(s.tip.distanceTo(f.tip), 1.5) : 0;
    f.tip.copy(s.tip); f.started = true;
    f.owed += FLAME_RATE * dt + FLAME_TRAIL * travelled;
    while (f.owed >= 1) {
      f.owed -= 1;
      const i = f.next; f.next = (f.next + 1) % FLAMES;
      const along = Math.random() ** .8, edge = (Math.random() < .5 ? -1 : 1) * BLADE_HALF_WIDTH * (1 - .7 * along) * (.6 + .4 * Math.random());
      s.a.copy(BLADE_BASE).lerp(BLADE_TIP, along).addScaledVector(BLADE_ACROSS, edge).applyMatrix4(hand.matrixWorld);
      f.at[i * 3] = s.a.x; f.at[i * 3 + 1] = s.a.y; f.at[i * 3 + 2] = s.a.z;
      f.speed[i * 3] = (Math.random() - .5) * .25; f.speed[i * 3 + 1] = .55 + Math.random() * .6; f.speed[i * 3 + 2] = (Math.random() - .5) * .25;
      f.age[i] = 0; f.life[i] = .28 + Math.random() * .34; f.size[i] = .2 + Math.random() * .16;
    }
    s.turn.copy(camera.quaternion);
    for (let i = 0; i < FLAMES; i++) {
      const life = f.life[i] ?? 1, age = Math.min((f.age[i] ?? 1) + dt, life), k = age / life;
      f.age[i] = age;
      if (k >= 1) { s.matrix.makeScale(0, 0, 0); mesh.setMatrixAt(i, s.matrix); continue; }
      for (let c = 0; c < 3; c++) f.at[i * 3 + c] = (f.at[i * 3 + c] ?? 0) + (f.speed[i * 3 + c] ?? 0) * dt;
      f.speed[i * 3 + 1] = (f.speed[i * 3 + 1] ?? 0) + .9 * dt;
      // A tongue of flame: narrow, stretched upward, thinning as it rises.
      const size = (f.size[i] ?? 0) * Math.min(1, k * 10) * (1 - k) ** .8;
      s.a.set(f.at[i * 3] ?? 0, f.at[i * 3 + 1] ?? 0, f.at[i * 3 + 2] ?? 0);
      s.matrix.compose(s.a, s.turn, s.scale.set(size * .8, size * (1.2 + 1.4 * k), 1));
      mesh.setMatrixAt(i, s.matrix);
      if (k < .4) s.colour.copy(HOT).lerp(WARM, k / .4); else s.colour.copy(WARM).lerp(EMBER, (k - .4) / .6);
      mesh.setColorAt(i, s.colour);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    light.intensity = 2.4 + .7 * Math.sin(m.time * 23) + .5 * Math.sin(m.time * 37.3);
  });

  return <>
    <group ref={root} scale={GOLEM_SCALE}><primitive object={model} /></group>
    <instancedMesh ref={flames} args={[undefined, undefined, FLAMES]} frustumCulled={false} renderOrder={2}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={glow} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
    </instancedMesh>
  </>;
}

useGLTF.preload(golemModel.url);

/** The owner's stone golem: walks a beat on the left palace lawn and practises a cut with his burning sword at each stop. */
export function GolemWarrior() {
  const wrapper = useRef<HTMLDivElement>(null);
  const half = SIZE / 2 / PPU;
  return (
    <div ref={wrapper} className="player-character" aria-label="Stone golem warrior with a burning sword" data-testid="golem-warrior"
      style={{ width: SIZE, height: SIZE, transform: `translate3d(${GOLEM_HOME.x - SIZE / 2}px, ${GOLEM_HOME.y - FEET}px, 0)` }}>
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
        <mesh rotation-x={-Math.PI / 2} position={[0, -.01, 0]} receiveShadow><planeGeometry args={[8, 8]} /><shadowMaterial transparent opacity={.3} /></mesh>
        <Suspense fallback={null}><GolemModel wrapper={wrapper} /></Suspense>
      </Canvas>
    </div>
  );
}
