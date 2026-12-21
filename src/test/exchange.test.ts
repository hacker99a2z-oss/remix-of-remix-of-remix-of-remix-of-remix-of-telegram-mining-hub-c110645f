import { describe, expect, it } from "vitest";
import { nenoToUsdt } from "@/game/exchange";
describe("nenoToUsdt", () => {
  it("1 neno is 0.01 usdt", () => expect(nenoToUsdt("1")).toBe("0.01"));
  it("250 neno is 2.5 usdt", () => expect(nenoToUsdt("250")).toBe("2.5"));
  it("empty input shows nothing", () => expect(nenoToUsdt("")).toBe(""));
});
