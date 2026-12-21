// Native-pixel placement: the owner's marked grass spot just above the dirt road's
// east end, beside the race track. The board faces the viewer and points right,
// toward the track. It stands on grass, so it needs no walking limit of its own.
const X = 794, Y = 1244, W = 148, H = 102;
// The character on the road below is drawn in front once his feet pass the posts' feet.
const DEPTH = Y + H;

export function EntrySign() {
  return (
    <div className="pointer-events-none absolute" style={{ left: X, top: Y, width: W, height: H, zIndex: DEPTH }} data-testid="entry-sign">
      <svg viewBox="0 0 148 102" className="size-full drop-shadow-md" role="img" aria-label="Entry sign pointing right">
        <rect x="34" y="56" width="8" height="45" rx="1.5" fill="var(--wood-edge)" stroke="var(--sign-text-outline)" strokeWidth="1.5" />
        <rect x="106" y="56" width="8" height="45" rx="1.5" fill="var(--wood-edge)" stroke="var(--sign-text-outline)" strokeWidth="1.5" />
        <rect x="3" y="3" width="142" height="60" rx="5" fill="var(--wood-edge)" stroke="var(--sign-text-outline)" strokeWidth="4" />
        <line x1="10" y1="12" x2="138" y2="12" stroke="var(--wood-face)" strokeWidth="2" />
        <text x="13" y="45" fontSize="30" fontWeight="900" textLength="76" lengthAdjust="spacingAndGlyphs" fill="var(--sign-text)" stroke="var(--sign-text-outline)" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke">Entry</text>
        <path d="M96 30 h18 v-9 l20 14 l-20 14 v-9 h-18 z" fill="var(--sign-text)" stroke="var(--sign-text-outline)" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke" />
      </svg>
    </div>
  );
}
