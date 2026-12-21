import { SIGN_BOX, SIGN_DEPTH } from "@/game/sim/obstacles";

// Native-pixel placement: the owner's marked grass spot below the crate, inside the pen's left fence.
// Match the marked steep diagonal rectangle: left end forward, right end back.
// The board and its lettering share one rotation; short vertical posts sit behind it.
const { x: X, y: Y, w: W, h: H } = SIGN_BOX;

export function ComeHereSign() {
  return (
    <div className="pointer-events-none absolute" style={{ left: X, top: Y, width: W, height: H, zIndex: Math.round(SIGN_DEPTH) }} data-testid="come-here-sign">
      <svg viewBox="0 0 100 112" className="size-full drop-shadow-md" aria-label="Come here sign">
        {/* short posts: left one in front of the right one */}
        <rect x="46" y="84" width="6" height="21" rx="1" fill="var(--wood-edge)" />
        <rect x="80" y="36" width="6" height="19" rx="1" fill="var(--wood-edge)" />
        {/* Lettering stays inside the same diagonal face as the owner's outline. */}
        <g transform="rotate(-55 50 49)">
          <rect x="6" y="28" width="88" height="42" rx="2" fill="var(--wood-edge)" stroke="var(--sign-text-outline)" strokeWidth="3" />
          <line x1="10" y1="35" x2="90" y2="35" stroke="var(--wood-face)" strokeWidth="1.5" />
          <text x="50" y="55" textAnchor="middle" fontSize="15" fontWeight="900" textLength="73" lengthAdjust="spacingAndGlyphs" fill="var(--sign-text)" stroke="var(--sign-text-outline)" strokeWidth="2.6" strokeLinejoin="round" paintOrder="stroke">Come here</text>
        </g>
      </svg>
    </div>
  );
}
