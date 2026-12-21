import { MACHINE_STEPS } from '@/lib/water-delivery';

export function MachineSteps() {
  return <svg className="machine-steps pointer-events-none absolute inset-0" width="631" height="1000" aria-label="Three steps to the mining machine water inlet">
    {[...MACHINE_STEPS].reverse().map(({x,y}, i) => <g key={i} data-machine-step={i + 1}>
      <path className="step-riser" d={`M${x-8} ${y+5}l22 9v6l-22-9Z`} />
      <path className="step-tread" d={`M${x-8} ${y-5}l22 9v10l-22-9Z`} />
      <path className="step-highlight" d={`M${x-8} ${y+5}l22 9`} />
    </g>)}
  </svg>;
}