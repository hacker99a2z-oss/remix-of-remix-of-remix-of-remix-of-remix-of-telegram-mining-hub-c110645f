// Water in the glass pipe as a slug between two fronts, each 0 (pond) to 1 (mining machine).
export type PipeFill = { head: number; tail: number };
/** Seconds for the water front to travel the whole pipe. */
export const PIPE_FILL_SECONDS = 4;
export const createPipeFill = (): PipeFill => ({ head: 0, tail: 0 });

/**
 * ON: the front creeps from the pond toward the machine until the whole pipe is water.
 * OFF: no new water enters, so the back of the water travels on and the pipe empties toward the machine.
 */
export function stepPipeFill(s: PipeFill, on: boolean, dt: number) {
  const d = Math.max(0, dt) / PIPE_FILL_SECONDS;
  if (on) {
    s.head = Math.min(1, s.head + d);
    // Switched back on while emptying: the pond end fills again.
    s.tail = Math.max(0, s.tail - 2 * d);
  } else {
    s.tail = Math.min(s.head, s.tail + d);
    if (s.tail >= s.head) { s.head = 0; s.tail = 0; }
  }
}
