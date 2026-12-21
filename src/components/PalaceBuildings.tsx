import castle from '@/assets/palace-castle-bare-poles.webp.asset.json';
import cottageFarLeft from '@/assets/palace-cottage-far-left.webp.asset.json';
import cottageLeft from '@/assets/palace-cottage-left.webp.asset.json';
import cottageRight from '@/assets/palace-cottage-right.webp.asset.json';
import cottageFarRight from '@/assets/palace-cottage-far-right.webp.asset.json';
import lawn from '@/assets/palace-lawn-stone-plinth.webp.asset.json';
import wallsideTrees from '@/assets/palace-wallside-trees.webp.asset.json';
import gateRoad from '@/assets/palace-gate-road.webp.asset.json';
import { PalaceFlag } from './PalaceFlag';

// Pieces of the owner's castle picture, each its own transparent sprite in native map
// pixels on the upper-right grass. Every piece sits where the picture has it under one
// mapping: map = (682, 66) + 0.55 × picture px, so the paving lines up with the doors.
// `foot` is the row a piece stands on: it sets the top edge and the depth sort against
// the player's foot-y.
// Everything on the ground inside the wall (lawn colour, cobbled roads, terraces, steps, the
// empty statue plinth (the owner had the lion removed), benches, cannons, flowerbeds and the small trees) is one piece cut
// from the owner's picture along the inside of the wall sprite, picture px (61, 240)-(1154, 1104),
// placed by PalaceDecor's mapping map = (750, 67.4) + 0.44 x picture px: not shrunk by SCALE.
const LAWN = { url: lawn.url, left: 776.84, top: 173, w: 480.92, h: 380.16 } as const;
// The picture's trees that stand in front of the side and back walls, cut where they cross the
// wall sprite, picture px (43, 222)-(1163, 1014); drawn above those wall bands, below the gate band.
const WALLSIDE_TREES = { url: wallsideTrees.url, left: 768.92, top: 165.08, w: 492.8, h: 348.48, z: 600 } as const;

// The dirt path outside the gate (with the last cobbles, which the lawn piece repeats), cut from
// picture px (500, 1040)-(760, 1297) by the same 0.44 mapping; the gate band covers its middle.
const GATE_ROAD = { url: gateRoad.url, left: 970, top: 525, w: 114.4, h: 113.1 } as const;

const BUILDINGS = [
  { id: 'cottage-far-left', name: 'Cottage, far left', url: cottageFarLeft.url, left: 772, w: 74, h: 95, foot: 316 },
  { id: 'cottage-left', name: 'Cottage, left', url: cottageLeft.url, left: 841, w: 74, h: 87, foot: 309 },
  { id: 'castle', name: 'Castle', url: castle.url, left: 900, w: 245, h: 253, foot: 326 },
  { id: 'cottage-right', name: 'Cottage, right', url: cottageRight.url, left: 1128, w: 74, h: 85, foot: 309 },
  { id: 'cottage-far-right', name: 'Cottage, far right', url: cottageFarRight.url, left: 1203, w: 74, h: 89, foot: 316 },
] as const;

// The owner asked for the whole group smaller: every piece shrinks by SCALE toward ANCHOR
// (top centre of the castle), so the layout stays exactly as in the picture.
// The castle's flags wave: [flag sheet row, x, y] of each cloth cell in castle sprite px (520 x 538).
const CASTLE_FLAGS = [[4, 249, -5], [5, 107, 44], [6, 161, 42], [7, 345, 44]] as const;
const CASTLE_SPRITE = { w: 520, h: 538 } as const;

const SCALE = 0.8;
const ANCHOR = { x: 1022, y: 73 } as const;
const sx = (x: number) => ANCHOR.x + (x - ANCHOR.x) * SCALE;
const sy = (y: number) => ANCHOR.y + (y - ANCHOR.y) * SCALE;

export function PalaceBuildings() {
  return (
    <>
      <img data-testid="palace-gate-road" src={GATE_ROAD.url} alt="Dirt path outside the gate" draggable={false}
        width={GATE_ROAD.w} height={GATE_ROAD.h} className="pointer-events-none absolute max-w-none"
        style={{ left: GATE_ROAD.left, top: GATE_ROAD.top, zIndex: 1 }} />
      <img data-testid="palace-lawn" src={LAWN.url} alt="Palace lawn, cobbled roads, stone plinth, benches and cannons" draggable={false}
        width={LAWN.w} height={LAWN.h} className="pointer-events-none absolute max-w-none"
        style={{ left: LAWN.left, top: LAWN.top, zIndex: 1 }} />
      <img data-testid="palace-wallside-trees" src={WALLSIDE_TREES.url} alt="" draggable={false}
        width={WALLSIDE_TREES.w} height={WALLSIDE_TREES.h} className="pointer-events-none absolute max-w-none"
        style={{ left: WALLSIDE_TREES.left, top: WALLSIDE_TREES.top, zIndex: WALLSIDE_TREES.z }} />
      {BUILDINGS.map(b => {
        const w = b.w * SCALE;
        const h = b.h * SCALE;
        const foot = sy(b.foot);
        return (
          <div key={b.id} data-testid={`palace-${b.id}`} className="pointer-events-none absolute"
            style={{ left: sx(b.left), top: foot - h, width: w, height: h, zIndex: Math.round(foot) }}>
            <img src={b.url} alt={b.name} draggable={false} width={w} height={h} className="absolute inset-0 max-w-none" />
            {b.id === 'castle' && CASTLE_FLAGS.map(([row, x, y]) => (
              <PalaceFlag key={row} row={row} x={x} y={y} kx={w / CASTLE_SPRITE.w} ky={h / CASTLE_SPRITE.h} />
            ))}
          </div>
        );
      })}
    </>
  );
}
