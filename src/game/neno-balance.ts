import { useSyncExternalStore } from "react";

// Demo Neno balance kept in thousandths so repeated +0.01 never drifts.
let milli = 345234;
// Coins mined since the last write to the player's own record.
let pending = 0;
const subs = new Set<() => void>();
export const MINE_STEP_MILLI = 10;

const emit = () => subs.forEach((f) => f());

export function addNeno(m: number) {
  milli += m;
  pending += m;
  emit();
}

/** Replaces the shown balance with the one saved for this player. */
export function setNeno(m: number) {
  milli = m;
  emit();
}

/** Hands over everything mined since the last save so it can be written to the record. */
export function takePendingNeno() {
  const m = pending;
  pending = 0;
  return m;
}

/** Puts coins back when a save failed, so the next attempt still sends them. */
export function returnPendingNeno(m: number) {
  pending += m;
}

export function useNenoBalance() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => milli, () => milli) / 1000;
}
