import dirt from './road-mask.json';

// Current 1400 × 1281 artwork, not the older 1671-pixel clearing mask.
// Gate clearance follows the post FEET, not their elevated tops in the artwork.
// The lower post starts at y=851 visually but stands on the ground near y=897.
const FIELD = [[34,790],[56,719],[92,711],[333,768],[333,846],
  [375,846],[375,893],[354,893],[354,899],[333,922],
  [288,947],[177,913],[26,858]] as const;
export const WALK_BODY_X = 6;
export const WALK_BODY_Y = 4;

// Coins/board occupy their ground; trees and lamps block ONLY their foot/base.
export const WALK_OBSTACLES = [
  { id: 'coins', x: 104, y: 744, rx: 91, ry: 58 },
  { id: 'claim-board', x: 65, y: 814, rx: 58, ry: 41 },
  { id: 'gate-upper-base', x: 342, y: 839, rx: 6, ry: 3 },
  { id: 'gate-lower-base', x: 346, y: 897, rx: 8, ry: 4 },
  { id: 'field-tree', x: 219, y: 910, rx: 12, ry: 7 },
  { id: 'field-lamp', x: 292, y: 947, rx: 17, ry: 8 },
  { id: 'road-lamp-upper', x: 473, y: 869, rx: 17, ry: 8 },
  { id: 'road-lamp-lower', x: 487, y: 985, rx: 17, ry: 8 },
] as const;

export function isWalkingObstacle(x: number, y: number): boolean {
  // The Claim board leans into the left fence: no standing slit behind it.
  if (x < 132 && y > 710 && y < 990) return true;
  return WALK_OBSTACLES.some(o => ((x-o.x)/(o.rx+WALK_BODY_X))**2 + ((y-o.y)/(o.ry+WALK_BODY_Y))**2 <= 1);
}

function inField(x: number, y: number): boolean {
  let inside = false;
  for (let i=0, j=FIELD.length-1; i<FIELD.length; j=i++) {
    const a=FIELD[i], b=FIELD[j];
    if (!a || !b) continue;
    if ((a[1]>y)!==(b[1]>y) && x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
  }
  return inside;
}
function ground(x: number, y: number): boolean {
  return (dirt[y] ?? []).some(([l,r])=> l!==undefined && r!==undefined && x>=l && x<=r) || inField(x,y);
}

// Erode the combined ground, not each part separately: the gate stays connected.
// Compile once to native row spans; per-frame movement never scans the image.
export const walkingRows: number[][][] = dirt.map((_,y) => {
  const spans: number[][]=[];
  let start: number | null=null;
  for(let x=0;x<1400;x++) {
    const allowed=ground(x,y) && ground(x-WALK_BODY_X,y) && ground(x+WALK_BODY_X,y)
      && ground(x,y-WALK_BODY_Y) && ground(x,y+WALK_BODY_Y) && !isWalkingObstacle(x,y);
    if(allowed && start===null) start=x;
    if(!allowed && start!==null) { spans.push([start,x-1]); start=null; }
  }
  if(start!==null) spans.push([start,1399]);
  return spans;
});
