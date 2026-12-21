import { useState } from "react";
import board from "@/assets/refer-board-wide.png.asset.json";
import copyBtn from "@/assets/refer_copy_button.png.asset.json";
import telegramBtn from "@/assets/refer_telegram_button.png.asset.json";
import { DEMO_REFERRALS as REFERRALS } from "@/game/demo-referrals";
import { REFERRAL_MINED_GOAL } from "@/game/task-rules";
import pickaxe from "@/assets/pickaxe_clear.png.asset.json";

// Refer page: the whole Refer & Earn picture (forest extended on both sides), unblurred.
// It is sized by height so the title always shows, and the "Your Referral" box's bottom
// wood edge (row 1228 of 1370) is pinned to the top of the tab row (12px gap + 76px tabs).
// Wider screens grow it to full width; narrower ones only trim forest at the sides.
// Overlays are placed in board-pixel percentages so they stay on the painted boxes.
const W = 1148, H = 1370, BOX_END = 1228 / H;
const BOARD_W = `max(100cqw, calc(100cqh / ${BOX_END.toFixed(5)} * ${W} / ${H}))`;
const pct = (x: number, y: number, w: number, h: number) => ({
  left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%`,
});

// Placeholder data until referrals are real.
const REFERRAL_LINK = "https://t.me/gramminer?ref=Gerard";
// Placeholder data until referrals are real. Everyone is listed, oldest first,
// so the panel scrolls down through the whole list.

export function ReferPage() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(REFERRAL_LINK); } catch {
      const t = document.createElement("textarea"); t.value = REFERRAL_LINK; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };
  const share = () => {
    const url = `https://t.me/share/url?url=${encodeURIComponent(REFERRAL_LINK)}&text=${encodeURIComponent("Join me and mine coins!")}`;
    const tg = (window as unknown as { Telegram?: { WebApp?: { openTelegramLink?: (u: string) => void } } }).Telegram?.WebApp;
    if (tg?.openTelegramLink) tg.openTelegramLink(url); else window.open(url, "_blank");
  };
  return (
    <div data-map-control data-testid="refer-page" className="absolute inset-0 z-40 overflow-hidden bg-[#8fd0f5]">
      <div className="absolute inset-x-0 top-0 [container-type:size]" style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 88px)" }}>
        {/* Flipped copy continues the board's ground to the screen edge on short screens. */}
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-1/2"
          style={{ width: BOARD_W, transform: `translate(-50%, calc(${(2 - BOX_END).toFixed(5)} * 100% - 1px))` }}
        >
          <img src={board.url} alt="" draggable={false} className="block w-full max-w-none" style={{ transform: "scaleY(-1)" }} />
        </div>
        <div
          className="absolute bottom-0 left-1/2 [container-type:inline-size]"
          style={{ width: BOARD_W, transform: `translate(-50%, ${((1 - BOX_END) * 100).toFixed(3)}%)` }}
        >
          <img src={board.url} alt="Refer & Earn" draggable={false} className="block w-full max-w-none" />

          {/* Your Referral Link: link text on the left, Copy button on the right inside the box */}
          <div className="absolute flex items-center gap-[1cqw] pl-[2.4cqw] pr-[0.8cqw]" style={pct(250, 332, 662, 86)}>
            <span data-testid="refer-link" className="min-w-0 flex-1 truncate font-bold text-[var(--refer-ink)]" style={{ fontSize: "2.6cqw" }}>
              {REFERRAL_LINK}
            </span>
            <button type="button" onClick={copy} aria-label="Copy referral link" className="relative h-[82%] shrink-0 transition-transform active:scale-95">
              <img src={copyBtn.url} alt="" draggable={false} className="h-full w-auto rounded-[1.6cqw]" />
              {copied && (
                <span className="absolute -top-[4.5cqw] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--refer-ink)] px-[1.5cqw] py-[0.4cqw] font-bold text-[var(--refer-field)]" style={{ fontSize: "2.2cqw" }}>
                  Copied!
                </span>
              )}
            </button>
          </div>

          {/* Share on Telegram */}
          <button
            type="button"
            onClick={share}
            aria-label="Share on Telegram"
            className="absolute flex items-center justify-center transition-transform active:scale-95"
            style={pct(330, 432, 490, 90)}
          >
            <img src={telegramBtn.url} alt="" draggable={false} className="h-full w-auto rounded-[4cqw]" />
          </button>

          {/* Your Referral list: everyone, scrolled down inside the cream panel.
              avatar · name · pickaxe + mining progress (fixed column) */}
          <ul
            className="absolute flex flex-col justify-start gap-[1cqw] overflow-y-auto overscroll-contain px-[2.5cqw] py-[2cqw] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={pct(228, 936, 696, 262)}
          >
            {REFERRALS.map((r) => (
              <li key={r.name} className="flex items-center gap-[2cqw]" style={{ height: "6.4cqw" }}>
                <img src={r.avatar} alt="" draggable={false} className="h-full w-auto shrink-0 rounded-full" />
                <span className="min-w-0 flex-1 truncate font-extrabold text-[var(--refer-ink)]" style={{ fontSize: "3.2cqw" }}>{r.name}</span>
                <div className="flex shrink-0 items-center gap-[1cqw]" style={{ width: "19cqw" }}>
                  <img src={pickaxe.url} alt="" draggable={false} className="h-[4.6cqw] w-auto shrink-0" />
                  <MiningBar mined={r.mined} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// Mining bar as in the design: brown track, blue fill while mining, green when the
// friend reaches the goal, with the Neno count under it and Claim above it when full.
const GOAL = REFERRAL_MINED_GOAL;
function MiningBar({ mined }: { mined: number }) {
  const full = mined >= GOAL;
  const pctDone = Math.min(100, (mined / GOAL) * 100);
  const fill = full ? "var(--refer-fill)" : "var(--refer-blue)";
  const glow = full ? "var(--refer-fill-glow)" : "var(--refer-blue-glow)";
  return (
    <div className="relative h-[3.4cqw] flex-1 overflow-hidden rounded-full bg-[var(--refer-track)]" style={{ boxShadow: "inset 0 0 0 1px var(--refer-track-edge)" }}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pctDone}%`, backgroundImage: `linear-gradient(180deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.15) 45%, rgba(255,255,255,0) 50%), linear-gradient(180deg, ${fill}, ${glow})` }} />
      {full ? (
        <button type="button" className="absolute inset-0 flex items-center justify-center font-extrabold leading-none text-[var(--refer-field)] active:scale-95" style={{ fontSize: "2.2cqw", textShadow: "0 1px 0 var(--refer-bar-edge)" }}>
          Claim
        </button>
      ) : (
        <span className="absolute inset-0 flex items-center justify-center font-extrabold leading-none text-[var(--refer-field)]" style={{ fontSize: "2cqw", textShadow: "0 1px 1px var(--refer-ink)" }}>
          {mined.toFixed(3)}
        </span>
      )}
    </div>
  );
}
