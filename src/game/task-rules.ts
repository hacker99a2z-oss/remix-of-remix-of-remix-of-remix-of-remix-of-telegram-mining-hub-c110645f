export const CHANNEL_REWARD_COINS = 200;
export const REFERRAL_MINED_GOAL = 10;
export const REFERRAL_MILESTONES = [
  { goal: 10, reward: 5 },
  { goal: 100, reward: 80 },
  { goal: 500, reward: 400 },
  { goal: 1000, reward: 800 },
] as const;
export function qualifyingReferrals(referrals: readonly { mined: number }[]) {
  return referrals.filter((r) => r.mined >= REFERRAL_MINED_GOAL).length;
}
export function canClaimMilestone(count: number, goal: number) { return count >= goal; }
export function membershipOutcome(member: boolean, claimed: boolean) {
  return member && !claimed ? { coins: CHANNEL_REWARD_COINS, state: "claimed" as const } :
    { coins: 0, state: claimed ? "claimed" as const : "join" as const };
}