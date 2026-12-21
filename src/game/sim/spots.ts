// Green standing spots on the dirt road, in native map pixels: the owner's three marks,
// below the mining worker, below the water worker and at the track's Entry board.
export type SpotId = 'mining' | 'water' | 'entry';
export type Spot = { id: SpotId; x: number; y: number };

export const SPOTS: readonly Spot[] = [
  { id: 'mining', x: 158, y: 403 },
  { id: 'water', x: 470, y: 500 },
  { id: 'entry', x: 601, y: 1021 },
];

// The ring lies flat on the ground, so it is drawn a little wider than tall.
export const SPOT_RX = 24;
export const SPOT_RY = 17;

/** The spot the character's feet are standing on, or null when on none. */
export function spotAt(x: number, y: number): SpotId | null {
  for (const s of SPOTS) {
    const dx = (x - s.x) / SPOT_RX, dy = (y - s.y) / SPOT_RY;
    if (dx * dx + dy * dy <= 1) return s.id;
  }
  return null;
}
