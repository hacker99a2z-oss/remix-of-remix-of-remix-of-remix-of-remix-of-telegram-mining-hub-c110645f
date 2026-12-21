import type { ReactNode } from "react";

// Shared bottom-tab shell for the game's tabs: yellow when selected, blue otherwise.
// Only the button itself takes pointer events, so the map keeps panning around it.
export function TabButton({
  label,
  active = true,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick?: (() => void) | undefined;
  children: ReactNode;
}) {
  const skin = active
    ? "border-[#b86a00] bg-linear-to-b from-[#ffe36b] via-[#ffc81f] to-[#f59d00] text-[#5a2a00] shadow-[0_5px_0_#a85a00,0_8px_16px_rgba(0,0,0,.35)]"
    : "border-[#173c8f] bg-linear-to-b from-[#5aa8ff] via-[#2f7cf0] to-[#1d4fc2] text-white shadow-[0_5px_0_#16337d,0_8px_16px_rgba(0,0,0,.35)]";
  return (
    <button
      type="button"
      data-map-control
      aria-label={label}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`pointer-events-auto flex h-[76px] w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border-[3px] transition-transform active:translate-y-1 ${skin}`}
    >
      {children}
      <span className="text-[15px] leading-none font-extrabold tracking-wide [text-shadow:0_1px_0_rgba(255,255,255,.4)]">{label}</span>
    </button>
  );
}
