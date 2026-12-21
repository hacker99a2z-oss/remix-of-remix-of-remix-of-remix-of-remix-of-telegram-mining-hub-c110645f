// World pixels of the asphalt across the left straight where the start line sits.
export const START_LINE = { left: 624, right: 718, y: 586, square: 5 };

export function RaceStart() {
  const { left, right, y, square } = START_LINE;
  const cols = Math.round((right - left) / square);
  const w = cols * square;
  return (
    <>
      <svg
        data-testid="start-line"
        className="pointer-events-none absolute"
        style={{ left: left + (right - left - w) / 2, top: y - square }}
        width={w}
        height={square * 2}
        aria-hidden
      >
        {Array.from({ length: cols * 2 }, (_, i) => {
          const c = i % cols, r = Math.floor(i / cols);
          return <rect key={i} x={c * square} y={r * square} width={square} height={square} fill={(c + r) % 2 ? "#111" : "#fff"} />;
        })}
      </svg>
    </>
  );
}
