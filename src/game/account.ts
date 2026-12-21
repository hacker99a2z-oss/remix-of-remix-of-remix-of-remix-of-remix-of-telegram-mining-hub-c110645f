import { useSyncExternalStore } from "react";

/**
 * Who the player is, once they sign in. Display only: the plank reads this, and the
 * server function that credits coins never trusts it — the database scopes every
 * write to the signed-in account itself.
 */
export type Account = { signedIn: boolean; displayName: string | null; avatarUrl: string | null };

let account: Account = { signedIn: false, displayName: null, avatarUrl: null };
const subs = new Set<() => void>();

export function setAccount(next: Account) {
  account = next;
  subs.forEach((f) => f());
}

export function useAccount() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => account, () => account);
}
