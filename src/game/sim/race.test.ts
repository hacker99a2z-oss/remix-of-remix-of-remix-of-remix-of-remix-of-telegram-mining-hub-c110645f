import { describe, expect, it } from 'vitest';
import { createRace, racePose, raceKmh, raceSteer, stepRace, fullFireDanger, raceCarVisible, raceDisplayPose, raceImpact, raceSkidDuration, raceCrashDuration, CRASH_RUNOUT, CRASH_IMPACT, CRASH_RETURN, CRASH_BLINK, FIRE_START_SPEED, BENDS, RACE_BOUNDS, RACE_LENGTH, RACE_MAX_SPEED, RACE_BOOST_SPEED } from './race';

const run = (race: ReturnType<typeof createRace>, input: { gas: boolean; brake: boolean }, seconds: number) => {
  for (let frame = 0; frame < Math.ceil(seconds * 60); frame++) stepRace(race, input, Math.min(1 / 60, seconds - frame / 60));
};

describe('race car', () => {
  it('moves only while the gas is pressed and never passes its top speed', () => {
    const race = createRace();
    run(race, { gas: false, brake: false }, 2);
    expect(race.s).toBe(0);
    race.s = BENDS[0]!.to + 10; // accelerate into a clear stretch, not through a full-fire danger zone
    run(race, { gas: true, brake: false }, 1.7);
    expect(race.speed).toBeGreaterThan(RACE_MAX_SPEED);
    expect(race.speed).toBeLessThanOrEqual(RACE_BOOST_SPEED);
    expect(race.s).toBeGreaterThan(BENDS[0]!.to + 10);
  });

  it('stops with the brake, even with the gas still held', () => {
    const race = createRace();
    race.s = BENDS[0]!.to + 10;
    run(race, { gas: true, brake: false }, 1.7);
    run(race, { gas: true, brake: true }, 2);
    expect(race.speed).toBe(0);
    const stopped = race.s;
    run(race, { gas: false, brake: true }, 1);
    expect(race.s).toBe(stopped);
  });

  it('rolls to a stop once the gas is released', () => {
    const race = createRace();
    race.speed = RACE_MAX_SPEED; // isolate coasting from crash recovery
    run(race, { gas: false, brake: false }, 10);
    expect(race.speed).toBe(0);
  });

  it('steers itself round the whole track and comes back to where it started', () => {
    const start = racePose(0);
    expect(Math.abs(start.heading)).toBeLessThan(.2); // first runs up the map
    let turned = 0, last = start.heading;
    for (let s = 0; s <= RACE_LENGTH; s += 4) {
      const p = racePose(s);
      expect(p.x).toBeGreaterThan(RACE_BOUNDS.left);
      expect(p.x).toBeLessThan(RACE_BOUNDS.right);
      expect(p.y).toBeGreaterThan(RACE_BOUNDS.top);
      expect(p.y).toBeLessThan(RACE_BOUNDS.bottom);
      const d = Math.atan2(Math.sin(p.heading - last), Math.cos(p.heading - last));
      expect(Math.abs(d)).toBeLessThan(.35); // no sudden swerves
      turned += d; last = p.heading;
    }
    expect(Math.abs(Math.abs(turned) - Math.PI * 2)).toBeLessThan(.2); // one full turn, sampled every 4px
    const end = racePose(RACE_LENGTH);
    expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeLessThan(.5);
  });

  it('follows a smooth line: the steering never flicks from side to side', () => {
    let flips = 0, side = 0, biggest = 0, last = raceSteer(0);
    for (let s = 2; s <= RACE_LENGTH; s += 2) {
      const steer = raceSteer(s);
      biggest = Math.max(biggest, Math.abs(steer - last));
      last = steer;
      const now = Math.abs(steer) > .08 ? Math.sign(steer) : 0;
      if (now && side && now !== side) flips++;
      if (now) side = now;
    }
    expect(biggest).toBeLessThan(.03); // per 2px of travel
    expect(flips).toBeLessThanOrEqual(8); // only the track's real left/right changes
  });

  it('turns the front wheels into each bend, straightens them after it and rolls the wheels with the road', () => {
    const race = createRace();
    let left = 0, right = 0, straight = 0;
    for (let i = 0; i < 60 * 60 && race.s < RACE_LENGTH - 10; i++) {
      const before = race.steer;
      stepRace(race, { gas: true, brake: false }, 1 / 60);
      expect(Math.abs(race.steer - before)).toBeLessThan(.06); // gradual, never a snap
      left = Math.min(left, race.steer); right = Math.max(right, race.steer);
      if (Math.abs(race.steer) < .02) straight++;
    }
    expect(right).toBeGreaterThan(.3);
    expect(left).toBeLessThan(-.15);
    expect(straight).toBeGreaterThan(60);
    const spin = race.spin;
    race.crash = 0; // brake behaviour outside the preserved-speed collision animation
    run(race, { gas: false, brake: true }, 3);
    const steer = race.steer;
    run(race, { gas: false, brake: true }, 1);
    expect(race.speed).toBe(0);
    expect(race.steer).toBeCloseTo(steer, 0); // wheels keep their angle while standing
    expect(spin).toBeGreaterThanOrEqual(0);
  });

  it('reads 0 km/h standing and 140 km/h flat out, and drops again under the brake', () => {
    const race = createRace();
    expect(raceKmh(race.speed)).toBe(0);
    race.s = BENDS[0]!.to + 10;
    race.speed = RACE_MAX_SPEED;
    expect(raceKmh(race.speed)).toBe(140);
    run(race, { gas: false, brake: true }, .5);
    expect(raceKmh(race.speed)).toBeGreaterThan(0);
    expect(raceKmh(race.speed)).toBeLessThan(140);
    run(race, { gas: false, brake: true }, 2);
    expect(raceKmh(race.speed)).toBe(0);
  });

  it('passes a dark zone safely with gas released, even while full fire is still fading', () => {
    const bend = BENDS[0]!;
    const race = createRace();
    race.s = bend.from - 5;
    race.speed = RACE_MAX_SPEED;
    race.fire = 1;
    expect(fullFireDanger(race, { gas: false, brake: false })).toBe(false);
    stepRace(race, { gas: false, brake: false }, 1 / 60);
    expect(race.s).toBeGreaterThan(bend.from);
    expect(race.fire).toBeGreaterThan(0);
    expect(race.fire).toBeLessThan(1);
    run(race, { gas: false, brake: false }, .6);
    expect(race.s).toBeGreaterThan(bend.to);
    expect(race.crashes).toBe(0);
    expect(race.fire).toBe(0);
  });

  it('starts flames only near top speed and grows them gradually to full', () => {
    const race = createRace();
    race.speed = FIRE_START_SPEED - 30;
    stepRace(race, { gas: true, brake: false }, 1 / 60);
    expect(race.fire).toBe(0);
    race.speed = (FIRE_START_SPEED + RACE_MAX_SPEED) / 2;
    stepRace(race, { gas: true, brake: false }, 1 / 60);
    expect(race.fire).toBeGreaterThan(0);
    expect(race.fire).toBeLessThan(.2);
    race.speed = RACE_MAX_SPEED;
    run(race, { gas: true, brake: false }, .2);
    expect(race.fire).toBe(1);
  });

  it('fades flames immediately on gas release instead of waiting for speed to fall', () => {
    const race = createRace();
    Object.assign(race, { speed: RACE_MAX_SPEED, fire: 1 });
    stepRace(race, { gas: false, brake: false }, 1 / 60);
    expect(race.speed).toBeGreaterThan(RACE_MAX_SPEED * .99);
    expect(race.fire).toBeGreaterThan(0);
    expect(race.fire).toBeLessThan(1);
    run(race, { gas: false, brake: false }, .3);
    expect(race.fire).toBe(0);
  });

  it('crashes at the first crossed dark-zone boundary only with full developed fire', () => {
    for (const bend of BENDS) {
      const race = createRace();
      Object.assign(race, { s: bend.from - 20, speed: RACE_MAX_SPEED, fire: 1 });
      stepRace(race, { gas: true, brake: false }, .05);
      expect(race.s).toBeCloseTo(bend.from);
      expect(race.crashSpeed).toBe(480);
      expect(race.speed).toBe(0);
      expect(race.crash).toBe(raceCrashDuration(race));
      expect(race.crashes).toBe(1);
    }
  });

  it('does not crash with partial flames, or full flames outside dark zones', () => {
    const race = createRace();
    Object.assign(race, { s: BENDS[0]!.from - 20, speed: RACE_MAX_SPEED, fire: .4 });
    stepRace(race, { gas: true, brake: false }, .05);
    expect(race.s).toBeGreaterThan(BENDS[0]!.from);
    expect(race.crashes).toBe(0);
    Object.assign(race, { s: 0, fire: 1 });
    stepRace(race, { gas: true, brake: false }, .05);
    expect(race.speed).toBeGreaterThan(RACE_MAX_SPEED);
    expect(race.crashes).toBe(0);
  });

  it('allows braking through a dark zone and resuming after an impact pause', () => {
    const race = createRace();
    Object.assign(race, { s: BENDS[0]!.from, speed: RACE_MAX_SPEED, fire: 1 });
    stepRace(race, { gas: true, brake: true }, .05);
    expect(race.crashes).toBe(0);
    Object.assign(race, { speed: RACE_MAX_SPEED, fire: 1 });
    stepRace(race, { gas: true, brake: false }, .05);
    const stopped = race.s;
    run(race, { gas: true, brake: false }, .5);
    expect(race.s).toBe(stopped);
    run(race, { gas: true, brake: false }, race.crash + .1);
    expect(race.s).toBeGreaterThan(stopped);
    expect(race.crashes).toBe(1);
  });

  it('disappears and reappears exactly twice on the track after a crash', () => {
    const race = createRace();
    Object.assign(race, { s: BENDS[0]!.from, speed: RACE_MAX_SPEED, fire: 1 });
    stepRace(race, { gas: true, brake: false }, .01);
    const position = race.s;
    run(race, { gas: false, brake: false }, raceSkidDuration(race) + CRASH_IMPACT + CRASH_RETURN);
    const visible: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      run(race, { gas: false, brake: false }, CRASH_BLINK / 8);
      visible.push(raceCarVisible(race));
      run(race, { gas: false, brake: false }, CRASH_BLINK / 8);
      expect(race.s).toBe(position);
    }
    expect(visible).toEqual([false, true, false, true]);
    run(race, { gas: false, brake: false }, .05);
    expect(raceCarVisible(race)).toBe(true);
    expect(race.crash).toBe(0);
  });
  it('keeps ordinary acceleration slow until the fire fills out', () => {
    expect(RACE_MAX_SPEED).toBe(420);
    const race = createRace();
    run(race, { gas: true, brake: false }, 1);
    expect(race.speed).toBeCloseTo(260);
    run(race, { gas: true, brake: false }, .5);
    expect(race.speed).toBeCloseTo(390);
    expect(race.fire).toBeLessThan(.98);
  });

  it('shoots forward only with full fire, smoothly reaching twice ordinary top speed', () => {
    const partial = createRace(), full = createRace();
    Object.assign(partial, { speed: RACE_MAX_SPEED, fire: .4 });
    Object.assign(full, { speed: RACE_MAX_SPEED, fire: 1 });
    stepRace(partial, { gas: true, brake: false }, .05);
    stepRace(full, { gas: true, brake: false }, .05);
    expect(partial.speed).toBe(420);
    expect(full.speed).toBe(480);
    expect(full.s).toBeGreaterThan(partial.s);
    run(full, { gas: true, brake: false }, .3);
    expect(full.speed).toBe(RACE_BOOST_SPEED);
    expect(raceKmh(full.speed)).toBe(280);
  });

  it('keeps an active boost while flames fade and remains safe with gas released', () => {
    const race = createRace();
    Object.assign(race, { s: BENDS[0]!.from - 5, speed: RACE_BOOST_SPEED, fire: 1 });
    stepRace(race, { gas: false, brake: false }, .01);
    expect(race.s).toBeGreaterThan(BENDS[0]!.from);
    expect(race.crashes).toBe(0);
    expect(race.fire).toBeLessThan(1);
    const speed = race.speed;
    race.s = 0;
    stepRace(race, { gas: true, brake: false }, .01);
    expect(race.speed).toBeGreaterThan(speed);
    expect(race.speed).toBeGreaterThan(RACE_MAX_SPEED);
  });

  it('returns to ordinary top speed in the same step the exhaust fire disappears', () => {
    const race = createRace();
    Object.assign(race, { speed: RACE_BOOST_SPEED, fire: 1 });
    run(race, { gas: false, brake: false }, .2);
    expect(race.fire).toBeGreaterThan(0);
    expect(race.speed).toBeGreaterThan(RACE_MAX_SPEED);
    run(race, { gas: false, brake: false }, .1);
    expect(race.fire).toBe(0);
    expect(race.speed).toBeLessThanOrEqual(RACE_MAX_SPEED);
    expect(race.speed).toBeGreaterThan(RACE_MAX_SPEED * .98);
  });

  it('never retains extreme speed without fire, even with gas held', () => {
    const race = createRace();
    Object.assign(race, { speed: RACE_BOOST_SPEED, fire: 0 });
    stepRace(race, { gas: false, brake: false }, .01);
    expect(race.speed).toBe(RACE_MAX_SPEED);
    stepRace(race, { gas: true, brake: false }, .01);
    expect(race.fire).toBeGreaterThan(0);
    expect(race.speed).toBe(RACE_MAX_SPEED);
  });

  it('skids off the line into the tyre wall before returning and blinking', () => {
    for (const bend of BENDS) {
      const race = createRace();
      Object.assign(race, { s: bend.from, speed: RACE_MAX_SPEED, fire: 1 });
      stepRace(race, { gas: true, brake: false }, .01);
      const base = racePose(race.s);
      expect(raceCarVisible(race)).toBe(true);
      race.crash = raceCrashDuration(race) - raceSkidDuration(race) / 2;
      const skid = raceDisplayPose(race);
      expect(Math.hypot(skid.x - base.x, skid.y - base.y)).toBeGreaterThan(30);
      race.crash = raceCrashDuration(race) - raceSkidDuration(race);
      const hit = raceImpact(race), pose = raceDisplayPose(race);
      expect(pose.x).toBeCloseTo(hit.x);
      expect(pose.y).toBeCloseTo(hit.y);
      expect(Math.abs(pose.heading - base.heading)).toBeLessThan(.01); // straight run-out, no swerve
      expect((hit.x - base.x) * Math.sin(base.heading) - (hit.y - base.y) * Math.cos(base.heading)).toBeCloseTo(Math.hypot(hit.x - base.x, hit.y - base.y));
      race.crash = CRASH_BLINK;
      expect(raceDisplayPose(race).x).toBe(base.x);
      expect(raceDisplayPose(race).y).toBe(base.y);
      expect(raceCarVisible(race)).toBe(false);
    }
  });

  it('skids to the blast at the incoming speed but leaves the car standing for the gas', () => {
    const race = createRace();
    Object.assign(race, { s: BENDS[0]!.from - 5, speed: RACE_BOOST_SPEED, fire: 1 });
    stepRace(race, { gas: true, brake: false }, .01);
    expect(race.crashSpeed).toBe(840);
    expect(race.speed).toBe(0);
    expect(race.crashes).toBe(1);
    const base = raceDisplayPose(race), spin = race.spin;
    stepRace(race, { gas: false, brake: true }, .02);
    const moved = raceDisplayPose(race);
    expect(Math.hypot(moved.x - base.x, moved.y - base.y)).toBeCloseTo(840 * .02);
    expect(race.spin).not.toBe(spin);
    run(race, { gas: false, brake: false }, raceSkidDuration(race) - .02);
    expect(raceImpact(race).impactAge).toBeCloseTo(0);
    expect(Math.hypot(raceDisplayPose(race).x - base.x, raceDisplayPose(race).y - base.y)).toBeCloseTo(CRASH_RUNOUT);
    expect(race.speed).toBe(0);
  });

  it('stays stopped after a crash until the gas is pressed again', () => {
    const race = createRace();
    Object.assign(race, { s: BENDS[0]!.from, speed: RACE_MAX_SPEED, fire: 1 });
    stepRace(race, { gas: true, brake: false }, .01);
    const position = race.s;
    run(race, { gas: false, brake: false }, raceCrashDuration(race) + .5);
    expect(race.crash).toBe(0);
    expect(race.speed).toBe(0);
    expect(race.s).toBe(position);
    run(race, { gas: true, brake: false }, .5);
    expect(race.s).toBeGreaterThan(position);
  });

  it('gates dark-zone danger on full fire, not an additional speed threshold', () => {
    const race = createRace();
    Object.assign(race, { speed: 300, fire: 1 });
    expect(fullFireDanger(race, { gas: true, brake: false })).toBe(true);
    race.fire = .97;
    expect(fullFireDanger(race, { gas: true, brake: false })).toBe(false);
  });

});
