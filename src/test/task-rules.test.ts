import { describe, expect, it } from "vitest";
import { canClaimMilestone, membershipOutcome, qualifyingReferrals, REFERRAL_MILESTONES } from "@/game/task-rules";
describe("Task reward rules", () => {
  it("awards 200 coins for verified membership", () => { expect(membershipOutcome(true, false).coins).toBe(200); });
  it("resets to Join and awards nothing without membership", () => { expect(membershipOutcome(false, false)).toEqual({ coins: 0, state: "join" }); });
  it("does not award a task twice", () => { expect(membershipOutcome(true, true).coins).toBe(0); });
  it("counts only referrals with at least 10 mined Neno", () => { expect(qualifyingReferrals([{ mined: 9.999 }, { mined: 10 }, { mined: 10.001 }])).toBe(2); });
  it("unlocks the 5 token reward at 10 qualifying friends", () => {
    expect(REFERRAL_MILESTONES[0]).toEqual({ goal: 10, reward: 5 });
    expect(canClaimMilestone(9, 10)).toBe(false); expect(canClaimMilestone(10, 10)).toBe(true);
  });
});