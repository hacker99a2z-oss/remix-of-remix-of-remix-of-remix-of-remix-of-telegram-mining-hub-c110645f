// 1 Neno = 0.01 USDT. Returns the USDT text for a typed Neno amount ("" when empty or invalid).
export const NENO_TO_USDT = 0.01;
export function nenoToUsdt(input: string): string {
  const n = Number(input);
  if (input.trim() === "" || !Number.isFinite(n) || n < 0) return "";
  return String(Math.round(n * NENO_TO_USDT * 1e6) / 1e6);
}
