import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";

import { GameMap } from "@/components/GameMap";

// jsdom has no ResizeObserver, and the map's 3D pieces measure themselves with one.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

afterEach(cleanup);

describe("Task page", () => {
  it("opens the cleared Task background from the bottom tab and closes it again", () => {
    // The map's account panel reads the query cache, so the test tree needs the provider the app has.
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <GameMap />
      </QueryClientProvider>,
    );
    expect(screen.queryByTestId("task-page")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Task" }));
    expect(screen.getByTestId("task-page")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(screen.queryByTestId("task-page")).not.toBeInTheDocument();
  });
});
