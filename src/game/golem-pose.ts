// The stone golem's body pose as pure maths: a planted-foot walk solved with two-bone leg reach, the
// standing idle and the sword cut, in the skeleton's own units (the model is 1 unit tall, facing +z).
// Bone angles are Euler YXZ, the order GolemWarrior writes them in. Numbers come from scripts/golem/build_golem.py.
export const GOLEM_BONES = ['Hips', 'Spine', 'Chest', 'Head', 'RArm', 'RFore', 'RHand', 'LArm', 'LFore', 'LHand', 'RLeg', 'RKnee', 'RFoot', 'LLeg', 'LKnee', 'LFoot'] as const;
export type GolemBone = typeof GOLEM_BONES[number];
export type Angles = [number, number, number];
export type GolemPose = {
  angles: Record<GolemBone, Angles>;
  /** How far the hips sit from their bind position, sideways and up. */
  hips: { x: number; y: number };
};
export type GolemPoseInput = {
  /** Walk cycle angle: one full turn is two steps. The right heel lands at 0, the left at half a turn. */
  gait: number;
  /** 0 standing to 1 walking. */
  walk: number;
  /** Seconds, for breathing and looking around. */
  time: number;
  /** Sword cut weights from golemSwing: `raise` lifts the sword over the shoulder, `chop` brings it down. */
  raise: number;
  chop: number;
};

type Vec = readonly [number, number, number];
// Bind positions: the left leg's joints, each relative to its parent (the right leg mirrors x).
const HIPS_Y = -.09, GROUND = -.5;
const LEG: Vec = [.11, -.04, 0], KNEE: Vec = [.08, -.145, .02], FOOT: Vec = [.027, -.14, -.02];
// The stone sole under the ankle: back of the heel and tip of the toes.
const HEEL: Vec = [0, -.085, -.1], TOE: Vec = [0, -.085, .17];
const THIGH = Math.hypot(KNEE[1], KNEE[2]), SHIN = Math.hypot(FOOT[1], FOOT[2]);
const THIGH_LEAN = Math.atan2(KNEE[2], -KNEE[1]), SHIN_LEAN = Math.atan2(FOOT[2], -FOOT[1]);

/** Share of the cycle a foot spends on the ground: more than half, so both feet are down between steps. */
export const GOLEM_STANCE = .62;
/** Hip joint height over the ground with the weight on one nearly straight leg, and how far it sinks between steps. */
const HIP_HIGH = .37, HIP_BOB = .014;
const HEEL_STRIKE = .22, TOE_OFF = .3, FOOT_LIFT = .035;
/** Where the planted ankle passes under the hip joint. */
const UNDER_HIP = 0;

const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const frac = (v: number) => v - Math.floor(v);

/** One foot's plan at phase p of its own cycle: ankle ahead of the hip, sole clearance and toe-down pitch. */
function footPlan(p: number, reach: number): { z: number; lift: number; pitch: number } {
  if (p < GOLEM_STANCE) {
    // On the ground: heel first, flat as the body passes over, heel peeling up before the toes leave.
    const u = p / GOLEM_STANCE;
    return { z: reach * (1 - 2 * u), lift: 0, pitch: -HEEL_STRIKE * (1 - smooth(u / .18)) + TOE_OFF * smooth((u - .62) / .38) };
  }
  // In the air: carried forward low over the ground, toes coming up for the next heel strike.
  const v = (p - GOLEM_STANCE) / (1 - GOLEM_STANCE);
  return { z: reach * (2 * smooth(v) - 1), lift: FOOT_LIFT * Math.sin(Math.PI * v), pitch: TOE_OFF - (TOE_OFF + HEEL_STRIKE) * smooth(v) };
}

/** Ankle height that puts the lowest point of a pitched sole `lift` above the ground. */
function ankleHeight(pitch: number, lift: number): number {
  const c = Math.cos(pitch), s = Math.sin(pitch);
  return lift - Math.min(HEEL[1] * c - HEEL[2] * s, TOE[1] * c - TOE[2] * s);
}

/** Hip and knee bend that put the ankle `z` ahead of and `y` above the hip joint, knee forward. */
function reachLeg(z: number, y: number): [number, number] {
  const far = Math.min(Math.max(Math.hypot(z, y), Math.abs(THIGH - SHIN) + 1e-4), (THIGH + SHIN) * .9995);
  const aim = Math.atan2(z, -y);
  const atHip = Math.acos(Math.min(1, Math.max(-1, (THIGH * THIGH + far * far - SHIN * SHIN) / (2 * THIGH * far))));
  const atKnee = Math.acos(Math.min(1, Math.max(-1, (THIGH * THIGH + SHIN * SHIN - far * far) / (2 * THIGH * SHIN))));
  const thigh = aim + atHip, shin = thigh - (Math.PI - atKnee);
  const hip = THIGH_LEAN - thigh;
  return [hip, SHIN_LEAN - hip - shin];
}

type Mat = number[];
function rotation([x, y, z]: Readonly<Angles>): Mat {
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  // Ry * Rx * Rz
  return [
    cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
    cx * sz, cx * cz, -sx,
    -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
  ];
}
const turn = (m: Mat, v: Vec): Vec => [
  (m[0] ?? 0) * v[0] + (m[1] ?? 0) * v[1] + (m[2] ?? 0) * v[2],
  (m[3] ?? 0) * v[0] + (m[4] ?? 0) * v[1] + (m[5] ?? 0) * v[2],
  (m[6] ?? 0) * v[0] + (m[7] ?? 0) * v[1] + (m[8] ?? 0) * v[2],
];
const plus = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export type GolemFoot = { ankle: Vec; heel: Vec; toe: Vec };
/** Where the pose puts a foot, in model space with the ground at height 0. */
export function golemFoot(pose: GolemPose, side: 'R' | 'L'): GolemFoot {
  const a = pose.angles, flip = side === 'R' ? -1 : 1, mirror = (v: Vec): Vec => [v[0] * flip, v[1], v[2]];
  const hips = rotation(a.Hips), leg = rotation(a[`${side}Leg`]), knee = rotation(a[`${side}Knee`]), foot = rotation(a[`${side}Foot`]);
  const at = (p: Vec): Vec => {
    const inKnee = plus(mirror(FOOT), turn(foot, p)), inLeg = plus(mirror(KNEE), turn(knee, inKnee)), inHips = plus(mirror(LEG), turn(leg, inLeg));
    const v = turn(hips, inHips);
    return [v[0] + pose.hips.x, v[1] + HIPS_Y + pose.hips.y - GROUND, v[2]];
  };
  return { ankle: at([0, 0, 0]), heel: at(HEEL), toe: at(TOE) };
}

// The ends of the cut; the sides are the golem's own. Sword up over the right shoulder, body wound back.
type PoseTable = Partial<Record<GolemBone, Readonly<Angles>>>;
const RAISED: PoseTable = {
  Hips: [0, -.3, 0], Spine: [-.1, -.15, 0], Chest: [-.15, -.3, 0], Head: [.15, .5, 0],
  RArm: [-2.5, 0, -.35], RFore: [-.9, 0, 0], RHand: [-.35, 0, 0], LArm: [-.9, 0, .15], LFore: [-.5, 0, 0],
  LLeg: [-.35, 0, 0], LKnee: [.35, 0, 0], RLeg: [.15, 0, 0], RKnee: [.2, 0, 0],
};
// Brought down across the body to the lower left, the weight thrown onto the bent front leg.
const LANDED: PoseTable = {
  Hips: [.1, .3, 0], Spine: [.22, .2, 0], Chest: [.25, .4, 0], Head: [-.3, -.55, 0],
  RArm: [-.95, 0, .65], RFore: [-.25, 0, 0], RHand: [.5, 0, 0], LArm: [.55, 0, -.25], LFore: [-.6, 0, 0],
  LLeg: [-.75, 0, 0], LKnee: [.85, 0, 0], RLeg: [.3, 0, 0], RKnee: [.35, 0, 0],
};

export function createGolemPose(): GolemPose {
  const angles = {} as Record<GolemBone, Angles>;
  for (const name of GOLEM_BONES) angles[name] = [0, 0, 0];
  return { angles, hips: { x: 0, y: 0 } };
}

type Fix = { R: { z: number; y: number }; L: { z: number; y: number } };
const NO_FIX: Fix = { R: { z: 0, y: 0 }, L: { z: 0, y: 0 } };
const fix: Fix = { R: { z: 0, y: 0 }, L: { z: 0, y: 0 } };
let trial: GolemPose | undefined;
const lowest = (f: GolemFoot) => Math.min(f.heel[1], f.toe[1]);

/**
 * Poses the golem. `stride` is the ground covered by one walk cycle in model units, so a planted foot
 * moves back under the body exactly as fast as the body moves forward. Writes into and returns `out`.
 */
export function golemPose(input: GolemPoseInput, stride: number, out: GolemPose = createGolemPose()): GolemPose {
  if (input.walk <= 0) return assemble(input, stride, out, NO_FIX);
  // The turning, tipping pelvis and the drawn-in legs carry the feet a little off their plan. The full
  // walk is posed twice on the side, each time measuring where the feet came out and aiming the legs
  // that much the other way, so the planted sole lies flat on the ground and does not creep.
  trial ??= createGolemPose();
  const walking = { ...input, walk: 1, raise: 0, chop: 0 };
  const right = frac(input.gait / (Math.PI * 2)), reach = GOLEM_STANCE * stride / 2;
  const plans = { R: footPlan(right, reach), L: footPlan(frac(right + .5), reach) };
  fix.R.z = fix.R.y = fix.L.z = fix.L.y = 0;
  for (let i = 0; i < 3; i++) {
    assemble(walking, stride, trial, fix);
    const feet = { R: golemFoot(trial, 'R'), L: golemFoot(trial, 'L') };
    const floor = Math.min(lowest(feet.R), lowest(feet.L)) - Math.min(plans.R.lift, plans.L.lift);
    for (const side of ['R', 'L'] as const) {
      fix[side].z -= feet[side].ankle[2] - (plans[side].z + UNDER_HIP);
      fix[side].y -= lowest(feet[side]) - floor - plans[side].lift;
    }
  }
  return assemble(input, stride, out, fix);
}

function assemble(input: GolemPoseInput, stride: number, out: GolemPose, aim: Fix): GolemPose {
  const a = out.angles, w = input.walk, still = 1 - w, t = input.time;
  for (const name of GOLEM_BONES) { const v = a[name]; v[0] = 0; v[1] = 0; v[2] = 0; }
  const add = (name: GolemBone, x: number, y = 0, z = 0) => { const v = a[name]; v[0] += x; v[1] += y; v[2] += z; };
  const right = frac(input.gait / (Math.PI * 2)), left = frac(right + .5);
  // +1 with the right leg leading, -1 with the left; +1 with the weight on the right leg, -1 on the left.
  const lead = Math.cos(right * Math.PI * 2), onRight = Math.sin(right * Math.PI * 2);
  const ease = 1 - input.raise, breath = Math.sin(t * 1.9);

  // Carrying: the arms were sculpted held out from the body and the feet wide apart; the arms hang
  // closer and the feet come in under the hips, more so while walking.
  add('LArm', 0, 0, -.14 * ease); add('LFore', -.06 * ease); add('RArm', 0, 0, .05 * ease); add('RFore', -.5 * ease); add('RHand', -.15 * ease);
  const narrow = .17 + .1 * w;
  add('RLeg', 0, 0, narrow); add('LLeg', 0, 0, -narrow); add('RFoot', 0, 0, -narrow); add('LFoot', 0, 0, narrow);
  // Standing: slow breathing through the chest and shoulders, the head looking about, the sword hand never quite still.
  add('Spine', .012 * breath * still); add('Chest', -.028 * breath * still);
  add('Head', .025 * breath * still, .2 * Math.sin(t * .5) * still);
  add('RArm', .03 * breath * still, 0, -.02 * breath * still); add('LArm', .03 * breath * still, 0, .02 * breath * still);
  add('RHand', .05 * Math.sin(t * 1.1) * still);

  // Walking. Legs: each ankle follows its plan and the hip and knee bend to reach it.
  const reach = GOLEM_STANCE * stride / 2;
  const hipHeight = HIP_HIGH - HIP_BOB * (1 - Math.cos(Math.PI * 4 * (right - GOLEM_STANCE / 2))) / 2;
  const pitch = { R: 0, L: 0 };
  for (const [side, phase] of [['R', right], ['L', left]] as const) {
    const plan = footPlan(phase, reach);
    const [hip, knee] = reachLeg(plan.z + UNDER_HIP + aim[side].z, ankleHeight(plan.pitch, plan.lift) - hipHeight + aim[side].y);
    add(`${side}Leg`, hip * w); add(`${side}Knee`, knee * w);
    pitch[side] = plan.pitch * w;
  }
  // Pelvis: turns with the leading leg and tips up over the leg that carries the weight, which the
  // legs undo so they stay upright; the spine and chest turn and tip back against it.
  const roll = -.035 * onRight * w;
  add('Hips', 0, .09 * lead * w, roll); add('RLeg', 0, 0, -roll); add('LLeg', 0, 0, -roll);
  add('Spine', .04 * w, -.05 * lead * w, -roll * .6); add('Chest', .035 * w, -.12 * lead * w, -roll * .5);
  add('Head', -.05 * w, .08 * lead * w);
  // Arms swing from the shoulder against the legs; the elbow gives as the arm comes forward. The sword arm, carrying weight, swings less.
  add('LArm', (.1 - .3 * lead) * w); add('LFore', -(.04 + .2 * Math.max(0, lead)) * w);
  add('RArm', .2 * lead * w); add('RFore', -(.05 - .09 * lead) * w); add('RHand', .06 * lead * w);

  // The cut, blended on top.
  if (input.raise > 0) for (const name of GOLEM_BONES) {
    const up = RAISED[name], down = LANDED[name], v = a[name];
    for (let i = 0; i < 3; i++) v[i] = (v[i] ?? 0) + input.raise * ((up?.[i] ?? 0) * (1 - input.chop) + (down?.[i] ?? 0) * input.chop);
  }
  // Feet: whatever the legs and pelvis do, the soles keep the pitch the walk asks for (flat when standing).
  a.RFoot[0] = pitch.R - a.RLeg[0] - a.RKnee[0] - a.Hips[0];
  a.LFoot[0] = pitch.L - a.LLeg[0] - a.LKnee[0] - a.Hips[0];
  // The body leans over the carrying leg, and the hips sit exactly as high as puts the lowest sole on the ground.
  out.hips.x = -.012 * onRight * w; out.hips.y = 0;
  const r = golemFoot(out, 'R'), l = golemFoot(out, 'L');
  out.hips.y = -Math.min(r.heel[1], r.toe[1], l.heel[1], l.toe[1]) + .002 * breath * still * ease;
  return out;
}
