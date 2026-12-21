import { useSyncExternalStore } from "react";

// USDT balance in micro-units so repeated exchanges never drift.
let micro = 0;
const subs = new Set<() => void>();
export const MIN_WITHDRAW_USDT = 0.02;

export function addUsdt(amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) return;
  micro += Math.round(amount * 1e6);
  subs.forEach((f) => f());
}

/** Withdraw needs a typed amount of at least 0.02 USDT. */
export function canWithdraw(input: string): boolean {
  const n = Number(input);
  return input.trim() !== "" && Number.isFinite(n) && n >= MIN_WITHDRAW_USDT;
}

export function useUsdtBalance() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => micro, () => micro) / 1e6;
}
