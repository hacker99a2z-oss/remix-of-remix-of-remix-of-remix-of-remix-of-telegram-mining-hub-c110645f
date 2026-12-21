import { BENDS } from '@/game/sim/race';
import { WORLD } from '@/game/map-size';

/** Shared full-fire danger zones, drawn in native map pixels. */
export function BendZones() {
  return (
    <svg data-testid="bend-zones" aria-hidden="true" className="pointer-events-none absolute left-0 top-0"
      width={WORLD.width} height={WORLD.height} viewBox={`0 0 ${WORLD.width} ${WORLD.height}`} style={{ zIndex: 1 }}>
      {BENDS.map((b, i) => (
        <polyline key={i} points={b.points.map(p => p.join(',')).join(' ')} fill="none"
          stroke="#120c2a" strokeOpacity={.5} strokeWidth={46} strokeLinecap="butt" strokeLinejoin="round" />
      ))}
    </svg>
  );
}
