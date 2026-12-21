import { beforeEach, describe, expect, it } from "vitest";
import { addNeno, MINE_STEP_MILLI, returnPendingNeno, setNeno, takePendingNeno } from "@/game/neno-balance";

// The rule that keeps a player's coins honest: everything mined since the last
// write goes to the database exactly once, and a failed write puts them back.
describe("saved mining progress", () => {
  beforeEach(() => {
    setNeno(0);
    takePendingNeno();
  });

  it("hands over every coin mined since the last save, and only once", () => {
    addNeno(MINE_STEP_MILLI);
    addNeno(MINE_STEP_MILLI);
    expect(takePendingNeno()).toBe(20);
    expect(takePendingNeno()).toBe(0);
  });

  it("puts coins back when a save fails so the next attempt sends them", () => {
    addNeno(MINE_STEP_MILLI);
    const sent = takePendingNeno();
    returnPendingNeno(sent);
    expect(takePendingNeno()).toBe(MINE_STEP_MILLI);
  });

  it("loading a saved balance invents no coins to send", () => {
    setNeno(345234);
    expect(takePendingNeno()).toBe(0);
  });
});
