import {
  Bone,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  SphereGeometry,
  TextureLoader,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Object3D,
  SkinnedMesh,
} from 'three';
import referenceFaceAsset from '@/assets/reference-boy-face.png.asset.json';

// A softly tapered jaw keeps the head child-like rather than perfectly spherical.
function makeHeadGeometry() {
  const geometry = new SphereGeometry(1, 40, 28);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const jaw = Math.max(0, -y);
    positions.setX(i, positions.getX(i) * (1 - jaw * jaw * .17));
    positions.setZ(i, positions.getZ(i) * (1 - jaw * .07));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A teardrop-shaped, pointed lock reads as sculpted hair instead of a row of balls.
function makeHairLockGeometry() {
  const geometry = new SphereGeometry(1, 24, 18);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const towardTip = (y + 1) / 2;
    const taper = 1 - towardTip * .72;
    positions.setX(i, positions.getX(i) * taper);
    positions.setZ(i, positions.getZ(i) * taper);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function referenceSkin(hair: 'quiff' | 'longFront' | undefined) {
  return hair === 'longFront' ? '#f8bd8e' : '#f6c49c';
}

// The sourced human rig keeps its animated body; only the old head is replaced.
export function customizeBoyFace(model: Object3D, options: { goggles?: boolean; hair?: 'quiff' | 'longFront' } = {}) {
  const head = model.getObjectByName('Head');
  if (!(head instanceof Bone)) return;
  model.updateMatrixWorld(true);

  const skin = new MeshStandardMaterial({ color: referenceSkin(options.hair), roughness: .68 });
  const skinShade = new MeshStandardMaterial({ color: '#e9a17f', roughness: .78 });
  const referenceHair = options.hair === 'longFront';
  const hairDark = new MeshStandardMaterial({ color: referenceHair ? '#3b1e12' : '#2b1a14', roughness: .58 });
  const hair = new MeshStandardMaterial({ color: referenceHair ? '#6b341b' : '#4a2b1f', roughness: .5 });
  const hairLight = new MeshStandardMaterial({ color: referenceHair ? '#a85d2d' : '#6b422e', roughness: .48 });
  const eyeRim = new MeshStandardMaterial({ color: '#321b16', roughness: .42 });
  const white = new MeshStandardMaterial({ color: '#fffdf8', roughness: .28 });
  const irisDark = new MeshStandardMaterial({ color: '#452211', roughness: .3 });
  const iris = new MeshStandardMaterial({ color: '#a15a24', roughness: .3 });
  const irisGold = new MeshStandardMaterial({ color: '#d98a38', roughness: .34 });
  const pupil = new MeshStandardMaterial({ color: '#160d0a', roughness: .22 });
  const sparkle = new MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: .22, roughness: .15 });
  const lip = new MeshStandardMaterial({ color: '#9b493e', roughness: .72 });
  const cheek = new MeshStandardMaterial({ color: '#ed9589', roughness: .9, transparent: true, opacity: .34, depthWrite: false });
  const goggleFrame = new MeshStandardMaterial({ color: '#b8893f', metalness: .65, roughness: .28 });
  const goggleStrap = new MeshStandardMaterial({ color: '#3b2a21', roughness: .82 });
  const goggleLens = new MeshStandardMaterial({ color: '#6e9ca5', metalness: .25, roughness: .2, transparent: true, opacity: .82 });

  model.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const material = object.material;
    if (Array.isArray(material)) return;
    if (material.name === 'Face' || material.name === 'Hair') object.visible = false;
    if (!(object instanceof SkinnedMesh) || material.name !== 'Skin') return;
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
  });

  const face = new Group();
  face.name = 'CustomCuteBoyFace';
  const headGeometry = makeHeadGeometry();
  const hairLockGeometry = makeHairLockGeometry();
  const ball = (
    material: MeshStandardMaterial,
    position: [number, number, number],
    scale: [number, number, number],
    geometry: BufferGeometry = new SphereGeometry(1, 28, 20),
  ) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    face.add(mesh);
    return mesh;
  };
  const lock = (
    material: MeshStandardMaterial,
    position: [number, number, number],
    scale: [number, number, number],
    angle: number,
    pointDown = false,
  ) => {
    const mesh = ball(material, position, scale, hairLockGeometry);
    mesh.rotation.z = angle + (pointDown ? Math.PI : 0);
    return mesh;
  };

  ball(skin, [0, 0, 0], [.5, .53, .415], headGeometry);

  if (options.hair === 'longFront') {
    // Short and close at the back and sides, so the length all sits at the front.
    ball(hairDark, [0, .2, -.09], [.505, .36, .37]);
    ball(hairDark, [0, .1, -.2], [.44, .3, .24]);
    for (const side of [-1, 1]) {
      lock(hairDark, [side * .44, .17, -.03], [.1, .17, .12], side * .2, true);
      ball(skin, [side * .475, -.025, .005], [.095, .145, .085]);
      ball(skinShade, [side * .49, -.025, .073], [.044, .078, .018]);
    }
    // A full top that leans forward, swept toward his left.
    ball(hair, [0, .46, .1], [.45, .2, .34]);
    ball(hairLight, [.08, .52, .2], [.3, .12, .22]);
    lock(hair, [-.2, .52, .05], [.18, .24, .18], -.7);
    lock(hairDark, [.02, .56, .08], [.18, .25, .18], -.9);
    lock(hairLight, [.2, .52, .1], [.16, .22, .16], -1.1);
    // Uneven chestnut spikes break up the crown, like the supplied cheerful-boy reference.
    const tousled: Array<[MeshStandardMaterial, [number, number, number], [number, number, number], number]> = [
      [hairDark, [-.38, .45, -.08], [.14, .19, .14], .95],
      [hair, [-.28, .57, -.02], [.15, .21, .15], .72],
      [hairLight, [-.1, .62, .015], [.14, .21, .14], .38],
      [hair, [.08, .63, .015], [.15, .22, .15], -.18],
      [hairDark, [.27, .57, -.035], [.14, .21, .14], -.72],
      [hair, [.39, .45, -.07], [.125, .18, .13], -.98],
    ];
    for (const [material, position, scale, angle] of tousled) lock(material, position, scale, angle);
    // The long fringe: every lock falls the same way across the forehead, longest beside the eye.
    const sweep: Array<[MeshStandardMaterial, [number, number, number], [number, number, number], number]> = [
      [hairDark, [-.38, .37, .2], [.13, .19, .13], .5],
      [hair, [-.3, .44, .3], [.15, .23, .14], .9],
      [hairLight, [-.14, .46, .36], [.16, .25, .14], .8],
      [hair, [.03, .46, .4], [.16, .26, .14], .65],
      [hairDark, [.2, .43, .4], [.15, .25, .13], .45],
      [hair, [.34, .38, .33], [.13, .24, .12], .2],
    ];
    for (const [material, position, scale, angle] of sweep) lock(material, position, scale, angle, true);
  } else {
    // Deep back volume, then separate side locks; the fringe no longer forms a helmet rim.
    ball(hairDark, [0, .24, -.105], [.51, .37, .39]);
    ball(hairDark, [0, .06, -.22], [.455, .40, .27]);
    for (const side of [-1, 1]) {
      lock(hairDark, [side * .42, .13, -.07], [.13, .27, .13], side * .24, true);
      lock(hair, [side * .445, -.035, -.075], [.105, .22, .11], side * .38, true);
      ball(skin, [side * .475, -.025, .005], [.095, .145, .085]);
      ball(skinShade, [side * .49, -.025, .073], [.044, .078, .018]);
    }

    // Layered, swept fringe with uneven pointed ends, matching the reference's chestnut hair.
    const fringe: Array<{
      material: MeshStandardMaterial;
      position: [number, number, number];
      scale: [number, number, number];
      angle: number;
    }> = [
      { material: hairDark, position: [-.36, .31, .23], scale: [.16, .25, .13], angle: .55 },
      { material: hair, position: [-.22, .385, .32], scale: [.16, .265, .13], angle: .35 },
      { material: hairLight, position: [-.06, .40, .36], scale: [.16, .275, .125], angle: .05 },
      { material: hair, position: [.11, .38, .35], scale: [.15, .255, .12], angle: -.32 },
      { material: hairDark, position: [.26, .33, .29], scale: [.145, .24, .115], angle: -.5 },
      { material: hair, position: [.38, .26, .2], scale: [.125, .215, .11], angle: -.62 },
    ];
    for (const item of fringe) lock(item.material, item.position, item.scale, item.angle, true);

    // A high, side-swept quiff gives the silhouette its stylish spiky shape.
    const crown: Array<{
      material: MeshStandardMaterial;
      position: [number, number, number];
      scale: [number, number, number];
      angle: number;
    }> = [
      { material: hairDark, position: [-.34, .45, -.08], scale: [.18, .245, .17], angle: .92 },
      { material: hair, position: [-.18, .515, -.035], scale: [.19, .275, .18], angle: .68 },
      { material: hairLight, position: [.005, .545, .015], scale: [.185, .285, .175], angle: .38 },
      { material: hair, position: [.19, .515, -.025], scale: [.175, .26, .17], angle: -.35 },
      { material: hairDark, position: [.345, .43, -.08], scale: [.15, .23, .15], angle: -.82 },
      { material: hairLight, position: [.035, .435, .205], scale: [.145, .235, .115], angle: -.88 },
    ];
    for (const item of crown) lock(item.material, item.position, item.scale, item.angle);
  }

  let referenceFaceTexture = null as ReturnType<TextureLoader['load']> | null;
  let referenceFaceMaterial: MeshBasicMaterial | null = null;
  if (referenceHair) {
    // The owner's actual eyes, brows, nose and smile are a decal on the 3D head.
    // It turns with the Head bone while the sculpted hair remains fully three-dimensional.
    referenceFaceTexture = new TextureLoader().load(referenceFaceAsset.url);
    referenceFaceTexture.colorSpace = SRGBColorSpace;
    referenceFaceMaterial = new MeshBasicMaterial({ map: referenceFaceTexture, transparent: true, alphaTest: .025, depthWrite: false, toneMapped: false });
    const decal = new Mesh(new PlaneGeometry(.92, .80), referenceFaceMaterial);
    decal.position.set(0, -.015, .423);
    decal.renderOrder = 1;
    face.add(decal);
  } else for (const side of [-1, 1]) {
    const x = side * .185;
    const eyeWidth = referenceHair ? 1.04 : 1;
    const eyeHeight = referenceHair ? 1.08 : 1;
    ball(eyeRim, [x, .055, .356], [.143 * eyeWidth, .176 * eyeHeight, .048]);
    ball(white, [x, .057, .388], [.128 * eyeWidth, .159 * eyeHeight, .045]);
    ball(irisDark, [x, .047, .426], [.106 * eyeWidth * (referenceHair ? .98 : 1), .136 * eyeHeight, .022]);
    ball(iris, [x, .044, .443], [.089 * eyeWidth * (referenceHair ? .98 : 1), .116 * eyeHeight, .017]);
    ball(irisGold, [x, .005, .456], [.055 * eyeWidth, .047 * eyeHeight, .009]);
    ball(pupil, [x, .054, .46], [.054 * eyeWidth, .084 * eyeHeight, .012]);
    ball(sparkle, [x - .025, .098, .474], [.024, .032, .009]);
    ball(sparkle, [x + .024, .014, .473], [.01, .013, .006]);
    const brow = ball(hairDark, [x, .245, .32], [.137, .034, .03]);
    brow.rotation.z = side * -.14;
    ball(cheek, [side * .305, -.145, .326], [.08, .035, .012]);
  }

  if (!referenceHair) {
    ball(skin, [0, -.07, .414], [.065, .075, .065]);
    ball(skinShade, [0, -.112, .43], [.039, .018, .025]);
    const smile = new CatmullRomCurve3([
      new Vector3(-.13, -.215, .365),
      new Vector3(0, -.265, .39),
      new Vector3(.13, -.215, .365),
    ]);
    face.add(new Mesh(new TubeGeometry(smile, 20, .012, 8, false), lip));
    for (const side of [-1, 1]) ball(lip, [side * .13, -.213, .365], [.015, .014, .012]);
  }

  // Brass aviator goggles rest above the eyes, with a leather strap around the hair.
  if (options.goggles !== false) {
    const strap = new Mesh(new TorusGeometry(.455, .024, 8, 40), goggleStrap);
    strap.position.set(0, .33, -.015);
    strap.rotation.x = Math.PI / 2;
    strap.scale.y = .86;
    face.add(strap);
    for (const side of [-1, 1]) {
      const x = side * .17;
      const lens = new Mesh(new CircleGeometry(.112, 28), goggleLens);
      lens.position.set(x, .35, .497);
      face.add(lens);
      const rim = new Mesh(new TorusGeometry(.135, .025, 10, 32), goggleFrame);
      rim.position.set(x, .35, .5);
      rim.castShadow = true;
      face.add(rim);
    }
    const bridge = new CatmullRomCurve3([
      new Vector3(-.045, .35, .5),
      new Vector3(0, .375, .515),
      new Vector3(.045, .35, .5),
    ]);
    face.add(new Mesh(new TubeGeometry(bridge, 12, .018, 8, false), goggleFrame));

  }

  // Facial layers must not cast muddy shadows onto one another in the tiny map view.
  face.traverse(object => { if (object instanceof Mesh) object.castShadow = false; });
  face.scale.setScalar(options.hair === 'longFront' ? 1.12 : 1.06);
  // Position in the unscaled model's world space, then preserve that placement
  // when parenting to the Head bone (whose rest rotation isn't identity).
  const at = head.getWorldPosition(new Vector3());
  face.position.copy(model.worldToLocal(at)).add(new Vector3(0, .48, .015));
  model.add(face);
  model.updateMatrixWorld(true);
  head.attach(face);

  return () => {
    const geometries = new Set<BufferGeometry>();
    face.traverse((object) => {
      if (object instanceof Mesh) geometries.add(object.geometry);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of [skin, skinShade, hairDark, hair, hairLight, eyeRim, white, irisDark, iris, irisGold, pupil, sparkle, lip, cheek, goggleFrame, goggleStrap, goggleLens]) material.dispose();
    referenceFaceMaterial?.dispose();
    referenceFaceTexture?.dispose();
  };
}
