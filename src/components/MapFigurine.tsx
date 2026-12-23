import { Suspense, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import { Box3, Mesh, Vector3 } from 'three';
import figurine2Model from '@/assets/models/figurine-2.glb.asset.json';
import figurine3Model from '@/assets/models/figurine-3.glb.asset.json';

/** One still figurine: where the owner marked the lawn (native map px, middle of its base), its height in scene units (25 map px each) and the turn that faces it out of the map. */
export type FigurineSpec = { id: string; label: string; url: string; spot: { x: number; y: number }; height: number; yaw: number };
export const FIGURINES: readonly FigurineSpec[] = [
  // The sources face their own -X; turned a quarter so they look out of the map at the viewer. The stone golem is alive now: GolemWarrior.
  { id: 'map-figurine-2', label: 'Barbarian warrior woman on the palace lawn', url: figurine2Model.url, spot: { x: 1169, y: 470 }, height: 2.6, yaw: -Math.PI / 2 },
  { id: 'map-figurine-3', label: 'Red dragon on the palace path', url: figurine3Model.url, spot: { x: 1025, y: 426 }, height: 2.6, yaw: -Math.PI / 2 },
];
// Canvas box in map px; FEET is where the base touches the map inside it.
// Seen from straight above (owner request): the feet sit at the box centre and the camera looks down.
const SIZE = 120, FEET = SIZE / 2, PPU = 25, ELEVATION = Math.PI / 2;

function FigurineModel({ spec, wrapper }: { spec: FigurineSpec; wrapper: RefObject<HTMLDivElement | null> }) {
  const { scene } = useGLTF(spec.url);
  // The source is not centred or grounded: measure it once and stand it on the origin.
  const { model, scale, offset } = useMemo(() => {
    const model = scene.clone(true);
    const box = new Box3().setFromObject(model), size = box.getSize(new Vector3()), centre = box.getCenter(new Vector3());
    const scale = spec.height / size.y;
    return { model, scale, offset: [-centre.x * scale, -box.min.y * scale, -centre.z * scale] as const };
  }, [scene, spec.height]);
  useLayoutEffect(() => {
    model.traverse(o => { if (o instanceof Mesh) o.castShadow = true; });
    if (wrapper.current) wrapper.current.dataset['sceneReady'] = '1';
  }, [model, wrapper]);
  return <group rotation-y={spec.yaw}><group position={offset} scale={scale}><primitive object={model} /></group></group>;
}

for (const f of FIGURINES) useGLTF.preload(f.url);

/** One of the owner's figurines, standing still on the palace lawn in map space so panning cannot detach it. */
export function MapFigurine({ spec }: { spec: FigurineSpec }) {
  const half = SIZE / 2 / PPU;
  const wrapper = useRef<HTMLDivElement>(null);
  return (
    <div ref={wrapper} className="player-character" aria-label={spec.label} data-testid={spec.id}
      style={{ width: SIZE, height: SIZE, zIndex: Math.round(spec.spot.y), transform: `translate3d(${spec.spot.x - SIZE / 2}px, ${spec.spot.y - FEET}px, 0)` }}>
      <Canvas style={{ pointerEvents: 'none' }} resize={{ offsetSize: true }} orthographic frameloop="demand" dpr={[1, import.meta.env.DEV ? 6 : 2]} shadows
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
        <Suspense fallback={null}><FigurineModel spec={spec} wrapper={wrapper} /></Suspense>
      </Canvas>
    </div>
  );
}
