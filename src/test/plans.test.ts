import { describe, expect, it } from "vitest";
import { buyBoost, buyMining, createPlans, formatClock, MINING_PLANS, popEveryMs, setBoostRunning, tickPlans, wantsMining, wantsWater } from "@/game/plans";

describe("mining plans", () => {
  it("sells 5 tokens / 30 min / 500, 10 / 45 min / 1000 and 20 / 1 hour / 2000 coins", () => {
    expect(MINING_PLANS).toEqual([
      { tokens: 5, minutes: 30, coins: 500 },
      { tokens: 10, minutes: 45, coins: 1000 },
      { tokens: 20, minutes: 60, coins: 2000 },
    ]);
  });

  it("splits each plan's time into equal parts of +0.01", () => {
    expect(MINING_PLANS.map(popEveryMs)).toEqual([3600, 2700, 1800]);
  });

  it("takes the price from the crate and refuses a plan the crate cannot pay for", () => {
    const s = createPlans();
    expect(buyMining(s, 0)).toBe(true);
    expect(s.coins).toBe(9500);
    const poor = { ...createPlans(), coins: 499 };
    expect(buyMining(poor, 0)).toBe(false);
    expect(poor.coins).toBe(499);
    expect(poor.mining).toBeNull();
  });

  it.each([0, 1, 2])("plan %i gives exactly its tokens over its time, then asks for the machine to go off", (i) => {
    const s = createPlans();
    buyMining(s, i);
    const p = MINING_PLANS[i]!;
    expect(wantsMining(s)).toBe(true);
    // Nothing is mined, and no time is used, before the worker has switched the machine on.
    expect(tickPlans(s, 60_000, false, false)).toBe(0);
    expect(s.mining?.remainingMs).toBe(p.minutes * 60_000);
    let pops = 0;
    for (let t = 0; t < p.minutes * 60_000 + 5000; t += 250) pops += tickPlans(s, 250, true, false);
    expect(pops).toBe(p.tokens * 100);
    expect(wantsMining(s)).toBe(false);
    tickPlans(s, 250, false, false);
    expect(s.mining).toBeNull();
  });

  it("one +0.01 comes out per part, and a long gap is paid in full", () => {
    const s = createPlans();
    buyMining(s, 0);
    expect(tickPlans(s, 3599, true, false)).toBe(0);
    expect(tickPlans(s, 1, true, false)).toBe(1);
    expect(tickPlans(s, 36_000, true, false)).toBe(10);
  });
});

describe("water boost", () => {
  it("costs 500 coins for 30 minutes and waits for Start", () => {
    const s = createPlans();
    expect(buyBoost(s)).toBe(true);
    expect(s.coins).toBe(9500);
    expect(formatClock(s.boost!.remainingMs)).toBe("30:00");
    expect(wantsWater(s)).toBe(false);
    tickPlans(s, 60_000, false, false);
    expect(formatClock(s.boost!.remainingMs)).toBe("30:00");
  });

  it("stops at 15 minutes and carries on from 15 minutes when started again", () => {
    const s = createPlans();
    buyBoost(s);
    setBoostRunning(s, true);
    expect(wantsWater(s)).toBe(true);
    tickPlans(s, 15 * 60_000, true, true);
    setBoostRunning(s, false);
    expect(wantsWater(s)).toBe(false);
    tickPlans(s, 10 * 60_000, true, true);
    tickPlans(s, 10 * 60_000, true, false);
    expect(formatClock(s.boost!.remainingMs)).toBe("15:00");
    setBoostRunning(s, true);
    tickPlans(s, 60_000, true, true);
    expect(formatClock(s.boost!.remainingMs)).toBe("14:00");
  });

  it("switches itself off when the time runs out", () => {
    const s = createPlans();
    buyBoost(s);
    setBoostRunning(s, true);
    tickPlans(s, 31 * 60_000, false, true);
    expect(wantsWater(s)).toBe(false);
    tickPlans(s, 250, false, false);
    expect(s.boost).toBeNull();
  });
});
