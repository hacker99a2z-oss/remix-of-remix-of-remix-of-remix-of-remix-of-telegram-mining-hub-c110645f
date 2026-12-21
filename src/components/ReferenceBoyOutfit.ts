import {
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SkinnedMesh,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three-stdlib';

export const REFERENCE_RED = '#df1828';
export const REFERENCE_BLUE = '#0867d8';

/** Recolour the rig's actual limbs, so its skeletal Walk clip bends the clothes too. */
export function colorReferenceBoySkin(mesh: SkinnedMesh) {
  const geometry = mesh.geometry.clone();
  const joints = geometry.getAttribute('skinIndex');
  const weights = geometry.getAttribute('skinWeight');
  if (!joints || !weights) return;
  const colors = new Float32Array(geometry.getAttribute('position').count * 3);
  const skin = new Color('#f2b58b');
  const pants = new Color(REFERENCE_BLUE);
  const shirt = new Color(REFERENCE_RED);
  for (let vertex = 0; vertex < geometry.getAttribute('position').count; vertex++) {
    let bone = -1;
    let best = .35;
    for (let k = 0; k < 4; k++) {
      const weight = weights.getComponent(vertex, k);
      if (weight > best) { best = weight; bone = joints.getComponent(vertex, k); }
    }
    const name = mesh.skeleton.bones[bone]?.name ?? '';
    const color = /^(Upper|Lower)Leg/.test(name)
      ? pants
      : /^(UpperArm|LowerArm)|^Shoulder/.test(name)
        ? shirt
        : skin;
    color.toArray(colors, vertex * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const surface = (mesh.material as MeshStandardMaterial).clone();
  surface.color.set('#ffffff');
  surface.vertexColors = true;
  surface.needsUpdate = true;
  mesh.geometry = geometry;
  mesh.material = surface;
  return () => { geometry.dispose(); surface.dispose(); };
}

function starGeometry() {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 === 0 ? 1 : .44;
    if (i === 0) shape.moveTo(0, radius);
    else shape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  shape.closePath();
  return new ShapeGeometry(shape);
}

/** Soft, rounded reference clothes attached to the bones used by Idle and Walk. */
export function customizeReferenceBoyOutfit(model: Object3D) {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<MeshStandardMaterial>();
  const material = (color: string, roughness = .66) => {
    const value = new MeshStandardMaterial({ color, roughness });
    materials.add(value);
    return value;
  };
  const red = material(REFERENCE_RED);
  const redLight = material('#f12a38', .58);
  const redDark = material('#a70d20', .74);
  const white = material('#fffdf7', .4);
  const blueDark = material('#064caa', .72);
  const blueLight = material('#1b9bf0', .58);
  const brass = material('#f3bd52', .4);

  const part = (
    parent: Group,
    geometry: BufferGeometry,
    surface: MeshStandardMaterial,
    position: [number, number, number],
    scale: [number, number, number] = [1, 1, 1],
  ) => {
    geometries.add(geometry);
    const mesh = new Mesh(geometry, surface);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const rounded = (width: number, height: number, depth: number, radius: number) =>
    new RoundedBoxGeometry(width, height, depth, 3, radius);
  const attach = (boneName: string, object: Group) => {
    const bone = model.getObjectByName(boneName);
    if (!bone) return;
    model.add(object);
    model.updateMatrixWorld(true);
    bone.attach(object);
  };

  const jacket = new Group();
  jacket.name = 'ReferenceRedHoodie';
  // A three-dimensional hood wraps the back and sides of the neck.
  part(jacket, new SphereGeometry(1, 28, 20), redDark, [0, 1.80, -.13], [.31, .26, .18]);
  const hoodRim = part(jacket, new TorusGeometry(.245, .052, 12, 36), redLight, [0, 1.80, .035], [1.06, 1.06, .88]);
  hoodRim.rotation.x = -.12;
  // Open hoodie over a white tee, as in the owner's picture: the tee runs the full front.
  part(jacket, rounded(.17, .62, .03, .02), white, [0, 1.38, .392]);
  for (const side of [-1, 1]) {
    const panel = part(jacket, rounded(.18, .53, .045, .035), red, [side * .18, 1.39, .365]);
    panel.rotation.z = side * -.055;
    part(jacket, rounded(.022, .48, .018, .009), redDark, [side * .095, 1.40, .397]);
    part(jacket, new CapsuleGeometry(.016, .235, 6, 12), white, [side * .115, 1.565, .422]);
    part(jacket, new SphereGeometry(.025, 14, 10), white, [side * .115, 1.415, .422]);
    part(jacket, new CylinderGeometry(.013, .013, .055, 10), white, [side * .115, 1.385, .422]);
    const pocket = part(jacket, rounded(.17, .15, .032, .025), redDark, [side * .215, 1.17, .35]);
    pocket.rotation.z = side * -.14;
  }
  part(jacket, starGeometry(), red, [0, 1.50, .41], [.07, .07, .07]);
  part(jacket, rounded(.50, .06, .05, .022), redDark, [0, 1.075, .285]);
  attach('Torso', jacket);

  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? -1 : 1;
    const elbow = model.getObjectByName(`LowerArm${side}`);
    const fist = model.getObjectByName(`Fist${side}`);
    if (elbow && fist) {
      const from = model.worldToLocal(elbow.getWorldPosition(new Vector3()));
      const along = model.worldToLocal(fist.getWorldPosition(new Vector3())).sub(from).normalize();
      const cuff = new Group();
      part(cuff, new TorusGeometry(.12, .04, 12, 28), redDark, [0, 0, 0]);
      cuff.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), along);
      cuff.position.copy(from).addScaledVector(along, .04);
      attach(`LowerArm${side}`, cuff);
    }

    const leg = model.getObjectByName(`UpperLeg${side}`);
    if (leg) {
      const at = model.worldToLocal(leg.getWorldPosition(new Vector3()));
      const pocket = new Group();
      part(pocket, rounded(.19, .27, .075, .035), blueDark, [at.x + sign * .13, at.y - .13, at.z + .15]);
      part(pocket, rounded(.21, .075, .09, .025), blueLight, [at.x + sign * .13, at.y + .005, at.z + .17]);
      part(pocket, new SphereGeometry(.023, 12, 10), brass, [at.x + sign * .13, at.y - .005, at.z + .225]);
      attach(`UpperLeg${side}`, pocket);
    }
  }

  model.updateMatrixWorld(true);
  for (const name of ['FootL', 'FootR']) {
    const foot = model.getObjectByName(name);
    if (!foot) continue;
    const at = model.worldToLocal(foot.getWorldPosition(new Vector3()));
    const cuff = new Group();
    part(cuff, new TorusGeometry(.145, .052, 12, 30), blueLight, [at.x, .34, at.z]).rotation.x = Math.PI / 2;
    attach(name.replace('Foot', 'LowerLeg'), cuff);

    const shoe = new Group();
    shoe.name = 'ReferenceHighTop';
    const upper = part(shoe, new CapsuleGeometry(.19, .34, 8, 18), redLight, [0, .015, .015], [1, 1, .86]);
    upper.rotation.x = Math.PI / 2;
    part(shoe, rounded(.44, .105, .76, .045), white, [0, -.13, .015]);
    part(shoe, new SphereGeometry(1, 24, 16), white, [0, -.035, .32], [.195, .125, .245]);
    part(shoe, new CylinderGeometry(.145, .17, .29, 20), red, [0, .12, -.15]);
    part(shoe, new TorusGeometry(.15, .027, 10, 26), redDark, [0, .265, -.15]).rotation.x = Math.PI / 2;
    for (const z of [.015, .125, .225]) {
      const lace = part(shoe, rounded(.27, .038, .055, .016), white, [0, .16, z]);
      lace.rotation.x = -.16;
    }
    shoe.scale.setScalar(.88);
    shoe.position.set(at.x, .121, at.z + .035);
    attach(name, shoe);
  }

  return () => {
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(surface => surface.dispose());
  };
}
