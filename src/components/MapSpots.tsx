import { SPOTS, SPOT_RX, SPOT_RY, type SpotId } from "@/game/sim/spots";
import { BOOST_PLAN, formatClock, MINING_PLANS, plans, usePlans, type PlanState } from "@/game/plans";
import nenoLogo from "@/assets/neno_logo.png.asset.json";

const W = SPOT_RX * 2 + 28, H = SPOT_RY * 2 + 20;
// The mining ring sits under the top of the map, where no card fits above the head, so its card opens beside it,
// clear of the lever. The others open above, nudged sideways (screen px) to stay on screen.
const BESIDE: Partial<Record<SpotId, { dx: number; dy: number }>> = { mining: { dx: 112, dy: -40 } };
const SHIFT: Record<SpotId, number> = { mining: 0, water: 40, entry: 0 };

const duration = (minutes: number) => (minutes % 60 === 0 ? `${minutes / 60} hour` : `${minutes} min`);

function Coins({ amount }: { amount: number }) {
  return <span className="plan-price"><span className="plan-coin" aria-hidden />{amount} coins</span>;
}

function MiningPlans({ state }: { state: PlanState }) {
  return (
    <>
      <p className="plan-title">Choose Which plan you want</p>
      {MINING_PLANS.map((p, i) => {
        const mine = state.mining?.plan === i;
        return (
          <div key={p.tokens} className="plan-row" data-testid={`mining-plan-${p.tokens}`}>
            <span className="plan-tokens">{p.tokens}<img src={nenoLogo.url} alt="Neno" /></span>
            <span className="plan-time">{duration(p.minutes)}</span>
            <Coins amount={p.coins} />
            <button type="button" className="plan-buy" disabled={!!state.mining || state.coins < p.coins} onClick={() => plans.buyMining(i)}>
              {mine && state.mining ? formatClock(state.mining.remainingMs) : "Buy"}
            </button>
          </div>
        );
      })}
    </>
  );
}

function WaterBoost({ state }: { state: PlanState }) {
  const b = state.boost;
  const ready = !!b && b.remainingMs > 0;
  return (
    <>
      <p className="plan-title">Boost your mining</p>
      <div className="plan-row" data-testid="water-plan">
        <span className="plan-time">{duration(BOOST_PLAN.minutes)}</span>
        <Coins amount={BOOST_PLAN.coins} />
        <button type="button" className="plan-buy" disabled={!!b || state.coins < BOOST_PLAN.coins} onClick={() => plans.buyBoost()}>
          {b ? formatClock(b.remainingMs) : "Buy"}
        </button>
      </div>
      <div className="plan-actions">
        <button type="button" className="plan-buy plan-start" disabled={!ready || b.running} onClick={() => plans.setBoostRunning(true)}>Start</button>
        <button type="button" className="plan-buy plan-stop" disabled={!ready || !b.running} onClick={() => plans.setBoostRunning(false)}>Stop</button>
      </div>
    </>
  );
}

/** Green ground rings on the road, and the popup above the one the character stands on. */
export function MapSpots({ active }: { active: SpotId | null }) {
  const state = usePlans();
  return (
    <>
      {SPOTS.map((s) => (
        <div key={s.id} className="map-spot pointer-events-none absolute" data-testid={`map-spot-${s.id}`} data-active={active === s.id}
          style={{ left: s.x - W / 2, top: s.y - H / 2, width: W, height: H }}>
          <svg viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`} className="size-full overflow-visible" aria-hidden>
            <ellipse className="map-spot-pulse" rx={SPOT_RX} ry={SPOT_RY} />
            <ellipse className="map-spot-pulse map-spot-pulse-late" rx={SPOT_RX} ry={SPOT_RY} />
            <ellipse className="map-spot-fill" rx={SPOT_RX} ry={SPOT_RY} />
            <ellipse className="map-spot-ring" rx={SPOT_RX} ry={SPOT_RY} />
            <ellipse className="map-spot-core" rx={SPOT_RX * .45} ry={SPOT_RY * .45} />
          </svg>
        </div>
      ))}
      {SPOTS.filter((s) => s.id === active).map((s) => (
        <div key={s.id} data-testid="map-spot-popup" data-map-control className="map-spot-popup absolute" data-side={BESIDE[s.id] ? "right" : "top"}
          style={{ left: s.x + (BESIDE[s.id]?.dx ?? 0), top: s.y + (BESIDE[s.id]?.dy ?? -96), "--shift": `${SHIFT[s.id]}px` } as React.CSSProperties}>
          <div className="map-spot-popup-card">
            {s.id === "mining" ? <MiningPlans state={state} /> : s.id === "water" ? <WaterBoost state={state} /> : "Entry"}
          </div>
        </div>
      ))}
    </>
  );
}
