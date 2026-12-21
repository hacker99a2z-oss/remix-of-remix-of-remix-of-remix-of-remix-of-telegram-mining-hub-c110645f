// A left-to-right measuring line across the whole map world, marked at every metre.
// 20 map px = 1 metre, the same scale the 3D drive view and the F1 car model use.
export const PX_PER_METRE = 20;

export function MapWidthRuler({ width, y }: { width: number; y: number }) {
  const total = width / PX_PER_METRE;
  const marks = Array.from({ length: Math.floor(total) }, (_, i) => i + 1);
  return (
    <div data-testid="map-width-ruler" className="pointer-events-none absolute left-0 z-30" style={{ top: y, width }}>
      <div className="absolute top-0 left-0 h-[3px] w-full -translate-y-1/2 bg-red-600" />
      <div className="absolute top-0 left-0 h-7 w-[3px] -translate-y-1/2 bg-red-600" />
      <div className="absolute top-0 right-0 h-7 w-[3px] -translate-y-1/2 bg-red-600" />
      {marks.map(m => (
        <div key={m} className="absolute top-0" style={{ left: m * PX_PER_METRE }}>
          <div className={`absolute bottom-0 left-0 w-px -translate-x-1/2 bg-red-600 ${m % 5 === 0 ? 'h-4' : 'h-2'}`} />
          <span className={`absolute left-0 text-[10px] leading-none whitespace-nowrap text-red-700 ${m % 5 === 0 ? 'bottom-5 font-bold' : 'bottom-3'}`}
            style={{ transform: 'translateX(-50%) scale(var(--map-inv, 1))', transformOrigin: 'bottom center' }}>
            {m}
          </span>
        </div>
      ))}
      {[1 / 6, 1 / 2, 5 / 6].map(f => (
        <span key={f} className="absolute top-3 rounded bg-white px-2 py-0.5 text-sm font-bold whitespace-nowrap text-red-700 shadow-sm"
          style={{ left: `${f * 100}%`, transform: 'translateX(-50%) scale(var(--map-inv, 1))', transformOrigin: 'top center' }}>
          {total.toFixed(1)} m
        </span>
      ))}
    </div>
  );
}
