import { useRef, type RefObject } from 'react';
import { stickInput, STICK_RADIUS, type MoveInput } from '@/game/sim/player';

export function PlayerJoystick({ input, horizontal = false }: { input: RefObject<MoveInput>; horizontal?: boolean }) {
  const read = (dx: number, dy: number) => { const v = stickInput(dx, horizontal ? 0 : dy); return horizontal ? { x: v.x, y: 0 } : v; };
  const knob = useRef<HTMLSpanElement>(null);
  const pointer = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const reset = () => {
    pointer.current = null;
    input.current = { x: 0, y: 0 };
    if (knob.current) knob.current.style.transform = 'translate(0px, 0px)';
  };
  return (
    <div
      className="player-joystick"
      data-map-control
      role="application"
      aria-label="Character movement joystick"
      onPointerDown={(event) => {
        if (pointer.current !== null) return;
        event.preventDefault();
        event.stopPropagation();
        pointer.current = event.pointerId;
        const rect = event.currentTarget.getBoundingClientRect();
        origin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        event.currentTarget.setPointerCapture(event.pointerId);
        input.current = read(event.clientX - origin.current.x, event.clientY - origin.current.y);
        if (knob.current) knob.current.style.transform = `translate(${input.current.x * STICK_RADIUS}px, ${input.current.y * STICK_RADIUS}px)`;
      }}
      onPointerMove={(event) => {
        if (event.pointerId !== pointer.current) return;
        event.stopPropagation();
        input.current = read(event.clientX - origin.current.x, event.clientY - origin.current.y);
        if (knob.current) knob.current.style.transform = `translate(${input.current.x * STICK_RADIUS}px, ${input.current.y * STICK_RADIUS}px)`;
      }}
      onPointerUp={(event) => { if (event.pointerId === pointer.current) reset(); }}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
    >
      {!horizontal && <span className="joystick-direction joystick-up" aria-hidden="true">⌃</span>}
      {!horizontal && <span className="joystick-direction joystick-down" aria-hidden="true">⌄</span>}
      <span className="joystick-direction joystick-left" aria-hidden="true">‹</span>
      <span className="joystick-direction joystick-right" aria-hidden="true">›</span>
      <span ref={knob} className="joystick-knob" aria-hidden="true"><span /></span>
    </div>
  );
}