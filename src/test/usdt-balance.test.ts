import { describe, expect, it } from "vitest";
import { canWithdraw } from "@/game/usdt-balance";
describe("canWithdraw", () => {
  it("0.02 is allowed", () => expect(canWithdraw("0.02")).toBe(true));
  it("below 0.02 is blocked", () => expect(canWithdraw("0.019")).toBe(false));
  it("empty is blocked", () => expect(canWithdraw("")).toBe(false));
});
