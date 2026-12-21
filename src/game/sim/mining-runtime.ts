import { createPlayer, type PlayerState } from './player';
import { createMiner, type MinerState } from './miner';
import { createKeeper, type KeeperState } from './keeper';

export type MiningRuntime = {
  player: PlayerState; miner: MinerState; on: boolean;
  /** What the owner last asked for by tapping the machine; the miner walks over whenever it differs from `on`. */
  wantMining: boolean;
  /** Redraws the handle; the stepper calls it right after each sim step so handle and hands share one frame. */
  drawLever?: () => void;
  /** The water keeper beside the pump, the pump's ON state and its handle redraw, stepped by the same stepper. */
  keeper: KeeperState; waterOn: boolean; drawWaterLever?: () => void;
  /** What the owner last asked for by tapping the water machine; the keeper walks over whenever it differs from `waterOn`. */
  wantWater: boolean;
};
export const createMiningRuntime = (): MiningRuntime => ({ player: createPlayer(), miner: createMiner(), on: false, wantMining: false, keeper: createKeeper(), waterOn: false, wantWater: false });

export type MiningDebug = {
  readonly state: MiningRuntime;
  movePlayer: (x: number, y: number) => void;
  sim: (seconds: number) => void;
  setMining: (on: boolean) => void;
  setWater: (on: boolean) => void;
};
declare global { interface Window { __game?: MiningDebug } }