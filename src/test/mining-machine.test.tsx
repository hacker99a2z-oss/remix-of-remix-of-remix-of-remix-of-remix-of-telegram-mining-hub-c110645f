import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MiningMachine } from "@/components/MiningMachine";

afterEach(cleanup);
beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

describe("Mining controller", () => {
  it("turns mining on when raised", () => {
    render(<MiningMachine left={150} top={113} width={170} />);
    fireEvent.click(screen.getByRole("button", { name: "Turn mining machine off" }));
    fireEvent.keyDown(screen.getByRole("slider"), { key: "ArrowUp" });
    expect(screen.getByRole("button", { name: "Turn mining machine on" })).toHaveAttribute("aria-pressed", "true");
  });

  it("turns mining off when lowered", () => {
    render(<MiningMachine left={150} top={113} width={170} />);
    fireEvent.keyDown(screen.getByRole("slider"), { key: "ArrowDown" });
    expect(screen.getByRole("button", { name: "Turn mining machine off" })).toHaveAttribute("aria-pressed", "true");
  });
});