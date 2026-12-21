import { useState } from "react";
import { TabButton } from "./TabButton";

type TabId = "refer" | "home" | "task" | "withdraw";

// The bottom tab bar: one row, four tabs, evenly spread with equal distance from
// both screen edges. The wrapper ignores pointer events so the map keeps panning
// around the buttons; only the buttons themselves take gestures.
export type { TabId };
export function TabBar({ onTabChange }: { onTabChange?: (tab: TabId) => void }) {
  const [selected, setSelected] = useState<TabId>("home");

  const pick = (tab: TabId) => {
    setSelected(tab);
    onTabChange?.(tab);
  };

  return (
    <div
      data-testid="tab-bar"
      className="pointer-events-none absolute inset-x-0 z-50 grid grid-cols-4 gap-2 px-2"
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)" }}
    >
      <TabButton label="Refer" active={selected === "refer"} onClick={() => pick("refer")}>
        <svg viewBox="0 0 48 44" className="h-9 w-9 drop-shadow-[0_2px_0_rgba(0,0,0,.25)]" aria-hidden>
          <path d="M24 12c-3-1-7-2.5-7-5.5 0-2.2 2.4-3.2 4.3-1.6 1.9 1.6 2.7 4.4 2.7 7.1z" fill="#e8463a" stroke="#8e1f17" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M24 12c3-1 7-2.5 7-5.5 0-2.2-2.4-3.2-4.3-1.6-1.9 1.6-2.7 4.4-2.7 7.1z" fill="#e8463a" stroke="#8e1f17" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="6.5" y="11.5" width="35" height="9.5" rx="2" fill="#e8463a" stroke="#8e1f17" strokeWidth="2" />
          <path d="M9.5 21h29v19h-29z" fill="#fff4dc" stroke="#7a4a24" strokeWidth="2" strokeLinejoin="round" />
          <rect x="20.5" y="11.5" width="7" height="28.5" fill="#ffc81f" stroke="#b86a00" strokeWidth="1.5" />
        </svg>
      </TabButton>

      <TabButton label="Home" active={selected === "home"} onClick={() => pick("home")}>
        <svg viewBox="0 0 48 44" className="h-9 w-9 drop-shadow-[0_2px_0_rgba(0,0,0,.25)]" aria-hidden>
          <path d="M6 22 24 6l18 16" fill="none" stroke="#8e1f17" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6 22 24 6l18 16" fill="none" stroke="#e8463a" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="34" y="7" width="5" height="9" rx="1" fill="#8e1f17" />
          <path d="M11 21 24 10l13 11v18H11z" fill="#fff4dc" stroke="#7a4a24" strokeWidth="2" strokeLinejoin="round" />
          <rect x="20" y="26" width="8" height="13" rx="1.5" fill="#a8622c" stroke="#6b3a17" strokeWidth="1.5" />
          <rect x="13.5" y="24" width="5" height="5" rx="1" fill="#6ec3ff" stroke="#7a4a24" strokeWidth="1.2" />
          <rect x="29.5" y="24" width="5" height="5" rx="1" fill="#6ec3ff" stroke="#7a4a24" strokeWidth="1.2" />
        </svg>
      </TabButton>

      <TabButton label="Task" active={selected === "task"} onClick={() => pick("task")}>
        <svg viewBox="0 0 48 44" className="h-9 w-9 drop-shadow-[0_2px_0_rgba(0,0,0,.25)]" aria-hidden>
          <rect x="9" y="8" width="30" height="32" rx="3" fill="#fff4dc" stroke="#7a4a24" strokeWidth="2" strokeLinejoin="round" />
          <rect x="17" y="4.5" width="14" height="8" rx="2.5" fill="#e8463a" stroke="#8e1f17" strokeWidth="1.8" />
          <path d="M14.5 18h9M14.5 25h9M14.5 32h6" fill="none" stroke="#7a4a24" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M28 24.5l3.5 3.5 6-7" fill="none" stroke="#2f9e44" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </TabButton>

      <TabButton label="Withdraw" active={selected === "withdraw"} onClick={() => pick("withdraw")}>
        <svg viewBox="0 0 48 44" className="h-9 w-9 drop-shadow-[0_2px_0_rgba(0,0,0,.25)]" aria-hidden>
          <rect x="4.5" y="12" width="39" height="23" rx="3" fill="#fff4dc" stroke="#7a4a24" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="24" cy="23.5" r="7.5" fill="#ffc81f" stroke="#b86a00" strokeWidth="1.8" />
          <path d="M20.5 20.5h7M20.5 24h7M24 18.5v9.5" fill="none" stroke="#b86a00" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M9 16.5h4M35 28.5h4" fill="none" stroke="#7a4a24" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M24 33v7m0 0 3.5-4M24 40l-3.5-4" fill="none" stroke="#e8463a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </TabButton>
    </div>
  );
}
