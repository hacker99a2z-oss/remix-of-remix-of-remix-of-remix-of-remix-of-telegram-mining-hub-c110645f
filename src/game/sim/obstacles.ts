// Solid things standing inside the fenced clearing, in native map pixels.
// Each one owns its on-map placement (the sprite box the component draws) and the
// ground it takes up, so the picture and the walking limit cannot drift apart.

/** Sprite box of the coin crate; its dirt mound is the ground it stands on. */
export const CRATE_BOX = { x: 55, y: 898, w: 150, h: 137 };
/** Sprite box of the "Come here" board; its two posts stand on the ground. */
export const SIGN_BOX = { x: 31, y: 1035, w: 96, h: 108 };

// Room for the character's body around a footprint, so he stops beside it, not in it.
const BODY = 14;

// Crate: the mound is an ellipse across the bottom of the sprite. The strip behind
// it up to the fence is closed too, since the crate sits in the pen's corner.
const CRATE = {
  cx: CRATE_BOX.x + CRATE_BOX.w / 2,
  cy: CRATE_BOX.y + CRATE_BOX.h - 34,
  rx: CRATE_BOX.w / 2 + BODY - 6,
  ry: 24 + BODY,
};

// Sign: the feet of the two posts as drawn in ComeHereSign's 100x112 viewBox.
const sx = SIGN_BOX.w / 100, sy = SIGN_BOX.h / 112;
const POST_A = { x: SIGN_BOX.x + 49 * sx, y: SIGN_BOX.y + 105 * sy };
const POST_B = { x: SIGN_BOX.x + 83 * sx, y: SIGN_BOX.y + 55 * sy };
const SIGN_TOP = POST_B.y - BODY;

/** Draw order: the character is in front of a thing once his feet are below this line. */
export const CRATE_DEPTH = CRATE.cy + CRATE.ry - BODY;
export const SIGN_DEPTH = POST_B.y;

function insideCrate(x: number, y: number) {
  const dx = (x - CRATE.cx) / CRATE.rx;
  if (Math.abs(dx) > 1) return false;
  if (y <= CRATE.cy) return true;
  const dy = (y - CRATE.cy) / CRATE.ry;
  return dx * dx + dy * dy <= 1;
}

function insideSign(x: number, y: number) {
  const abx = POST_B.x - POST_A.x, aby = POST_B.y - POST_A.y;
  const t = Math.max(0, Math.min(1, ((x - POST_A.x) * abx + (y - POST_A.y) * aby) / (abx * abx + aby * aby)));
  if (Math.hypot(x - POST_A.x - abx * t, y - POST_A.y - aby * t) <= BODY) return true;
  // The corner between the board's back and the fence is closed: nobody stands hidden behind it.
  if (y < SIGN_TOP) return false;
  const boardX = POST_B.x + (y - POST_B.y) * abx / aby;
  return x < boardX;
}

/** True where the character's feet may not be: on the crate's mound or at the sign. */
export function isBlocked(x: number, y: number) {
  return insideCrate(x, y) || insideSign(x, y);
}

/** Rows of the map that any obstacle touches; the rest need no carving. */
export const OBSTACLE_ROWS = { first: CRATE_BOX.y - 40, last: SIGN_BOX.y + SIGN_BOX.h + 40 };
