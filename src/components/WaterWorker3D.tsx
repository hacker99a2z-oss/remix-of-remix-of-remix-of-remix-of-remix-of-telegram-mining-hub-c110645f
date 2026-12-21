import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useAnimations, useGLTF } from '@react-three/drei';
import { AnimationAction, Box3, Group, MathUtils, Vector3 } from 'three';
import { SkeletonUtils } from 'three-stdlib';
import waterWorkerModel from '@/assets/models/water-worker.glb.asset.json';
import { VIEW_ELEVATION, type DeliveryState } from '@/lib/water-delivery';

const MODEL_HEIGHT = 3.35;
const PIXELS_PER_UNIT = 27;
const CANVAS_SIZE = 132;
const FEET_Y = 119;
const HALF_WIDTH = CANVAS_SIZE / 2 / PIXELS_PER_UNIT;

type StateRef = { current: DeliveryState };
type WorkerModelProps = { stateRef: StateRef; onReady: () => void };

function WorkerModel({ stateRef, onReady }: WorkerModelProps) {
  const root = useRef<Group>(null);
  const { scene, animations } = useGLTF(waterWorkerModel.url);
  const model = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { actions, mixer } = useAnimations(animations, root);
  const active = useRef<{ name: string; action: AnimationAction } | null>(null);
  const ready = useRef(false);
  const target = useMemo(() => new Vector3(), []);

  useLayoutEffect(() => {
    model.traverse((object) => {
      object.castShadow = true;
      object.receiveShadow = true;
    });
    const bounds = new Box3().setFromObject(model);
    const height = Math.max(.001, bounds.max.y - bounds.min.y);
    model.scale.setScalar(MODEL_HEIGHT / height);
    bounds.setFromObject(model);
    bounds.getCenter(target);
    model.position.set(-target.x, -bounds.min.y, -target.z);
    return () => { mixer.stopAllAction(); };
  }, [mixer, model, target]);

  useFrame((_, delta) => {
    const group = root.current;
    if (!group) return;
    const state = stateRef.current;
    const moving = state.action === 'walking' || state.action === 'stepping' || state.action === 'turning';
    const carrying = state.waterLevel > .01;
    let clip = 'Idle';
    if (moving) clip = carrying ? 'Walk_Carry' : 'Walk';
    else if (state.action === 'placing' || state.action === 'lifting') clip = 'PickUp';
    else if (state.action === 'raising' || state.action === 'pouring' || state.action === 'lowering') clip = 'Shoot_OneHanded';
    else if (carrying) clip = 'Walk_Carry';

    const next = actions[clip];
    if (next && active.current?.name !== clip) {
      active.current?.action.fadeOut(.14);
      next.reset().fadeIn(.14).play();
      active.current = { name: clip, action: next };
    }
    const current = active.current?.action;
    if (current) {
      if (moving) {
        current.paused = true;
        const cycle = ((state.phi / (Math.PI * 2)) % 1 + 1) % 1;
        current.time = cycle * current.getClip().duration;
      } else if (clip === 'PickUp') {
        current.paused = true;
        current.time = state.crouch * current.getClip().duration * .52;
      } else if (clip === 'Shoot_OneHanded') {
        current.paused = true;
        current.time = state.raise * Math.min(.32, current.getClip().duration * .55);
      } else if (clip === 'Walk_Carry') {
        current.paused = true;
        current.time = 0;
      } else {
        current.paused = false;
      }
    }

    // The GLB faces +Z. Map headings grow clockwise on screen, so right = +X and down = +Z.
    group.rotation.y = MathUtils.euclideanModulo(Math.PI / 2 - state.heading + Math.PI, Math.PI * 2) - Math.PI;
    mixer.update(Math.min(delta, .05));
    if (!ready.current) {
      ready.current = true;
      onReady();
    }
  });

  return <group ref={root}><primitive object={model} /></group>;
}

export function WaterWorker3D({ stateRef, onReady }: WorkerModelProps) {
  return (
    <div className="worker-3d-canvas" aria-hidden="true">
      <Canvas
        resize={{ offsetSize: true }}
        shadows
        orthographic
        dpr={[1, 1.5]}
        camera={{
          position: [0, Math.sin(VIEW_ELEVATION) * 10, Math.cos(VIEW_ELEVATION) * 10],
          zoom: 1,
          left: -HALF_WIDTH,
          right: HALF_WIDTH,
          top: FEET_Y / PIXELS_PER_UNIT,
          bottom: (FEET_Y - CANVAS_SIZE) / PIXELS_PER_UNIT,
          near: .1,
          far: 50,
        }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={(state) => {
          state.gl.setClearColor(0x000000, 0);
          state.camera.lookAt(0, 0, 0);
        }}
      >
        <hemisphereLight args={['#fff7df', '#536b45', 1.4]} />
        <directionalLight
          castShadow
          position={[-3, 7, 5]}
          intensity={2.2}
          color="#fff1cf"
          shadow-mapSize={[512, 512]}
          shadow-camera-left={-3}
          shadow-camera-right={3}
          shadow-camera-top={4}
          shadow-camera-bottom={-2}
        />
        <Environment resolution={64}>
          <Lightformer intensity={1.5} position={[0, 5, 0]} scale={[8, 8, 1]} />
          <Lightformer intensity={.7} color="#a9d7ee" position={[-4, 2, 2]} rotation-y={Math.PI / 2} scale={[5, 3, 1]} />
        </Environment>
        <mesh rotation-x={-Math.PI / 2} position={[0, -.015, 0]} receiveShadow>
          <planeGeometry args={[3.2, 3.2]} />
          <shadowMaterial transparent opacity={.24} />
        </mesh>
        <Suspense fallback={null}>
          <WorkerModel stateRef={stateRef} onReady={onReady} />
        </Suspense>
      </Canvas>
    </div>
  );
}

useGLTF.preload(waterWorkerModel.url);
