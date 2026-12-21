import { describe, expect, it } from 'vitest';
import { createPlayer, keyboardInput, loadPlayerPosition, PLAYER_START, savePlayerPosition, stepPlayer, stickInput } from './player';
import { isOnRoad } from './road';

describe('joystick movement matches screen direction', () => {
  for (const [name, x, y, yaw, startX, startY] of [
    ['right', 1, 0, Math.PI / 2, 500, 1020], ['left', -1, 0, -Math.PI / 2, 650, 1020],
    ['forward', 0, -1, Math.PI, 400, 1200], ['backward', 0, 1, 0, 400, 1110],
  ] as const) {
    it(`walks and faces ${name}`, () => {
      const state = createPlayer();
      state.x = startX;
      state.y = startY;
      const start = { ...state };
      const input = stickInput(x * 43, y * 43);
      for (let i = 0; i < 60; i++) stepPlayer(state, input, 1 / 60);
      expect(state.x - start.x).toBeCloseTo(x * 115);
      expect(state.y - start.y).toBeCloseTo(y * 115);
      expect(Math.cos(state.yaw - yaw)).toBeCloseTo(1);
    });
  }
  it('stops immediately when released', () => {
    const state = createPlayer();
    stepPlayer(state, stickInput(43, 0), .05);
    const position = { x: state.x, y: state.y };
    stepPlayer(state, stickInput(0, 0), .05);
    expect(state.speed).toBe(0);
    expect({ x: state.x, y: state.y }).toEqual(position);
  });
  it('does not walk faster diagonally', () => {
    const state = createPlayer();
    state.x = 400;
    state.y = 1100;
    stepPlayer(state, stickInput(43, 43), .05);
    expect(state.speed).toBeCloseTo(115);
  });
  it('keyboard directions share the joystick axes', () => {
    expect(keyboardInput(new Set(['KeyW', 'KeyA']))).toEqual({ x: -1, y: -1 });
    expect(keyboardInput(new Set(['ArrowDown', 'ArrowRight']))).toEqual({ x: 1, y: 1 });
  });
});

describe('where the player stands', () => {
  it('starts the first time on the marked spot of the dirt road', () => {
    expect(PLAYER_START).toEqual({ x: 403, y: 936 });
    expect(isOnRoad(PLAYER_START.x, PLAYER_START.y)).toBe(true);
    const player = createPlayer();
    expect({ x: player.x, y: player.y }).toEqual(PLAYER_START);
  });
  it('is found again on the spot it was left on', () => {
    window.localStorage.removeItem('neno-player-position');
    expect(loadPlayerPosition()).toBeNull();
    savePlayerPosition({ x: 550, y: 1020 });
    expect(loadPlayerPosition()).toEqual({ x: 550, y: 1020 });
  });
  it('brings a spot lost in the grass back onto the road', () => {
    savePlayerPosition({ x: 400, y: 1077 });
    const found = loadPlayerPosition();
    expect(found).not.toBeNull();
    expect(isOnRoad(found!.x, found!.y)).toBe(true);
  });
});