import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const animation = vi.hoisted(() => ({ top: vi.fn() }));
vi.mock("@/components/MachineGear", () => ({
  MachineGear: ({ on }: { on: boolean }) => { animation.top(on); return null; },
}));
import { MachineDrumLever } from "@/components/MachineDrumLever";
import { useRef, useState } from 'react';
import { createMiningRuntime } from '@/game/sim/mining-runtime';

function TestMachine() {
  const [on, setOn] = useState(false);
  const runtime = useRef(createMiningRuntime());
  return <MachineDrumLever on={on} onChange={setOn} miner={runtime} />;
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("Reference mining fan", () => {
  it("runs the fan only while mining is ON", () => {
    render(<TestMachine />);
    expect(animation.top).toHaveBeenLastCalledWith(false);
    const lever = screen.getByRole("button");
    lever.setPointerCapture = vi.fn();
    fireEvent.pointerDown(lever, { clientX: 350, pointerId: 1 });
    fireEvent.pointerUp(lever, { clientX: 350, pointerId: 1 });
    expect(animation.top).toHaveBeenLastCalledWith(true);
    fireEvent.pointerDown(lever, { clientX: 350, pointerId: 1 });
    fireEvent.pointerUp(lever, { clientX: 350, pointerId: 1 });
    expect(animation.top).toHaveBeenLastCalledWith(false);
  });
  it("keeps the fan stopped initially", () => {
    render(<TestMachine />);
    expect(animation.top).toHaveBeenLastCalledWith(false);
  });
});