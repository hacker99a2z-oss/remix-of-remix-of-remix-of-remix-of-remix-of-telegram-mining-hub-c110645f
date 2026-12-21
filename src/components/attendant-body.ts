import { Bone, Quaternion, Vector3, type Object3D } from 'three';

// Whole-body pose for a character working a handle: bent elbows, knees that
// fold while the feet stay planted, and a back that leans into the effort.
// Layered on top of the playing clip each frame and undone by restore().

type Limb = { upper: Bone; lower: Bone; end: Bone; side: number; tipLocal: Vector3; anchor: Vector3 };
export type BodyPose = {
  /** Facing of the character's root, in radians. */
  yaw: number;
  /** 0 = clip pose untouched, 1 = hands fully on their targets. */
  weight: number;
  /** 0 = handle at shoulder height, 1 = handle down at the hips. */
  low: number;
  /** World-space palm targets: left hand, then right hand. */
  targets: readonly [Vector3, Vector3];
};
export type BodyRig = { restore: () => void; pose: (pose: BodyPose) => void; hands: readonly [Bone, Bone] };

const CROUCH = .34;      // how far the hips sink for a low handle, in scene units
const HIPS_BACK = .16;   // hips shift back as the knees fold
const BACK_LEAN = .34;   // forward bend of the back for a low handle, radians
const READY_LEAN = .07;  // slight lean into the handle at any height
const LOOK_UP = .22;     // head tips back to watch a high handle

function bone(model: Object3D, name: string) {
  let found: Bone | null = null;
  model.traverse(o => { if (!found && o instanceof Bone && o.name === name) found = o; });
  return found as Bone | null;
}

export function createBodyRig(model: Object3D): BodyRig | null {
  const limb = (upper: string, lower: string, end: string, side: number): Limb | null => {
    const a = bone(model, upper), b = bone(model, lower), c = bone(model, end);
    return a && b && c ? { upper: a, lower: b, end: c, side, tipLocal: new Vector3(), anchor: new Vector3() } : null;
  };
  const armL = limb('UpperArmL', 'LowerArmL', 'FistL', 1), armR = limb('UpperArmR', 'LowerArmR', 'FistR', -1);
  const legL = limb('UpperLegL', 'LowerLegL', 'FootL', 1), legR = limb('UpperLegR', 'LowerLegR', 'FootR', -1);
  // The pelvis carries the spine and both thighs; the loader renames it, so find it as the parent of Hips.
  const hips = bone(model, 'Hips');
  const pelvis = hips?.parent instanceof Bone ? hips.parent : null, abdomen = bone(model, 'Abdomen'), torso = bone(model, 'Torso'), head = bone(model, 'Head');
  if (!armL || !armR || !legL || !legR || !pelvis || !abdomen || !torso || !head) {
    if (import.meta.env.DEV) {
      const names: string[] = [];
      model.traverse(o => { if (o instanceof Bone) names.push(o.name); });
      console.warn('attendant body rig: missing bones; found', names.join(' '));
    }
    return null;
  }
  const arms = [armL, armR], legs = [legL, legR];
  const touched = [pelvis, abdomen, torso, head, ...[...arms, ...legs].flatMap(l => [l.upper, l.lower])];
  const saved = touched.map(b => ({ bone: b, position: b.position.clone(), quaternion: b.quaternion.clone() }));
  let dirty = false;

  const left = new Vector3(), forward = new Vector3(), pole = new Vector3(), v = new Vector3();
  const from = new Vector3(), to = new Vector3(), start = new Vector3(), knee = new Vector3(), tip = new Vector3(), goal = new Vector3();
  const aim = new Vector3();
  const delta = new Quaternion(), world = new Quaternion(), parent = new Quaternion();

  /** Rotates a bone by a world-space rotation, keeping its parent chain as is. */
  const turn = (b: Bone, rotation: Quaternion) => {
    b.getWorldQuaternion(world);
    b.parent?.getWorldQuaternion(parent);
    b.quaternion.copy(parent.invert()).multiply(world.premultiply(rotation));
  };
  const lean = (b: Bone, angle: number) => turn(b, delta.setFromAxisAngle(left, angle));
  const tipOf = (l: Limb) => { l.lower.updateWorldMatrix(true, false); return l.lower.localToWorld(tip.copy(l.tipLocal)); };

  /** Exact two-bone reach: the joint folds toward the pole, the tip lands on the goal. */
  const reach = (l: Limb, target: Vector3, hint: Vector3) => {
    l.upper.getWorldPosition(start);
    l.lower.getWorldPosition(knee);
    const upperLength = knee.distanceTo(start), lowerLength = tipOf(l).distanceTo(knee);
    to.subVectors(target, start);
    const distance = Math.min(upperLength + lowerLength - .002, Math.max(Math.abs(upperLength - lowerLength) + .002, to.length()));
    to.normalize();
    const along = (upperLength * upperLength - lowerLength * lowerLength + distance * distance) / (2 * distance);
    const out = Math.sqrt(Math.max(0, upperLength * upperLength - along * along));
    pole.copy(hint).addScaledVector(to, -hint.dot(to));
    if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0).addScaledVector(to, to.y);
    pole.normalize();
    goal.copy(start).addScaledVector(to, along).addScaledVector(pole, out);
    turn(l.upper, delta.setFromUnitVectors(from.subVectors(knee, start).normalize(), v.subVectors(goal, start).normalize()));
    l.lower.getWorldPosition(knee);
    from.subVectors(tipOf(l), knee).normalize();
    turn(l.lower, delta.setFromUnitVectors(from, v.subVectors(target, knee).normalize()));
  };

  return {
    hands: [armL.end, armR.end],
    restore() {
      if (!dirty) return;
      for (const s of saved) { s.bone.position.copy(s.position); s.bone.quaternion.copy(s.quaternion); }
      dirty = false;
    },
    pose({ yaw, weight, low, targets }) {
      for (const s of saved) { s.position.copy(s.bone.position); s.quaternion.copy(s.bone.quaternion); }
      dirty = true;
      left.set(Math.cos(yaw), 0, -Math.sin(yaw));
      forward.set(Math.sin(yaw), 0, Math.cos(yaw));
      // Where the clip has the feet and hands before the body moves.
      for (const leg of legs) {
        leg.end.getWorldPosition(leg.anchor);
        leg.lower.updateWorldMatrix(true, false);
        leg.lower.worldToLocal(leg.tipLocal.copy(leg.anchor));
      }
      for (const arm of arms) { arm.end.getWorldPosition(arm.anchor); arm.tipLocal.copy(arm.end.position); }

      // Hips sink and shift back, knees fold forward over planted feet.
      pelvis.getWorldPosition(v);
      v.y -= weight * low * CROUCH;
      v.addScaledVector(forward, -weight * low * HIPS_BACK);
      pelvis.parent?.updateWorldMatrix(true, false);
      pelvis.position.copy(pelvis.parent ? pelvis.parent.worldToLocal(v) : v);
      for (const leg of legs) reach(leg, leg.anchor, v.copy(forward).addScaledVector(left, leg.side * .3));

      // The back bends toward a low handle and straightens as it rises.
      const bend = weight * (READY_LEAN + BACK_LEAN * low);
      lean(abdomen, bend * .55);
      lean(torso, bend * .45);
      lean(head, -weight * (LOOK_UP * (1 - low) + bend * .35));

      // Elbows hang down and out while both palms hold the handle.
      arms.forEach((arm, i) => {
        const target = targets[i];
        if (!target) return;
        reach(arm, aim.lerpVectors(arm.anchor, target, weight), v.set(0, -1, 0).addScaledVector(left, arm.side * .6).addScaledVector(forward, -.35));
      });
    },
  };
}
