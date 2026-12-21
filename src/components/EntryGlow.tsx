// Native map coordinates calibrated to the owner's marked dirt-road Entry spot.
export function EntryGlow() {
  return (
    <svg
      data-testid="entry-green-glow"
      aria-label="Green glowing circle at the race track entrance"
      className="entry-glow pointer-events-none absolute"
      style={{ left: 562, top: 945, width: 70, height: 104, zIndex: 6 }}
      viewBox="0 0 70 104"
    >
      <defs>
        <linearGradient id="entry-light-column" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--entry-light)" stopOpacity=".55" />
          <stop offset=".55" stopColor="var(--entry-light)" stopOpacity=".2" />
          <stop offset="1" stopColor="var(--entry-light)" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="entry-ground-light">
          <stop stopColor="var(--entry-light)" stopOpacity=".7" />
          <stop offset="1" stopColor="var(--entry-light)" stopOpacity=".12" />
        </radialGradient>
      </defs>
      <ellipse cx="35" cy="80" rx="25" ry="16" fill="url(#entry-ground-light)" />
      <path className="entry-glow-column" d="M10 80 Q35 95 60 80 L57 15 Q35 5 13 15 Z" fill="url(#entry-light-column)" />
      {[0, 1, 2].map(i => (
        <ellipse key={i} className="entry-glow-rise" cx="35" cy="80" rx="23" ry="14" style={{ animationDelay: `${-i * .85}s` }} />
      ))}
      <ellipse className="entry-glow-ring" cx="35" cy="80" rx="25" ry="16" />
      {[19, 28, 42, 51].map((x, i) => (
        <circle key={x} className="entry-glow-spark" cx={x} cy="79" r="1.4" style={{ animationDelay: `${-i * .6}s` }} />
      ))}
    </svg>
  );
}
