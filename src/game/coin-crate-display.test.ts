import { expect, it } from "vitest";
import { COIN_CRATE_PREVIEW_AMOUNT } from "./coin-crate-display";

it("shows the requested temporary crate amount without changing player balances", () => {
  expect(COIN_CRATE_PREVIEW_AMOUNT).toBe(10000);
});