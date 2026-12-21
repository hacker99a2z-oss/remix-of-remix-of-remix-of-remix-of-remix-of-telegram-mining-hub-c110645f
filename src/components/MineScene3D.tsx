import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SHOW_MAP_ART } from "@/game/map-art";
import mapImage from "@/assets/mining-map-clean-reference.png.asset.json";

// Animates the picture itself: every surface samples the native map pixels, so the
// machine, fan, pipes, pump and pond look exactly like the art, only alive.
// Starts well above the chimney so rising smoke fades out before it reaches the canvas edge.
export const SCENE_BOX = { left: 40, top: 30, width: 540, height: 840 };
const MAP = { w: 1231, h: 1277 };
const CX = SCENE_BOX.left + SCENE_BOX.width / 2, CY = SCENE_BOX.top + SCENE_BOX.height / 2;
const sx = (px: number) => px - CX, sy = (py: number) => -(py - CY);

// Measured on the map art (native px).
const FAN = { cx: 235, cy: 229, rx: 30, ry: 21 };
const CHIMNEY = { x: 325, y: 237 };
const POND = { left: 160, top: 455, right: 500, bottom: 700 };
const MACHINE_HIT = { left: 205, top: 222, right: 348, bottom: 402 };
const PUMP_HIT = { left: 390, top: 315, right: 525, bottom: 468 };
const FAN_MAX = 16, FAN_EASE = 1.4;

type Props = { miningOn: boolean; waterOn: boolean; onMining: (on: boolean) => void; onWater: (on: boolean) => void };

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
// Native rect of a plane -> map uv.
const MAPUV = `uniform sampler2D map; uniform vec4 rect; vec2 toMap(vec2 px){ return vec2(px.x/${MAP.w}.0, 1.0 - px.y/${MAP.h}.0); }
  vec2 pxOf(vec2 uv){ return vec2(rect.x + uv.x*rect.z, rect.y + (1.0-uv.y)*rect.w); }`;

function useMapTexture() {
  return useMemo(() => {
    const t = new THREE.TextureLoader().load(mapImage.url);
    t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
  }, []);
}

function Patch({ rect, frag, uniforms, z = 0, onFrame }: { rect: [number, number, number, number]; frag: string; uniforms: Record<string, THREE.IUniform>; z?: number; onFrame?: (u: Record<string, THREE.IUniform>, dt: number) => void }) {
  const [l, t, w, h] = rect;
  const mat = useMemo(() => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: VERT, fragmentShader: MAPUV + frag,
    uniforms: { ...uniforms, rect: { value: new THREE.Vector4(l, t, w, h) } } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, d) => onFrame?.(mat.uniforms, Math.min(d, .05)));
  return <mesh position={[sx(l + w / 2), sy(t + h / 2), z]} material={mat}><planeGeometry args={[w, h]} /></mesh>;
}

function Fan({ on, map }: { on: boolean; map: THREE.Texture }) {
  const speed = useRef(0);
  const frag = `varying vec2 vUv; uniform float ang;
    void main(){ vec2 px = pxOf(vUv); vec2 q = vec2((px.x-${FAN.cx.toFixed(1)}), (px.y-${FAN.cy.toFixed(1)})*${(FAN.rx / FAN.ry).toFixed(4)});
      float r = length(q); if (r > ${FAN.rx.toFixed(1)}) discard;
      float c = cos(ang), s = sin(ang); vec2 rq = vec2(c*q.x - s*q.y, s*q.x + c*q.y);
      vec2 src = vec2(${FAN.cx.toFixed(1)} + rq.x, ${FAN.cy.toFixed(1)} + rq.y*${(FAN.ry / FAN.rx).toFixed(4)});
      vec4 col = texture2D(map, toMap(src));
      float a = smoothstep(${FAN.rx.toFixed(1)}, ${(FAN.rx - 4).toFixed(1)}, r);
      gl_FragColor = vec4(col.rgb, a); }`;
  return <Patch rect={[FAN.cx - FAN.rx, FAN.cy - FAN.ry - 2, FAN.rx * 2, FAN.ry * 2 + 4]} frag={frag} z={2}
    uniforms={{ map: { value: map }, ang: { value: 0 } }}
    onFrame={(u, dt) => { speed.current += ((on ? FAN_MAX : 0) - speed.current) * (1 - Math.exp(-FAN_EASE * dt)); u['ang']!.value += speed.current * dt; }} />;
}

function Pond({ on, map }: { on: boolean; map: THREE.Texture }) {
  const frag = `varying vec2 vUv; uniform float t; uniform float flow;
    void main(){ vec2 px = pxOf(vUv); vec4 base = texture2D(map, toMap(px));
      float water = smoothstep(30., 70., base.b*255. - base.r*255.) * step(base.g, base.b + .05);
      if (water < .01) discard;
      vec2 d = vec2(sin(px.y*.09 + t*1.6) + sin(px.x*.05 - t*1.1), cos(px.x*.08 + t*1.3) + sin(px.y*.06 + t*.9)) * 1.6;
      vec2 o = px - vec2(335., 500.); float rd = length(o*vec2(1.,1.6));
      float rip = sin(rd*.22 - t*6.) * exp(-rd*.02) * flow; d += normalize(o+.001) * rip * 2.5;
      vec4 col = texture2D(map, toMap(px + d));
      float glint = pow(max(0., sin(px.x*.07 + px.y*.11 + t*1.2 + sin(px.y*.04 - t))), 24.) * .35;
      col.rgb += glint + max(rip, 0.) * .12;
      gl_FragColor = vec4(col.rgb, water); }`;
  return <Patch rect={[POND.left, POND.top, POND.right - POND.left, POND.bottom - POND.top]} frag={frag}
    uniforms={{ map: { value: map }, t: { value: 0 }, flow: { value: 0 } }}
    onFrame={(u, dt) => { u['t']!.value += dt; u['flow']!.value += ((on ? 1 : 0) - u['flow']!.value) * (1 - Math.exp(-2 * dt)); }} />;
}

function Smoke({ on }: { on: boolean }) {
  // Puffs leave the pipe as wide as its round opening (32 px across), spread further as they climb and thin out to nothing.
  // Switching off only stops new puffs: the ones already in the air finish their climb.
  const N = 48;
  const tex = useMemo(() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
    const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, "rgba(240,240,240,1)"); r.addColorStop(.55, "rgba(215,215,215,.55)"); r.addColorStop(1, "rgba(215,215,215,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }, []);
  const parts = useMemo(() => Array.from({ length: N }, () => ({ life: 1, dx: 0, spin: 0 })), []);
  const refs = useRef<(THREE.Sprite | null)[]>([]), acc = useRef(0);
  useFrame((_, d) => {
    const dt = Math.min(d, .05); acc.current += dt;
    if (on && acc.current > .08) { acc.current = 0; const p = parts.find(q => q.life >= 1); if (p) { p.life = 0; p.dx = (Math.random() - .5) * 6; p.spin = Math.random() * 6; } }
    parts.forEach((p, i) => { const s = refs.current[i]; if (!s) return;
      if (p.life < 1) p.life = Math.min(1, p.life + dt / 3.7); const l = p.life; s.visible = l < 1;
      s.position.set(sx(CHIMNEY.x) + p.dx * (.6 + l * 5) + l * 12, sy(CHIMNEY.y) + Math.pow(l, .85) * 175, 3);
      const sc = 54 + l * l * 45 + l * 78; s.scale.set(sc, sc, 1);
      const m = s.material as THREE.SpriteMaterial; m.opacity = Math.min(1, l * 12) * Math.pow(1 - l, 1.3) * .9; m.rotation = p.spin + l; });
  });
  return <>{parts.map((_, i) => <sprite key={i} ref={el => { refs.current[i] = el; }} visible={false}><spriteMaterial map={tex} transparent depthWrite={false} /></sprite>)}</>;
}

function TapArea({ r, label, onTap }: { r: { left: number; top: number; right: number; bottom: number }; label: string; onTap: () => void }) {
  return <button type="button" aria-label={label} onClick={onTap} className="absolute cursor-pointer bg-transparent"
    style={{ left: r.left - SCENE_BOX.left, top: r.top - SCENE_BOX.top, width: r.right - r.left, height: r.bottom - r.top }} />;
}

function MapArt(p: Props) {
  const map = useMapTexture();
  useEffect(() => () => map.dispose(), [map]);
  return <>
    <Pond on={p.waterOn} map={map} />
    <Fan on={p.miningOn} map={map} />
  </>;
}

function Scene(p: Props) {
  return <>
    {SHOW_MAP_ART && <MapArt {...p} />}
    <Smoke on={p.miningOn} />
  </>;
}

export default function MineScene3D(props: Props) {
  return <div data-testid="mine-scene-3d" className="absolute z-20"
    style={{ left: SCENE_BOX.left, top: SCENE_BOX.top, width: SCENE_BOX.width, height: SCENE_BOX.height }}>
    <Canvas orthographic flat resize={{ offsetSize: true }} dpr={[1, 2]} gl={{ alpha: true, antialias: true }}
      camera={{ position: [0, 0, 100], zoom: 1, near: 1, far: 1000 }}
      onCreated={({ gl }) => { gl.setClearColor(0x000000, 0); gl.domElement.parentElement?.parentElement?.setAttribute("data-scene-ready", "true"); }}>
      <Scene {...props} />
    </Canvas>
    <TapArea r={MACHINE_HIT} label="Mining machine ON/OFF" onTap={() => props.onMining(!props.miningOn)} />
    <TapArea r={PUMP_HIT} label="Water pump ON/OFF" onTap={() => props.onWater(!props.waterOn)} />
  </div>;
}
