import { useCallback, type RefObject } from 'react';
import workerAsset from '@/assets/models/water-worker.glb.asset.json';
import { leverKnob, MINER_HOME, stepMiner } from '@/game/sim/miner';
import type { MiningRuntime } from '@/game/sim/mining-runtime';
import { LeverAttendant, type AttendantSpec } from './LeverAttendant';
import { formatClock, usePlans } from '@/game/plans';

const MINER: AttendantSpec = {
  model: workerAsset.url, label: 'Mining attendant', testId: 'mining-attendant',
  // A miner's kit: yellow hard hat, orange safety vest, work shirt and dark trousers, natural skin.
  palette: { Skin: '#e3a57a', Hat: '#f5b81c', Vest: '#e8791c', Shirt: '#3d6f8a', Pants: '#3d4347' },
  home: MINER_HOME, state: runtime => runtime.miner, knob: leverKnob,
  gripDepth: -.6, walksWhilePushing: true, natural: false,
};

export function MiningAttendant({ runtime, onMiningChange }: { runtime: RefObject<MiningRuntime>; onMiningChange: (on: boolean) => void }) {
  const { mining } = usePlans();
  // He leaves his place only when the machine is not in the state the owner tapped for,
  // and the machine changes exactly when his push on the handle completes.
  const step = useCallback((delta: number) => {
    const rt = runtime.current;
    const pushed = stepMiner(rt.miner, rt.wantMining, rt.on, delta);
    if (pushed !== null) onMiningChange(pushed);
    rt.drawLever?.();
  }, [runtime, onMiningChange]);
  return <LeverAttendant runtime={runtime} spec={MINER} step={step}
    badge={mining && <div className="plan-timer" data-testid="mining-timer">{formatClock(mining.remainingMs)}</div>} />;
}
