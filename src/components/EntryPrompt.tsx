import { SPOTS } from '@/game/sim/spots';

const ENTRY = SPOTS.find(s => s.id === 'entry') ?? { x: 601, y: 1021 };

/** The small "Entry" bubble over the character's head while he stands in the green Entry circle. */
export function EntryPrompt({ onEnter }: { onEnter: () => void }) {
  return (
    <div data-map-control data-testid="entry-prompt" className="map-spot-popup absolute" style={{ left: ENTRY.x, top: ENTRY.y - 100 }}>
      <button type="button" className="map-spot-popup-card entry-prompt-button" onClick={onEnter}>Entry</button>
    </div>
  );
}
