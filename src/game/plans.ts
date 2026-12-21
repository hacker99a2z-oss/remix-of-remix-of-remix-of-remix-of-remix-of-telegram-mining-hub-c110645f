import { useSyncExternalStore } from "react";
import { COIN_CRATE_PREVIEW_AMOUNT } from "./coin-crate-display";
import { addNeno, MINE_STEP_MILLI } from "./neno-balance";

// What the owner sells at the two green spots. Prices are in crate coins.
export type MiningPlan = { tokens: number; minutes: number; coins: number };
export const MINING_PLANS: readonly MiningPlan[] = [
  { tokens: 5, minutes: 30, coins: 500 },
  { tokens: 10, minutes: 45, coins: 1000 },
  { tokens: 20, minutes: 60, coins: 2000 },
];
export const BOOST_PLAN = { minutes: 30, coins: 500 };
/** One token is mined as this many +0.01 pops. */
export const POPS_PER_TOKEN = 100;

export type PlanState = {
  coins: number;
  /** The bought mining plan; its time only runs while the machine is ON. */
  mining: { plan: number; remainingMs: number; popped: number } | null;
  /** The bought water boost; its time only runs while the player has it started and the pump is ON. */
  boost: { remainingMs: number; running: boolean } | null;
};

export const createPlans = (): PlanState => ({ coins: COIN_CRATE_PREVIEW_AMOUNT, mining: null, boost: null });

const planAt = (i: number) => MINING_PLANS[i] ?? MINING_PLANS[0]!;
const totalMs = (p: MiningPlan) => p.minutes * 60_000;
/** The plan's time split evenly, so every part gives one +0.01 and the whole gives all its tokens. */
export const popEveryMs = (p: MiningPlan) => totalMs(p) / (p.tokens * POPS_PER_TOKEN);

export function buyMining(s: PlanState, plan: number): boolean {
  const p = MINING_PLANS[plan];
  if (!p || s.mining || s.coins < p.coins) return false;
  s.coins -= p.coins;
  s.mining = { plan, remainingMs: totalMs(p), popped: 0 };
  return true;
}

export function buyBoost(s: PlanState): boolean {
  if (s.boost || s.coins < BOOST_PLAN.coins) return false;
  s.coins -= BOOST_PLAN.coins;
  s.boost = { remainingMs: BOOST_PLAN.minutes * 60_000, running: false };
  return true;
}

export function setBoostRunning(s: PlanState, running: boolean) {
  if (s.boost && s.boost.remainingMs > 0) s.boost.running = running;
}

/** The mining worker should have the machine ON exactly while bought time is left. */
export const wantsMining = (s: PlanState) => !!s.mining && s.mining.remainingMs > 0;
/** The water keeper should have the pump ON while the boost is started and has time left. */
export const wantsWater = (s: PlanState) => !!s.boost && s.boost.running && s.boost.remainingMs > 0;

/**
 * Runs both timers forward and returns how many +0.01 pops the machine gave.
 * A finished plan stays until its worker has switched the machine off again.
 */
export function tickPlans(s: PlanState, dtMs: number, miningOn: boolean, waterOn: boolean): number {
  const dt = Math.max(0, dtMs);
  let pops = 0;
  const m = s.mining;
  if (m) {
    const p = planAt(m.plan);
    if (miningOn && m.remainingMs > 0) {
      m.remainingMs = Math.max(0, m.remainingMs - dt);
      const all = p.tokens * POPS_PER_TOKEN;
      const due = m.remainingMs === 0 ? all : Math.min(all, Math.floor((totalMs(p) - m.remainingMs) / popEveryMs(p)));
      pops = Math.max(0, due - m.popped);
      m.popped += pops;
    }
    if (m.remainingMs === 0 && !miningOn) s.mining = null;
  }
  const b = s.boost;
  if (b) {
    if (waterOn && b.running && b.remainingMs > 0) {
      b.remainingMs = Math.max(0, b.remainingMs - dt);
      if (b.remainingMs === 0) b.running = false;
    }
    if (b.remainingMs === 0 && !waterOn) s.boost = null;
  }
  return pops;
}

/** 1 800 000 → "30:00"; an hour shows as "60:00". */
export function formatClock(ms: number) {
  const sec = Math.ceil(Math.max(0, ms) / 1000);
  return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
}

// ---- The one live copy the map reads, kept on this device between visits. ----
const KEY = "neno-plans-v1";
const state = createPlans();
let snapshot: PlanState = structuredCloneState();
const subs = new Set<() => void>();
const server = createPlans();

function structuredCloneState(): PlanState {
  return { coins: state.coins, mining: state.mining && { ...state.mining }, boost: state.boost && { ...state.boost } };
}
function publish() {
  snapshot = structuredCloneState();
  try { window.localStorage.setItem(KEY, JSON.stringify(snapshot)); } catch { /* private mode: keep playing */ }
  subs.forEach((f) => f());
}

/** Picks up what this device remembers; call once, after the first paint. */
export function loadPlans() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as Partial<PlanState>;
    if (typeof saved.coins === "number" && saved.coins >= 0) state.coins = saved.coins;
    const m = saved.mining;
    if (m && MINING_PLANS[m.plan] && m.remainingMs >= 0 && m.popped >= 0) state.mining = { plan: m.plan, remainingMs: m.remainingMs, popped: m.popped };
    const b = saved.boost;
    if (b && b.remainingMs >= 0) state.boost = { remainingMs: b.remainingMs, running: !!b.running };
    snapshot = structuredCloneState();
    subs.forEach((f) => f());
  } catch { /* unreadable: start fresh */ }
}

export const plans = {
  get state(): PlanState { return state; },
  buyMining: (plan: number) => { const ok = buyMining(state, plan); if (ok) publish(); return ok; },
  buyBoost: () => { const ok = buyBoost(state); if (ok) publish(); return ok; },
  setBoostRunning: (running: boolean) => { setBoostRunning(state, running); publish(); },
  tick: (dtMs: number, miningOn: boolean, waterOn: boolean) => {
    const before = snapshot;
    const pops = tickPlans(state, dtMs, miningOn, waterOn);
    if (pops > 0) addNeno(pops * MINE_STEP_MILLI);
    // Only wake the screen when a shown second, a pop or a plan's presence changed.
    const shown = (ms: number | undefined) => (ms === undefined ? -1 : Math.ceil(ms / 1000));
    if (pops > 0 || shown(before.mining?.remainingMs) !== shown(state.mining?.remainingMs)
      || shown(before.boost?.remainingMs) !== shown(state.boost?.remainingMs) || before.boost?.running !== state.boost?.running) publish();
    return pops;
  },
};

export function usePlans(): PlanState {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => snapshot, () => server);
}
