import { describe, expect, it } from 'vitest';
import rows from './road-mask.json';
import { isOnRoad, isWalkable, moveOnRoad, nearestRoadPoint } from './road';
import { createPlayer, stepPlayer } from './player';

describe('current map dirt-road boundaries', () => {
  it('excludes the green enclosure, pond, track and surrounding grass', () => {
    for (const [x, y] of [[150,800],[200,900],[450,600],[700,600],[300,1100],[80,600],[600,800]] as const) {
      expect(isOnRoad(x,y)).toBe(false);
    }
  });
  it('includes both pond branches, the bottom road and the dirt Entry approach', () => {
    for (const [x,y] of [[140,400],[550,600],[400,800],[403,936],[400,1100],[550,1020],[400,1250]] as const) expect(isOnRoad(x,y)).toBe(true);
  });
  it('keeps the native dirt trace and leaves shoe room at its edges', () => {
    let checked=0;
    rows.forEach((spans,y)=>spans.forEach(([left,right])=>{
      if(left===undefined||right===undefined)return;
      for(const x of [left,(left+right)/2,right]){
        expect(isOnRoad(x,y)).toBe(true);
        const safe=moveOnRoad({x,y},0,0);expect(isWalkable(safe.x,safe.y)).toBe(true);checked++;
      }
    }));
    expect(checked).toBeGreaterThan(3000);
  });
  it('never crosses onto grass during repeated outward and diagonal steps', () => {
    for(const start of [{x:140,y:400},{x:550,y:600},{x:403,y:936},{x:400,y:1100},{x:550,y:1020}]){
      for(const input of [{x:1,y:1},{x:-1,y:1},{x:1,y:-1},{x:-1,y:-1}]){
        const player={...createPlayer(),...start};
        for(let i=0;i<150;i++){stepPlayer(player,input,10);expect(isWalkable(player.x,player.y)).toBe(true);}
      }
    }
  });
  it('slides beside both sides of the vertical dirt road without snagging', () => {
    for(const side of [0,1]){
      const span=rows[1100]?.[0];if(!span)throw new Error('Missing road');
      const edge=span[side];if(edge===undefined)throw new Error('Missing edge');
      let point={x:edge,y:1100};
      for(let i=0;i<80;i++){
        point=moveOnRoad(point,side===0?-1:1,-1);
        expect(isWalkable(point.x,point.y)).toBe(true);
      }
      expect(point.y).toBeLessThan(1050);
    }
  });
  it('projects outdated surrounding-ground positions back to a walking area', () => {
    const p=nearestRoadPoint({x:150,y:980});expect(isWalkable(p.x,p.y)).toBe(true);expect(p).not.toEqual({x:150,y:980});
  });
  it('starts on the current dirt and stops at the bottom picture edge', () => {
    expect(isOnRoad(createPlayer().x,createPlayer().y)).toBe(true);
    const p=moveOnRoad({x:400,y:1250},0,150);expect(p.y).toBeLessThan(1281);expect(isOnRoad(p.x,p.y)).toBe(true);
  });
});
