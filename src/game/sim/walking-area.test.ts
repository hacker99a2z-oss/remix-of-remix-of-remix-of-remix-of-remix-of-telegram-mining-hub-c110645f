import { describe, expect, it } from 'vitest';
import { isOnRoad, isWalkable, moveOnRoad, nearestRoadPoint } from './road';
import { createPlayer, stepPlayer } from './player';
import { WALK_OBSTACLES, isWalkingObstacle } from './walking-area';

describe('current map walking rules', () => {
  it('allows open ground inside the wooden field but not surrounding grass or track', () => {
    for (const [x,y] of [[150,820],[270,795],[155,860]]) expect(isWalkable(x!,y!)).toBe(true);
    for (const [x,y] of [[150,980],[200,600],[600,800],[700,600],[40,900]]) expect(isWalkable(x!,y!)).toBe(false);
  });
  it('enters and leaves through the fence opening', () => {
    const start={x:385,y:865};
    expect(isWalkable(start.x,start.y)).toBe(true);
    const inside=moveOnRoad(start,-95,0);
    expect(inside.x).toBeCloseTo(290);
    expect(isOnRoad(inside.x,inside.y)).toBe(false);
    const outside=moveOnRoad(inside,95,0);
    expect(outside.x).toBeCloseTo(385);
  });
  it('cannot walk through the closed road-side fence', () => {
    const p=moveOnRoad({x:390,y:800},-120,0);
    expect(p.x).toBeGreaterThan(350);
    expect(isWalkable(p.x,p.y)).toBe(true);
  });
  it('uses the full gate mouth, allowing movement behind the elevated lower post', () => {
    for (const y of [855,865,875,883]) {
      const inside=moveOnRoad({x:385,y},-95,0);
      expect(inside.x).toBeCloseTo(290);
      expect(inside.y).toBeCloseTo(y);
      expect(moveOnRoad(inside,95,0).x).toBeCloseTo(385);
    }
    expect(isWalkable(346,865)).toBe(true);
    const behind=moveOnRoad({x:346,y:865},0,15);
    expect(behind.y).toBeCloseTo(880);
    expect(isWalkingObstacle(346,865)).toBe(false);
  });
  it('stops at the gate post foot, not its visible top, and keeps the lower fence closed', () => {
    const p=moveOnRoad({x:346,y:865},0,40);
    expect(p.y).toBeGreaterThan(883);
    expect(p.y).toBeLessThan(897);
    expect(isWalkable(p.x,p.y)).toBe(true);
    expect(isWalkable(346,897)).toBe(false);
    const closed=moveOnRoad({x:390,y:920},-100,0);
    expect(closed.x).toBeGreaterThan(350);
  });
  for (const o of WALK_OBSTACLES) it(`blocks ${o.id}, including an outdated position on it`, () => {
    expect(isWalkable(o.x,o.y)).toBe(false);
    const safe=nearestRoadPoint({x:o.x,y:o.y});
    expect(isWalkable(safe.x,safe.y)).toBe(true);
    expect(isWalkingObstacle(safe.x,safe.y)).toBe(false);
    const player={...createPlayer(),x:o.x,y:o.y};
    stepPlayer(player,{x:0,y:0},1/60);
    expect(isWalkable(player.x,player.y)).toBe(true);
  });
  it('stops at the tree trunk instead of crossing it in a large movement', () => {
    const p=moveOnRoad({x:160,y:910},120,0);
    expect(p.x).toBeLessThan(205);
    expect(isWalkable(p.x,p.y)).toBe(true);
  });
  it('allows walking behind foliage and lamps, but not through their bases', () => {
    for (const [x,y] of [[219,850],[292,900],[473,820],[487,930]]) expect(isWalkingObstacle(x!,y!)).toBe(false);
    expect(isWalkable(219,850)).toBe(true);
    expect(isWalkable(292,900)).toBe(true);
    const p=moveOnRoad({x:180,y:850},65,0);
    expect(p.x).toBeCloseTo(245);
  });
  it('closes the marked slit between the Claim board and the left fence', () => {
    expect(isWalkable(35,835)).toBe(false);
    const player={...createPlayer(),x:35,y:835};
    stepPlayer(player,{x:0,y:0},1/60);
    expect(player.x).toBeGreaterThanOrEqual(132);
    expect(isWalkable(player.x,player.y)).toBe(true);
    const edge=moveOnRoad({x:150,y:835},-150,0);
    expect(edge.x).toBeGreaterThanOrEqual(132);
  });
  it('keeps the shoes inside the dirt edge, not on adjacent ground', () => {
    const p=moveOnRoad({x:400,y:1100},200,0);
    expect(isOnRoad(p.x+6,p.y)).toBe(true);
    expect(p.x).toBeGreaterThan(430);
  });
});
