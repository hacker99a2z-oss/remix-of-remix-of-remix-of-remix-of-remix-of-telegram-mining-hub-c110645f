import { Bone, Box3, Float32BufferAttribute, Group, Mesh, Quaternion, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3 } from 'three';
import { BOY_WALK, boyGait, boyRestVertex } from './sim/boy-gait';
import { BOY_FINGERS, boyFingerSkin, boyHandPose } from './sim/boy-hands';

const smooth = (a: number, b: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Skin the supplied T-pose without replacing its original geometry or textures. */
export function createRedHoodieRig(source: Group, height: number) {
  const original = source.clone(true);
  original.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(original);
  const factor = height / (bounds.max.y - bounds.min.y);
  const center = bounds.getCenter(new Vector3());
  const group = new Group();
  const bones: Bone[] = [];
  const add = (name: string, parent: Bone | null, x: number, y: number, z = 0) => {
    const bone = new Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    if (parent) parent.add(bone); else group.add(bone);
    bones.push(bone);
    return bone;
  };
  const hip = add('BoyHips', null, 0, 1.62);
  const spine = add('BoySpine', hip, 0, .48);
  const chest = add('BoyChest', spine, 0, .50);
  const head = add('BoyHead', chest, 0, .48);
  const leftArm = add('BoyLeftArm', chest, .53, .03);
  const leftForearm = add('BoyLeftForearm', leftArm, .53, 0);
  const leftHand = add('BoyLeftHand', leftForearm, .52, 0);
  const rightArm = add('BoyRightArm', chest, -.53, .03);
  const rightForearm = add('BoyRightForearm', rightArm, -.53, 0);
  const rightHand = add('BoyRightHand', rightForearm, -.52, 0);
  const leftLeg = add('BoyLeftLeg', hip, .40, -.03);
  const leftKnee = add('BoyLeftKnee', leftLeg, 0, -.73);
  const leftFoot = add('BoyLeftFoot', leftKnee, 0, -.67);
  const rightLeg = add('BoyRightLeg', hip, -.40, -.03);
  const rightKnee = add('BoyRightKnee', rightLeg, 0, -.73);
  const rightFoot = add('BoyRightFoot', rightKnee, 0, -.67);
  // Append digits after the original sixteen bones so existing skin indices stay stable.
  const addFingers = (hand: Bone, side: number) => BOY_FINGERS.map((finger, i) => {
    const base = add(`Boy${side > 0 ? 'Left' : 'Right'}Finger${i}`, hand, side * (finger.x - 1.58), 0, finger.z);
    const baseIndex = bones.length - 1;
    const tip = add(`${base.name}Tip`, base, side * finger.tipX, 0, finger.tipZ);
    return { base, tip, baseIndex, tipIndex: bones.length - 1 };
  });
  const leftFingers = addFingers(leftHand, 1), rightFingers = addFingers(rightHand, -1);
  group.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  original.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const geometry = object.geometry.clone();
    // Meshopt quantizes attributes: transforms must not write metre values back
    // into normalized integers, which wrap and collapse the character.
    for (const name of ['position', 'normal', 'tangent']) {
      const attribute = geometry.getAttribute(name);
      if (!attribute) continue;
      const values: number[] = [];
      for (let i = 0; i < attribute.count; i++) {
        values.push(attribute.getX(i), attribute.getY(i), attribute.getZ(i));
        if (attribute.itemSize === 4) values.push(attribute.getW(i));
      }
      geometry.setAttribute(name, new Float32BufferAttribute(values, attribute.itemSize));
    }
    geometry.applyMatrix4(object.matrixWorld);
    // The upload's root transforms its Z-up T-pose to Y-up, facing +Z.
    geometry.translate(-center.x, -bounds.min.y, -center.z);
    geometry.scale(factor, factor, factor);
    const position = geometry.getAttribute('position');
    const indices: number[] = [], weights: number[] = [];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), ax = Math.abs(x);
      const rest = boyRestVertex(x, y, position.getZ(i));
      position.setX(i, rest.x);
      position.setZ(i, rest.z);
      const influences = new Map<number, number>();
      const push = (index: number, weight: number) => influences.set(index, (influences.get(index) ?? 0) + weight);
      const arm = smooth(.43, .70, ax) * smooth(2.30, 2.49, y) * (1 - smooth(2.91, 3.08, y));
      // Keep the waistband on the pelvis, not on independently swinging thighs.
      const leg = 1 - smooth(1.28, 1.62, y);
      const headWeight = smooth(2.96, 3.12, y);
      const elbow = smooth(.95, 1.24, ax);
      const wrist = smooth(1.50, 1.68, ax);
      push(x > 0 ? 4 : 7, arm * (1 - elbow));
      push(x > 0 ? 5 : 8, arm * elbow * (1 - wrist));
      const handWeight = arm * elbow * wrist;
      const fingerSkin = boyFingerSkin(x, position.getZ(i));
      const finger = (x > 0 ? leftFingers : rightFingers)[fingerSkin.digit];
      const fingerWeight = finger ? fingerSkin.finger : 0;
      push(x > 0 ? 6 : 9, handWeight * (1 - fingerWeight));
      if (finger) {
        push(finger.baseIndex, handWeight * fingerWeight * (1 - fingerSkin.tip));
        push(finger.tipIndex, handWeight * fingerWeight * fingerSkin.tip);
      }
      const knee = 1 - smooth(.73, .98, y);
      const ankle = 1 - smooth(.20, .36, y);
      push(x > 0 ? 10 : 13, leg * (1 - knee));
      push(x > 0 ? 11 : 14, leg * knee * (1 - ankle));
      push(x > 0 ? 12 : 15, leg * knee * ankle);
      const body = Math.max(0, 1 - arm - leg);
      const pelvis = 1 - smooth(1.64, 1.94, y);
      const upper = smooth(2.02, 2.48, y);
      push(0, body * pelvis);
      push(3, body * headWeight);
      push(2, body * (1 - headWeight) * upper);
      push(1, body * (1 - headWeight) * (1 - upper) * (1 - pelvis));
      const sorted = [...influences].filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const total = sorted.reduce((sum, [, w]) => sum + w, 0);
      for (let j = 0; j < 4; j++) { const entry = sorted[j]; indices.push(entry?.[0] ?? 0); weights.push((entry?.[1] ?? 0) / total); }
    }
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4));
    geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const material = Array.isArray(object.material) ? object.material.map(m => m.clone()) : object.material.clone();
    const mesh = new SkinnedMesh(geometry, material);
    mesh.name = object.name;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    mesh.bind(skeleton);
  });
  const axisX = new Vector3(1, 0, 0), axisZ = new Vector3(0, 0, 1);
  const swing = new Quaternion(), down = new Quaternion();
  const setArm = (bone: Bone, angle: number, side: number, outward: number) => {
    swing.setFromAxisAngle(axisX, angle);
    down.setFromAxisAngle(axisZ, side * (1.47 - outward));
    bone.quaternion.copy(swing).multiply(down);
  };
  return {
    group,
    pose(phase: number, blend: number, time: number) {
      const gait = boyGait(phase, blend, time);
      const hands = boyHandPose(blend);
      hip.position.y = 1.62 + gait.bob;
      hip.rotation.z = gait.sway;
      hip.rotation.y = gait.twist;
      chest.rotation.y = -gait.twist * 1.4;
      // Move the bound legs inward without shrinking trousers or shoes.
      leftLeg.position.x = .40 - BOY_WALK.stanceInset;
      rightLeg.position.x = -.40 + BOY_WALK.stanceInset;
      leftLeg.rotation.x = gait.leftLeg; rightLeg.rotation.x = gait.rightLeg;
      leftKnee.rotation.x = gait.leftKnee; rightKnee.rotation.x = gait.rightKnee;
      leftFoot.rotation.x = gait.leftAnkle; rightFoot.rotation.x = gait.rightAnkle;
      setArm(leftArm, gait.leftArm, -1, gait.leftArmOut); setArm(rightArm, gait.rightArm, 1, gait.rightArmOut);
      leftForearm.rotation.y = -gait.leftElbow; rightForearm.rotation.y = gait.rightElbow;
      leftHand.rotation.y = gait.leftWrist; rightHand.rotation.y = gait.rightWrist;
      for (const [fingers, side] of [[leftFingers, 1], [rightFingers, -1]] as const) {
        fingers.forEach((finger, i) => {
          const thumb = i === 4;
          finger.base.rotation.z = -side * (thumb ? hands.thumb : hands.fingers);
          finger.tip.rotation.z = -side * (thumb ? hands.thumbTip : hands.tips);
          finger.base.rotation.y = thumb ? -side * hands.thumb * .45 : 0;
        });
      }
      head.rotation.y = Math.sin(time * .8) * .025 * (1 - blend);
      group.updateMatrixWorld(true);
      return hands;
    },
    dispose() {
      group.traverse(o => { if (o instanceof SkinnedMesh) { o.geometry.dispose(); for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose(); } });
      skeleton.dispose();
    },
  };
}