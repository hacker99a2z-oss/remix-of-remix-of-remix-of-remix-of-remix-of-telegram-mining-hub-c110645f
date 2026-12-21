import { useState, type RefObject } from 'react';
import type { RaceInput } from '@/game/sim/race';

function Pedal({ name, label, caption, pedals, gas }: { name: keyof RaceInput; label: string; caption: string; pedals: RefObject<RaceInput>; gas?: boolean }) {
  const [down, setDown] = useState(false);
  const set = (on: boolean) => { setDown(on); pedals.current[name] = on; };
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={down}
      data-testid={`pedal-${name}`}
      className={`relative touch-none select-none rounded-xl border-2 border-zinc-900 bg-linear-to-b transition-transform duration-100 ease-out h-16 w-20 ${gas ? 'from-zinc-400 to-zinc-700' : 'from-red-400 to-red-800'} ${down ? 'translate-y-2 scale-95 shadow-sm brightness-90' : 'shadow-[0_8px_0_#18181b,0_10px_16px_rgba(0,0,0,.4)]'}`}
      onPointerDown={e => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); set(true); }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onLostPointerCapture={() => set(false)}
      onContextMenu={e => e.preventDefault()}
    >
      <span aria-hidden="true" className="absolute inset-x-2 top-2 bottom-6 flex flex-col justify-evenly">
        {Array.from({ length: 3 }, (_, i) => <span key={i} className="h-1 rounded-full bg-zinc-900/70" />)}
      </span>
      <span aria-hidden="true" className="absolute inset-x-0 bottom-1 text-center text-[10px] font-extrabold tracking-wider text-white">{caption}</span>
    </button>
  );
}

/** The race controls on one line at the bottom: brake on the left, gas on the right. The car steers itself. */
export function CarPedals({ pedals }: { pedals: RefObject<RaceInput> }) {
  return (
    <>
      <div data-map-control data-testid="car-brake" className="race-controls absolute left-4 z-50 opacity-90">
        <Pedal name="brake" label="Brake" caption="BRAKE" pedals={pedals} />
      </div>
      <div data-map-control data-testid="car-pedals" className="race-controls absolute right-4 z-50 opacity-90">
        <Pedal name="gas" label="Gas" caption="GAS" pedals={pedals} gas />
      </div>
    </>
  );
}
