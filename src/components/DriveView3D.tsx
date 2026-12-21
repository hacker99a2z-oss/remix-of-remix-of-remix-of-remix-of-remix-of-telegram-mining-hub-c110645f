import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { InstancedMesh, Object3D, SRGBColorSpace, Vector3 } from 'three';
import { Car } from './F1Car';
import { buildFenceLayout } from '@/game/fence-layout';
import type { CarState } from '@/game/sim/car';
import type { MoveInput } from '@/game/sim/player';
import { START_LINE } from './RaceStart';
import { SHOW_MAP_ART } from '@/game/map-art';
import mapImage from '@/assets/mining-map-clean-reference.png.asset.json';

// 1 world unit = 20 map px, matching the F1 car model's scale.
const U = 20;
const W = 1231 / U, H = 1277 / U;

function MapGround() {
  const tex = useTexture(mapImage.url);
  const gl = useThree(s => s.gl);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = gl.capabilities.getMaxAnisotropy();
  return (
    <mesh rotation-x={-Math.PI / 2} position={[W / 2, 0, H / 2]} receiveShadow>
      <planeGeometry args={[W, H]} /><meshStandardMaterial map={tex} roughness={.95} />
    </mesh>
  );
}

function Ground() {
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[W / 2, -.02, H / 2]} receiveShadow>
        <planeGeometry args={[400, 400]} /><meshStandardMaterial color="#5f9d3a" />
      </mesh>
      {SHOW_MAP_ART && <MapGround />}
    </>
  );
}

function StartLine3D() {
  const { left, right, y, square } = START_LINE;
  const cols = Math.round((right - left) / square);
  const x0 = left + (right - left - cols * square) / 2;
  return (
    <group data-start-line>
      {Array.from({ length: cols * 2 }, (_, i) => {
        const c = i % cols, r = Math.floor(i / cols);
        return (
          <mesh key={i} rotation-x={-Math.PI / 2} position={[(x0 + (c + .5) * square) / U, .01, (y - square + (r + .5) * square) / U]}>
            <planeGeometry args={[square / U, square / U]} />
            <meshStandardMaterial color={(c + r) % 2 ? '#111' : '#fff'} roughness={.8} />
          </mesh>
        );
      })}
    </group>
  );
}

function Fences() {
  const layout = useMemo(() => buildFenceLayout(), []);
  const posts = useRef<InstancedMesh>(null);
  const rails = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const o = new Object3D();
    const used = new Set(layout.rails.flat());
    layout.posts.forEach((p, i) => {
      o.position.set(p.x / U, used.has(i) ? .32 : -5, p.y / U); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix();
      posts.current?.setMatrixAt(i, o.matrix);
    });
    let n = 0;
    for (const [a, b] of layout.rails) {
      const p = layout.posts[a], q = layout.posts[b];
      if (!p || !q) continue;
      const len = Math.hypot(q.x - p.x, q.y - p.y) / U;
      for (const h of [.25, .5]) {
        o.position.set((p.x + q.x) / 2 / U, h, (p.y + q.y) / 2 / U);
        o.rotation.set(0, -Math.atan2(q.y - p.y, q.x - p.x), 0);
        o.scale.set(len, 1, 1); o.updateMatrix();
        rails.current?.setMatrixAt(n++, o.matrix);
      }
    }
    if (posts.current) posts.current.instanceMatrix.needsUpdate = true;
    if (rails.current) { rails.current.count = n; rails.current.instanceMatrix.needsUpdate = true; }
  }, [layout]);
  return (
    <>
      <instancedMesh ref={posts} args={[undefined, undefined, layout.posts.length]} castShadow>
        <boxGeometry args={[.13, .64, .13]} /><meshStandardMaterial color="#7a4a24" roughness={.9} />
      </instancedMesh>
      <instancedMesh ref={rails} args={[undefined, undefined, layout.rails.length * 2]} castShadow>
        <boxGeometry args={[1, .08, .06]} /><meshStandardMaterial color="#a8703c" roughness={.85} />
      </instancedMesh>
    </>
  );
}

function Chase({ car, input, active }: { car: CarState; input: RefObject<MoveInput>; active: RefObject<boolean> }) {
  const holder = useRef<Object3D>(null);
  const camera = useThree(s => s.camera);
  const look = useMemo(() => new Vector3(), []);
  const want = useMemo(() => new Vector3(), []);
  const none = useRef<HTMLDivElement>(null);
  const noFollow = useRef<((x: number, y: number, heading?: number) => void) | null>(null);
  const first = useRef(true);
  // Smoothed follow target: kerb contact nudges the car's position and heading every frame,
  // so the camera follows a damped copy instead and the screen never shakes.
  const cam = useRef({ x: 0, y: 0, h: 0 });
  useFrame((_, delta) => {
    holder.current?.position.set(car.x / U, 0, car.y / U);
    const c = cam.current;
    if (first.current) { c.x = car.x; c.y = car.y; c.h = car.heading; }
    const kp = first.current ? 1 : 1 - Math.exp(-8 * delta);
    const kh = first.current ? 1 : 1 - Math.exp(-3 * delta);
    c.x += (car.x - c.x) * kp; c.y += (car.y - c.y) * kp;
    const dh = Math.atan2(Math.sin(car.heading - c.h), Math.cos(car.heading - c.h));
    c.h += dh * kh;
    const fx = Math.sin(c.h), fz = -Math.cos(c.h);
    want.set(c.x / U - fx * 6.5, 4.2, c.y / U - fz * 6.5);
    const k = first.current ? 1 : 1 - Math.exp(-6 * delta);
    first.current = false;
    camera.position.lerp(want, k);
    look.set(c.x / U + fx * 4, .1, c.y / U + fz * 4);
    camera.lookAt(look);
  });
  return (
    <group ref={holder}>
      <Car visual car={car} input={input} active={active} wrapper={none} follow={noFollow} />
    </group>
  );
}

export function DriveView3D({ carRef, input, active }: { carRef: RefObject<CarState>; input: RefObject<MoveInput>; active: RefObject<boolean> }) {
  return (
    <div data-testid="drive-view-3d" className="absolute inset-0 z-40">
      <Canvas shadows dpr={[1, 2]} camera={{ fov: 60, near: .1, far: 300 }}>
        <color attach="background" args={['#9fd4f5']} />
        <fog attach="fog" args={['#9fd4f5', 40, 110]} />
        <hemisphereLight args={['#ffffff', '#4a6b2a', .9]} />
        <directionalLight position={[30, 50, 20]} intensity={1.6} castShadow />
        <Ground />
        <StartLine3D />
        <Fences />
        <Chase car={carRef.current} input={input} active={active} />
      </Canvas>
    </div>
  );
}
