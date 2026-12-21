import {
  BoxGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  SkinnedMesh,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from 'three';

// The CC0 base wears shorts and a tee. Recolour only vertices controlled by
// limb bones, leaving its hands and neck skin-toned while extending the outfit.
export function colorSkyExplorerSkin(mesh: SkinnedMesh) {
  const geometry = mesh.geometry.clone();
  const positions = geometry.getAttribute('position');
  const joints = geometry.getAttribute('skinIndex');
  const weights = geometry.getAttribute('skinWeight');
  if (!joints || !weights) return;
  const colors = new Float32Array(positions.count * 3);
  const skin = new Color('#f4c7a1');
  const pants = new Color('#b3a079');
  const jacket = new Color('#287f7b');
  for (let vertex = 0; vertex < positions.count; vertex++) {
    let boneIndex = -1;
    let greatestWeight = .35;
    for (let k = 0; k < 4; k++) {
      const weight = weights.getComponent(vertex, k);
      if (weight > greatestWeight) {
        greatestWeight = weight;
        boneIndex = joints.getComponent(vertex, k);
      }
    }
    const boneName = mesh.skeleton.bones[boneIndex]?.name ?? '';
    const color = /^(Upper|Lower)Leg/.test(boneName)
      ? pants
      : /^(Upper|Lower)Arm|^Shoulder/.test(boneName)
        ? jacket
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
}

// Clothing and gear for the user's selected Sky Explorer concept. Every piece
// is attached to the animated rig so walking never separates it from the body.
export function customizeSkyExplorerOutfit(model: Object3D) {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<MeshStandardMaterial>();
  const material = (color: string, roughness = .7, metalness = 0) => {
    const value = new MeshStandardMaterial({ color, roughness, metalness });
    materials.add(value);
    return value;
  };
  const teal = material('#287f7b', .66);
  const tealDark = material('#18534f', .74);
  const cream = material('#f0e5ce', .88);
  const white = material('#fffaf0', .78);
  const leather = material('#70452d', .72);
  const leatherDark = material('#38271f', .8);
  const toeLeather = material('#96613d', .68);
  const lace = material('#d8bd8e', .78);
  const brass = material('#d3a44d', .38, .45);
  const pack = material('#59604a', .86);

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

  const attach = (boneName: string, object: Group) => {
    const bone = model.getObjectByName(boneName);
    if (!bone) return;
    model.updateMatrixWorld(true);
    model.add(object);
    model.updateMatrixWorld(true);
    bone.attach(object);
  };

  const jacket = new Group();
  jacket.name = 'SkyExplorerJacket';

  // The open white tee sits just above the teal shirt's front surface.
  part(jacket, new CapsuleGeometry(.16, .22, 6, 18), white, [0, 1.46, .352], [1, 1, .13]);

  // A soft shearling ring and two front lapels make the shirt read as an aviator jacket.
  const collar = part(jacket, new TorusGeometry(.235, .061, 10, 36), cream, [-.035, 1.835, .065], [1, 1, .84]);
  collar.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    const lapel = part(jacket, new CapsuleGeometry(.055, .24, 5, 12), cream, [side * .18 - .015, 1.665, .337], [1, 1, .55]);
    lapel.rotation.z = side * -.37;
    const zipper = part(jacket, new CapsuleGeometry(.014, .34, 4, 8), brass, [side * .205, 1.42, .354], [1, 1, .5]);
    zipper.rotation.z = side * -.06;
    part(jacket, new BoxGeometry(.16, .085, .035), tealDark, [side * .315, 1.245, .298]);
    const pocketButton = part(jacket, new SphereGeometry(.019, 10, 8), brass, [side * .315, 1.25, .323], [1, 1, .45]);
    pocketButton.castShadow = false;
  }

  // Small brass aviator badge on the chest.
  const badge = part(jacket, new CircleGeometry(.052, 20), brass, [-.29, 1.64, .323]);
  badge.rotation.y = -.08;
  for (const side of [-1, 1]) {
    const wing = part(jacket, new BoxGeometry(.065, .018, .012), brass, [-.29 + side * .073, 1.64, .323]);
    wing.rotation.z = side * .16;
  }

  // Compact backpack and shoulder straps remain visible when the hero turns around.
  part(jacket, new CapsuleGeometry(.24, .16, 6, 16), pack, [0, 1.43, -.285], [1, 1, .38]);
  part(jacket, new BoxGeometry(.35, .16, .04), leather, [0, 1.61, -.39]);
  for (const side of [-1, 1]) {
    const curve = new CatmullRomCurve3([
      new Vector3(side * .24, 1.79, .04),
      new Vector3(side * .30, 1.70, .28),
      new Vector3(side * .31, 1.42, .31),
      new Vector3(side * .29, 1.20, .20),
    ]);
    part(jacket, new TubeGeometry(curve, 18, .025, 7, false), leather, [0, 0, 0]);
  }
  // Teal cuffs provide a deliberate jacket finish near the wrists.
  part(jacket, new BoxGeometry(.13, .055, .04), teal, [-.34, 1.10, .27]);
  attach('Torso', jacket);

  const makeBoot = () => {
    const boot = new Group();
    boot.name = 'SkyExplorerBoot';
    const upper = part(boot, new CapsuleGeometry(.2, .36, 6, 14), leather, [0, 0, 0], [1, 1, .8]);
    upper.rotation.x = Math.PI / 2;
    part(boot, new BoxGeometry(.44, .10, .78), leatherDark, [0, -.13, 0]);
    const toe = part(boot, new CapsuleGeometry(.12, .02, 4, 12), toeLeather, [0, -.055, .33], [1, 1.6, 1]);
    toe.rotation.z = Math.PI / 2;
    part(boot, new CylinderGeometry(.17, .20, .38, 18), leather, [0, .17, -.17]);
    const cuff = part(boot, new TorusGeometry(.18, .032, 8, 22), leatherDark, [0, .365, -.17]);
    cuff.rotation.x = Math.PI / 2;
    for (const z of [.06, .17, .27]) {
      part(boot, new BoxGeometry(.28, .035, .045), lace, [0, .15, z]);
    }
    boot.scale.setScalar(.78);
    return boot;
  };

  model.updateMatrixWorld(true);
  for (const name of ['FootL', 'FootR']) {
    const foot = model.getObjectByName(name);
    if (!foot) continue;
    const at = model.worldToLocal(foot.getWorldPosition(new Vector3()));
    const boot = makeBoot();
    // In Idle both foot bones share one pose; this seats each sole on the foot.
    boot.position.set(at.x, .121, at.z + .035);
    attach(name, boot);
  }

  return () => {
    for (const geometry of geometries) geometry.dispose();
    for (const surface of materials) surface.dispose();
  };
}
