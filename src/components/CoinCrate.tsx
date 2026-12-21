import crate from "@/assets/south-facing-coin-crate.png.asset.json";
import { usePlans } from "@/game/plans";
import { CRATE_BOX, CRATE_DEPTH } from "@/game/sim/obstacles";

// Native-pixel placement: the crate in the clearing's far-left corner.
// The pen's left boundary curve reaches its highest point (y = 902) at x = 140, so
// the corner only holds the crate with its top edge just under that line; 55/898
// tucks it tighter into the corner than before, with the number still on the open lid.
// Keep the sprite's 1312x1199 canvas ratio.
const { x: X, y: Y, w: W, h: H } = CRATE_BOX;

// The owner's mark: the open lid, centred horizontally, about a fifth of the way down the crate.
const AMOUNT_TOP = 12, AMOUNT_H = 34;

export function CoinCrate() {
  // The crate's coins pay for plans at the green spots.
  const balance = usePlans().coins;
  return (
    <div className="pointer-events-none absolute" style={{ left: X, top: Y, width: W, height: H, zIndex: Math.round(CRATE_DEPTH) }} data-testid="coin-crate">
      <img src={crate.url} alt="South-facing old wooden crate full of gold coins" width={W} height={H} draggable={false} className="coin-crate-image size-full object-contain" />
      <div
        className="coin-crate-amount absolute flex items-center justify-center"
        style={{ left: 0, top: AMOUNT_TOP, width: W, height: AMOUNT_H }}
        aria-label={`Coins in crate: ${balance}`}
      >
        {balance}
      </div>
    </div>
  );
}
