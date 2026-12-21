import {
  Bone,
  BufferGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SkinnedMesh,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  type Object3D,
} from 'three';
import referenceHeadAsset from '@/assets/reference-boy-head.png.asset.json';

const HEAD_RX = .54;
const HEAD_RY = .56;
const HEAD_RZ = .42;

/** A rounded child-like skull with full cheeks and a gently tapered chin. */
function makeSkullGeometry() {
  const geometry = new SphereGeometry(1, 48, 36);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const lower = Math.max(0, -y);
    const cheek = Math.exp(-Math.pow((y + .2) * 2.3, 2)) * .035;
    positions.setX(i, positions.getX(i) * (1 - lower * lower * .20 + cheek));
    positions.setZ(i, positions.getZ(i) * (1 - lower * .08));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Broad, swept locks with a soft base and pointed tip, rather than spherical spikes. */
function makeHairLockGeometry() {
  const geometry = new SphereGeometry(1, 28, 20);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const towardTip = (y + 1) / 2;
    const taper = Math.pow(Math.max(0, 1 - towardTip), .52) * .88 + .045;
    const bend = towardTip * towardTip * .16;
    positions.setX(i, positions.getX(i) * taper + bend);
    positions.setZ(i, positions.getZ(i) * taper + Math.sin(towardTip * Math.PI) * .07);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Projects the owner's exact head art onto the real front/top ellipsoid surface. */
function makeReferenceSurfaceGeometry() {
  const geometry = new SphereGeometry(1, 64, 48);
  const positions = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < positions.count; i++) {
    const originalY = positions.getY(i);
    const lower = Math.max(0, -originalY);
    const cheek = Math.exp(-Math.pow((originalY + .2) * 2.3, 2)) * .035;
    const x = positions.getX(i) * (1 - lower * lower * .20 + cheek) * .56;
    const y = originalY * .58;
    const z = positions.getZ(i) * (1 - lower * .08) * .435;
    positions.setXYZ(i, x, y, z);
    uv.setXY(i, x / 1.20 + .5, y / 1.19 + .5);
  }
  // Only the front hemisphere receives the portrait; the back remains sculpted hair.
  const index = geometry.getIndex();
  const kept: number[] = [];
  const count = index?.count ?? positions.count;
  for (let i = 0; i < count; i += 3) {
    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const c = index ? index.getX(i + 2) : i + 2;
    if ((positions.getZ(a) + positions.getZ(b) + positions.getZ(c)) / 3 > 0) kept.push(a, b, c);
  }
  geometry.setIndex(kept);
  positions.needsUpdate = true;
  uv.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/** Replaces only the sourced rig's head; its neck, body and Walk/Idle clips stay intact. */
export function customizeReferenceBoyHead(model: Object3D) {
  const head = model.getObjectByName('Head');
  if (!(head instanceof Bone)) return;
  model.updateMatrixWorld(true);

  const geometries = new Set<BufferGeometry>();
  const materials = new Set<MeshStandardMaterial | MeshBasicMaterial>();
  const material = (color: string, roughness = .55) => {
    const value = new MeshStandardMaterial({ color, roughness });
    materials.add(value);
    return value;
  };
  const skin = material('#f5b684', .66);
  const skinShade = material('#dc8c64', .72);
  const hairDark = material('#35150b', .52);
  const hair = material('#652b13', .46);
  const hairLight = material('#91421d', .43);

  // Remove the old head-weighted skin triangles without touching the animated body.
  model.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const source = object.material;
    if (Array.isArray(source)) return;
    if (source.name === 'Face' || source.name === 'Hair') object.visible = false;
    if (!(object instanceof SkinnedMesh) || source.name !== 'Skin') return;
    const headIndex = object.skeleton.bones.indexOf(head);
    const geometry = object.geometry.clone();
    const joints = geometry.getAttribute('skinIndex');
    const weights = geometry.getAttribute('skinWeight');
    if (!joints || !weights || headIndex < 0) return;
    const belongsToHead = (vertex: number) => {
      for (let k = 0; k < 4; k++) {
        if (joints.getComponent(vertex, k) === headIndex && weights.getComponent(vertex, k) > .5) return true;
      }
      return false;
    };
    const kept: number[] = [];
    const index = geometry.getIndex();
    const count = index?.count ?? geometry.getAttribute('position').count;
    for (let i = 0; i < count; i += 3) {
      const a = index ? index.getX(i) : i;
      const b = index ? index.getX(i + 1) : i + 1;
      const c = index ? index.getX(i + 2) : i + 2;
      if (!belongsToHead(a) && !belongsToHead(b) && !belongsToHead(c)) kept.push(a, b, c);
    }
    geometry.setIndex(kept);
    object.geometry = geometry;
    geometries.add(geometry);
  });

  const group = new Group();
  group.name = 'ReferenceBoyHead3D';
  const sphere = new SphereGeometry(1, 32, 24);
  const skull = makeSkullGeometry();
  const lockGeometry = makeHairLockGeometry();
  geometries.add(sphere).add(skull).add(lockGeometry);

  const ball = (
    surface: MeshStandardMaterial,
    position: [number, number, number],
    scale: [number, number, number],
    geometry: BufferGeometry = sphere,
  ) => {
    const mesh = new Mesh(geometry, surface);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    group.add(mesh);
    return mesh;
  };
  const lock = (
    surface: MeshStandardMaterial,
    position: [number, number, number],
    scale: [number, number, number],
    angle: number,
    pointDown = false,
  ) => {
    const mesh = ball(surface, position, scale, lockGeometry);
    mesh.rotation.z = angle + (pointDown ? Math.PI : 0);
    return mesh;
  };

  // A dark hair underlayer prevents a bald-looking crown wherever the portrait is transparent.
  ball(hairDark, [0, -.015, -.015], [HEAD_RX, HEAD_RY, HEAD_RZ], skull);
  // The ears have real depth behind their textured front surfaces.
  for (const side of [-1, 1]) {
    ball(skin, [side * .505, -.075, -.015], [.105, .15, .09]);
    ball(skinShade, [side * .525, -.075, .065], [.047, .083, .022]);
  }

  // Layered back locks give the hair genuine side/back volume without covering the portrait.
  for (const side of [-1, 1]) {
    lock(hair, [side * .49, -.015, -.29], [.12, .27, .10], side * .38, true);
    lock(hairDark, [side * .42, -.19, -.25], [.11, .23, .09], side * .30, true);
  }
  const backRows = [
    { y: .10, z: -.43, xs: [-.34, -.17, 0, .17, .34], length: .29 },
    { y: -.09, z: -.43, xs: [-.36, -.18, 0, .18, .36], length: .29 },
    { y: -.25, z: -.36, xs: [-.28, -.09, .09, .28], length: .22 },
  ];
  backRows.forEach((row, rowIndex) => {
    row.xs.forEach((x, index) => {
      const surface = (index + rowIndex) % 3 === 0 ? hairLight : (index + rowIndex) % 2 === 0 ? hair : hairDark;
      lock(surface, [x, row.y, row.z], [.135, row.length, .085], (index - 2) * -.09, true);
    });
  });

  const texture = new TextureLoader().load(referenceHeadAsset.url);
  texture.colorSpace = SRGBColorSpace;
  const referenceMaterial = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: .025,
    depthWrite: false,
    toneMapped: false,
  });
  materials.add(referenceMaterial);
  const referenceGeometry = makeReferenceSurfaceGeometry();
  geometries.add(referenceGeometry);
  const reference = new Mesh(referenceGeometry, referenceMaterial);
  reference.position.set(0, -.015, -.015);
  reference.renderOrder = 2;
  group.add(reference);

  group.traverse((object) => { if (object instanceof Mesh) object.castShadow = false; });
  group.scale.setScalar(1.12);
  group.rotation.x = -.50;
  const at = head.getWorldPosition(new Vector3());
  group.position.copy(model.worldToLocal(at)).add(new Vector3(0, .82, .015));
  model.add(group);
  model.updateMatrixWorld(true);
  head.attach(group);

  return () => {
    for (const geometry of geometries) geometry.dispose();
    for (const surface of materials) surface.dispose();
    texture.dispose();
  };
}
