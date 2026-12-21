import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, ContactShadows } from "@react-three/drei";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";

const FAN_MAX = 14;
const SMOKE_COUNT = 18;

function Fan({ on }: { on: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const speed = useRef(0);
  useFrame((_, d) => {
    const dt = Math.min(d, 0.05);
    speed.current += ((on ? FAN_MAX : 0) - speed.current) * (1 - Math.exp(-2 * dt));
    if (ref.current) ref.current.rotation.y += speed.current * dt;
  });
  return (
    <group position={[0, 2.62, 0]}>
      <mesh><cylinderGeometry args={[1.05, 1.05, 0.12, 48, 1, true]} /><meshStandardMaterial color="#3a3f44" metalness={0.8} roughness={0.35} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, -0.05, 0]}><cylinderGeometry args={[1, 1, 0.02, 48]} /><meshStandardMaterial color="#111" /></mesh>
      <group ref={ref}>
        <mesh><cylinderGeometry args={[0.16, 0.16, 0.14, 20]} /><meshStandardMaterial color="#c9a227" metalness={0.9} roughness={0.25} /></mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[0.35, (i * Math.PI) / 2, 0]} position={[Math.sin((i * Math.PI) / 2) * 0.5, 0, Math.cos((i * Math.PI) / 2) * 0.5]}>
            <boxGeometry args={[0.32, 0.03, 0.78]} /><meshStandardMaterial color="#b8bec4" metalness={0.85} roughness={0.3} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Smoke({ on }: { on: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const parts = useMemo(() => Array.from({ length: SMOKE_COUNT }, (_, i) => ({ t: i / SMOKE_COUNT, x: (Math.random() - 0.5) * 0.2 })), []);
  const emit = useRef(0);
  useFrame((_, d) => {
    const dt = Math.min(d, 0.05);
    emit.current += ((on ? 1 : 0) - emit.current) * (1 - Math.exp(-1.5 * dt));
    parts.forEach((p, i) => {
      p.t = (p.t + dt * 0.35) % 1;
      const m = refs.current[i];
      if (!m) return;
      const s = 0.18 + p.t * 0.9;
      m.position.set(1.55 + p.x + p.t * 0.6, 3.6 + p.t * 3, -0.6);
      m.scale.setScalar(s);
      (m.material as THREE.MeshStandardMaterial).opacity = (1 - p.t) * 0.55 * emit.current;
    });
  });
  return <>{parts.map((_, i) => (
    <mesh key={i} ref={(m) => { refs.current[i] = m; }}>
      <sphereGeometry args={[1, 14, 14]} /><meshStandardMaterial color="#9a9a9a" transparent depthWrite={false} roughness={1} />
    </mesh>))}</>;
}

function Machine({ on, water }: { on: boolean; water: boolean }) {
  const steel = <meshStandardMaterial color="#5d6a73" metalness={0.7} roughness={0.4} />;
  const flow = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (flow.current) flow.current.emissiveIntensity = water ? 0.6 + Math.sin(clock.elapsedTime * 6) * 0.3 : 0;
  });
  return (
    <group>
      {/* base */}
      <mesh position={[0, 0.15, 0]} castShadow><boxGeometry args={[3.4, 0.3, 2.6]} /><meshStandardMaterial color="#2c3035" metalness={0.6} roughness={0.5} /></mesh>
      {/* body */}
      <mesh position={[0, 1.4, 0]} castShadow><boxGeometry args={[2.6, 2.2, 2.2]} /><meshStandardMaterial color="#c8642b" metalness={0.4} roughness={0.45} /></mesh>
      {[-0.7, 0, 0.7].map((x) => (
        <mesh key={x} position={[x, 1.4, 1.11]}><boxGeometry args={[0.5, 1.6, 0.04]} /><meshStandardMaterial color="#8f4318" roughness={0.6} /></mesh>
      ))}
      {/* status lamp */}
      <mesh position={[1.0, 2.3, 1.12]}><sphereGeometry args={[0.09, 16, 16]} /><meshStandardMaterial color={on ? "#3dff6a" : "#5a1a1a"} emissive={on ? "#3dff6a" : "#000"} emissiveIntensity={1.5} /></mesh>
      {/* top plate */}
      <mesh position={[0, 2.55, 0]}><boxGeometry args={[2.7, 0.1, 2.3]} />{steel}</mesh>
      <Fan on={on} />
      {/* chimney */}
      <mesh position={[1.55, 2.1, -0.6]} castShadow><cylinderGeometry args={[0.22, 0.26, 3, 24]} />{steel}</mesh>
      <mesh position={[1.55, 3.62, -0.6]}><cylinderGeometry args={[0.3, 0.3, 0.12, 24]} /><meshStandardMaterial color="#222" metalness={0.6} /></mesh>
      <mesh position={[1.42, 1.2, -0.6]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.15, 0.15, 0.3, 16]} />{steel}</mesh>
      <Smoke on={on} />
      {/* water inlet pipe on the side */}
      <mesh position={[-1.6, 0.9, 0.3]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.16, 0.16, 0.6, 20]} />{steel}</mesh>
      <mesh position={[-1.92, 0.9, 0.3]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.24, 0.24, 0.08, 20]} /><meshStandardMaterial color="#c9a227" metalness={0.9} roughness={0.25} /></mesh>
      {/* water line connected */}
      <mesh position={[-3.4, 0.9, 0.3]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.14, 0.14, 2.9, 20]} />
        <meshStandardMaterial ref={flow} color="#7fc8ff" emissive="#2a9dff" transparent opacity={0.75} metalness={0.1} roughness={0.1} />
      </mesh>
      {/* valve */}
      <mesh position={[-2.4, 1.15, 0.3]}><torusGeometry args={[0.18, 0.04, 8, 24]} /><meshStandardMaterial color="#b22" /></mesh>
    </group>
  );
}

export default function MachineShowcase() {
  const [on, setOn] = useState(true);
  const [water, setWater] = useState(true);
  return (
    <div className="relative h-dvh w-full bg-background">
      <Canvas shadows camera={{ position: [6, 4.5, 7], fov: 45 }} onCreated={({ gl }) => gl.domElement.parentElement?.parentElement?.setAttribute("data-scene-ready", "")}>
        <color attach="background" args={["#cfd8dc"]} />
        <ambientLight intensity={0.4} />
        <directionalLight position={[5, 8, 4]} intensity={1.6} castShadow />
        <Environment>
          <Lightformer intensity={2} position={[0, 5, 0]} scale={[10, 10, 1]} />
          <Lightformer intensity={1} color="#8bb" position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
        </Environment>
        <Machine on={on} water={water} />
        <ContactShadows position={[0, 0, 0]} opacity={0.5} scale={14} blur={2} />
        <OrbitControls target={[0, 1.6, 0]} enablePan={false} />
      </Canvas>
      <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-3">
        <button onClick={() => setOn((v) => !v)} className="rounded-full bg-primary px-5 py-2 text-primary-foreground shadow">Machine {on ? "OFF" : "ON"}</button>
        <button onClick={() => setWater((v) => !v)} className="rounded-full bg-secondary px-5 py-2 text-secondary-foreground shadow">Pani {water ? "OFF" : "ON"}</button>
      </div>
    </div>
  );
}
