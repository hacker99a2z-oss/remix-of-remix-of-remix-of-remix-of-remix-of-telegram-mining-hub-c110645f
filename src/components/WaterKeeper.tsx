import { useCallback, type RefObject } from 'react';
import keeperAsset from '@/assets/models/cute-boy-hero.glb.asset.json';
import { KEEPER_HOME, stepKeeper, waterKnob } from '@/game/sim/keeper';
import type { MiningRuntime } from '@/game/sim/mining-runtime';
import { LeverAttendant, type AttendantSpec } from './LeverAttendant';
import { formatClock, usePlans } from '@/game/plans';

// A different person from the hard-hat miner: bare-headed, red hair, blue
// water-crew shirt and navy trousers.
const KEEPER: AttendantSpec = {
  model: keeperAsset.url, label: 'Water keeper', testId: 'water-keeper',
  palette: { Skin: '#e3a57a', Shirt: '#2f8fe0', Pants: '#26365a', Belt: '#f2c230', Hair: '#b5442a' },
  home: KEEPER_HOME, state: runtime => runtime.keeper, knob: waterKnob,
  gripDepth: -.6, walksWhilePushing: false, natural: true,
};

export function WaterKeeper({ runtime, onWaterChange }: { runtime: RefObject<MiningRuntime>; onWaterChange: (on: boolean) => void }) {
  const { boost } = usePlans();
  // He leaves his place only when the water machine is not in the state the owner tapped for,
  // and the water changes exactly when he has finished moving the handle.
  const step = useCallback((delta: number) => {
    const rt = runtime.current;
    const pumped = stepKeeper(rt.keeper, rt.wantWater, rt.waterOn, delta);
    if (pumped !== null) onWaterChange(pumped);
    rt.drawWaterLever?.();
  }, [runtime, onWaterChange]);
  return <LeverAttendant runtime={runtime} spec={KEEPER} step={step}
    badge={boost && <div className="plan-timer" data-testid="water-timer" data-running={boost.running}>{formatClock(boost.remainingMs)}</div>} />;
}
