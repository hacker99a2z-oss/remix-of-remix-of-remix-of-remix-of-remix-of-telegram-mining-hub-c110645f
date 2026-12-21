import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WaterPumpControl, waterStateFromDrag } from "@/components/WaterPumpControl";

afterEach(cleanup);
describe("Water pump", () => {
  it("upward lever movement turns water ON", () => {
    expect(waterStateFromDrag(false, -25)).toBe(true);
  });
  it("downward lever movement turns water OFF", () => {
    expect(waterStateFromDrag(true, 25)).toBe(false);
  });
  it("pipes are empty OFF and contain flowing water only ON", () => {
    render(<WaterPumpControl />);
    expect(screen.queryByTestId("water-flow")).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button"), { key: "ArrowUp" });
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("water-flow")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button"), { key: "ArrowDown" });
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByTestId("water-flow")).not.toBeInTheDocument();
  });
});