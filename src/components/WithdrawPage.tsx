import bg from "@/assets/withdraw-bg.png.asset.json";
import banner from "@/assets/withdrawal-history-ribbon.png.asset.json";
import calendar from "@/assets/history-calendar.png.asset.json";
import { useState } from "react";
import nenoLogo from "@/assets/neno-token-round.png.asset.json";
import arrow from "@/assets/exchange-arrow.png.asset.json";
import usdtLogo from "@/assets/withdraw-usdt-logo.png.asset.json";
import { useNenoBalance } from "@/game/neno-balance";
import { nenoToUsdt } from "@/game/exchange";
import { addUsdt, canWithdraw, useUsdtBalance } from "@/game/usdt-balance";

const greenBtn = "w-full rounded-full border-2 border-[#1f7a12] bg-linear-to-b from-[#7ee04a] via-[#3fb51f] to-[#24901a] py-1.5 text-[clamp(14px,4.6vw,22px)] font-extrabold text-white shadow-[inset_0_2px_0_rgba(255,255,255,.5),0_3px_0_#1a6a10] [text-shadow:0_2px_0_#1a6a10] transition-transform duration-75 active:translate-y-[3px] active:scale-95 active:shadow-[inset_0_2px_4px_rgba(0,0,0,.3)]";
const blueBtn = "shrink-0 rounded-full border-2 border-[#0b4fb3] bg-linear-to-b from-[#6cc2ff] via-[#2a8cf5] to-[#1565d8] px-2 py-1 text-[clamp(10px,3vw,15px)] font-extrabold text-white shadow-[inset_0_2px_0_rgba(255,255,255,.5),0_3px_0_#0b4fb3] [text-shadow:0_1px_0_#0b4fb3] transition-transform duration-75 active:translate-y-[3px] active:scale-95 active:shadow-[inset_0_2px_4px_rgba(0,0,0,.3)]";
const field = "w-full min-w-0 rounded-xl border-[3px] border-[#e0a92a] bg-linear-to-b from-[#fff8e1] to-white px-2 py-1.5 text-sm font-extrabold text-[#3a2a00] shadow-[inset_0_2px_4px_rgba(0,0,0,.18),0_0_0_1px_#a8740f] outline-hidden placeholder:text-[#9a9a9a] focus:border-[#3fb51f]";

function WithdrawCard() {
  const balance = useNenoBalance();
  return (
    <div data-testid="withdraw-card-left" className={`${card} flex flex-col justify-between gap-2 p-1.5`}>
      <div className="flex items-center gap-1">
        <img src={nenoLogo.url} alt="Neno Token" draggable={false} className="size-7 shrink-0 object-contain" />
        <span className="min-w-0 flex-1 truncate rounded-lg border-2 border-[#a8740f] bg-linear-to-b from-[#5a3a12] to-[#3a2406] px-1 py-1 text-center text-[clamp(10px,3vw,15px)] font-extrabold tabular-nums text-[#ffd84a] shadow-[inset_0_2px_3px_rgba(0,0,0,.4)]">{balance.toFixed(3)}</span>
        <button type="button" className={blueBtn}>Connect</button>
      </div>
      <div className="relative">
        <input inputMode="decimal" placeholder="Enter Amount" className={`${field} pr-8`} />
        <img src={nenoLogo.url} alt="" draggable={false} className="pointer-events-none absolute top-1/2 right-1.5 size-6 -translate-y-1/2 object-contain" />
      </div>
      <button type="button" className={greenBtn}>Coming Soon</button>
    </div>
  );
}

function ExchangeCard() {
  const [neno, setNeno] = useState("");
  const usdt = nenoToUsdt(neno);
  return (
    <div data-testid="withdraw-card-right" className={`${card} flex flex-col justify-between gap-1 p-1.5`}>
      <div className="flex items-start justify-between gap-1">
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <img src={nenoLogo.url} alt="Neno Token" draggable={false} className="size-10 object-contain" />
          <input inputMode="decimal" value={neno} onChange={(e) => setNeno(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="1" aria-label="Neno amount" className={`${field} px-1 py-1 text-center`} />
        </div>
        {/* The arrow sits in the gap between the two amount boxes: 40px of logo +
            gap above it puts its centre on the amount boxes' top edge. */}
        <img src={arrow.url} alt="" aria-hidden draggable={false} className="mt-[34px] w-8 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <div className="relative">
            <img src={usdtLogo.url} alt="USDT" draggable={false} className="size-10 object-contain" />
            <span aria-label="BEP20" className="absolute -top-1 -right-3 rounded-full border border-[#8a6a00] bg-[#f3ba2f] px-1 text-[8px] leading-tight font-extrabold text-[#2b2100]">BEP20</span>
          </div>
          <input readOnly value={usdt} placeholder="0.01" aria-label="USDT amount" className={`${field} px-1 py-1 text-center`} />
        </div>
      </div>
      <p className="whitespace-nowrap text-center text-[clamp(9px,2.7vw,13px)] font-bold leading-tight text-[#333]">Exchange Neno Token to USDT</p>
      <button type="button" className={greenBtn} onClick={() => { if (usdt) { addUsdt(Number(usdt)); setNeno(""); } }}>Exchange</button>
    </div>
  );
}

function UsdtWithdrawCard() {
  const usdt = useUsdtBalance();
  const [amount, setAmount] = useState("");
  const ok = canWithdraw(amount);
  const low = amount.trim() !== "" && !ok;
  return (
    <div data-testid="withdraw-card-wide" className={`flex h-full min-w-0 flex-1 flex-col justify-center gap-2 p-2 ${card}`}>
      <div className="flex items-center gap-2">
        <div className="relative shrink-0">
          <img src={usdtLogo.url} alt="USDT" draggable={false} className="size-10 object-contain" />
          <span aria-label="BEP20" className="absolute -top-1 -right-3 rounded-full border border-[#8a6a00] bg-[#f3ba2f] px-1 text-[8px] leading-tight font-extrabold text-[#2b2100]">BEP20</span>
        </div>
        <span data-testid="usdt-balance" className="ml-2 min-w-0 flex-1 truncate rounded-lg border-2 border-[#a8740f] bg-linear-to-b from-[#5a3a12] to-[#3a2406] px-2 py-1.5 text-center text-[clamp(12px,3.6vw,17px)] font-extrabold tabular-nums text-[#ffd84a] shadow-[inset_0_2px_3px_rgba(0,0,0,.4)]">{usdt.toFixed(3)}</span>
        <button type="button" className={blueBtn}>Connect</button>
      </div>
      <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="Minimum 0.02" aria-label="USDT withdraw amount" className={`${field} mx-auto w-[9.5rem]! px-2 text-right ${low ? "text-red-600" : ""}`} />
      <button type="button" disabled={!ok} className={`${greenBtn} disabled:opacity-50`}>Withdraw</button>
    </div>
  );
}

// Demo rows until real withdrawals are stored.
const HISTORY = [
  { date: "Nov 26, 2026", time: "11:20 AM", amount: 50 },
  { date: "Nov 25, 2026", time: "08:45 PM", amount: 25 },
  { date: "Nov 24, 2026", time: "06:10 PM", amount: 10 },
  { date: "Nov 23, 2026", time: "09:33 AM", amount: 100 },
  { date: "Nov 22, 2026", time: "07:15 PM", amount: 30 },
  { date: "Nov 21, 2026", time: "03:05 PM", amount: 15 },
];

// Withdraw page layout: two side-by-side cards at the top, a full-width box the same
// height under them, and a history card filling the rest above the tab row.
// Cards are empty for now; their contents come later.
const card = "rounded-[22px] border-[5px] border-[var(--withdraw-rim)] bg-[var(--withdraw-card)] shadow-[0_0_0_2px_var(--withdraw-rim-edge),0_4px_10px_rgba(0,0,0,.25)]";

export function WithdrawPage() {
  return (
    <div data-map-control data-testid="withdraw-page" className="absolute inset-0 z-40 overflow-hidden">
      <img src={bg.url} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-x-3 top-3 flex flex-col gap-3" style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 100px)" }}>
        {/* The two top cards are shorter than before and pushed down by the same
            amount, so their bottom edge (and everything under it) stays exactly
            where it was while the background shows through above them. */}
        <div className="mt-[26px] grid h-[178px] shrink-0 grid-cols-2 gap-3">
          <WithdrawCard />
          <ExchangeCard />
        </div>
        <div className="flex h-[160px] shrink-0 items-center gap-1">
          <Vine />
          <UsdtWithdrawCard />
          <Vine flip />
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <img src={banner.url} alt="Withdrawal History" draggable={false} className="relative z-10 mx-auto block w-[96%] shrink-0" />
          {/* The ribbon overlaps the card's top edge, as in the design. */}
          <div data-testid="withdraw-history" className={`-mt-[7%] flex min-h-0 flex-1 flex-col overflow-hidden pt-[7%] ${card}`}>
            {/* Four rows fit at once; the rest scroll. */}
            <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
              {HISTORY.map((h) => (
                <li key={h.date} className="mt-1.5 grid h-[calc((100%-0.375rem*4)/4)] min-h-11 grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-1.5 rounded-xl border border-[#e3c77a] bg-linear-to-b from-[#fffbe9] to-[#f5e4ae] px-2 shadow-[inset_0_-2px_0_rgba(168,116,15,.35)]">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <img src={calendar.url} alt="" draggable={false} className="size-5 shrink-0 object-contain" />
                    <span className="shrink-0 text-[clamp(8px,2.4vw,11px)] leading-none font-bold tracking-tight whitespace-nowrap text-[#5a2a0a]">{h.date}<span className="mx-[2px]">•</span>{h.time} UTC</span>
                    {/* The date ends and an upright line stands right after it. */}
                    <span className="h-6 w-0.5 shrink-0 rounded-full bg-[#e0a92a]" />
                  </span>
                  <span className="flex shrink-0 items-baseline gap-0.5 text-[clamp(10px,2.8vw,13px)] leading-none font-extrabold whitespace-nowrap text-[#1565d8]"><span>{h.amount}</span><span className="text-[0.85em] font-bold">USDT</span></span>
                  {/* The rest of the row stays empty up to the status slot. */}
                  <span aria-hidden />
                  {/* Status slot (Paid / Pending / Processing) left empty for now. */}
                  <span data-testid="history-status" className="w-[clamp(64px,20vw,96px)]" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

// Side decoration for the middle box: a curling vine with leaves and small flowers.
const LEAVES: [number, number, number][] = [[30, 22, -40], [14, 44, 35], [32, 68, -30], [12, 92, 40], [30, 116, -35], [16, 138, 30]];
const FLOWERS: [number, number, string][] = [[20, 10, "#ff7eb6"], [26, 56, "#fff3a8"], [16, 80, "#ff9ccf"], [26, 104, "#ff7eb6"], [20, 150, "#fff3a8"]];
function Vine({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 44 160" aria-hidden className="h-[96%] w-14 shrink-0 drop-shadow-[0_2px_2px_rgba(0,0,0,.25)]" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M22 4c14 16-12 26 0 44s-12 26 0 44-12 26 0 44 6 18 0 22" fill="none" stroke="#3f7d22" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 30c6 2 8 6 6 10M20 78c-6 2-8 6-6 10M22 124c6 2 8 6 6 10" fill="none" stroke="#5a9e2f" strokeWidth="1.6" strokeLinecap="round" />
      {LEAVES.map(([x, y, r]) => (
        <path key={`${x}-${y}`} d="M0 0c6-7 15-7 18 0-6 7-15 7-18 0z" transform={`translate(${x - 9} ${y}) rotate(${r} 9 0)`} fill="#6cc544" stroke="#2f6e1c" strokeWidth="1.2" />
      ))}
      {FLOWERS.map(([x, y, c]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-4" rx="3" ry="4.2" fill={c} stroke="#c2477f" strokeWidth=".8" transform={`rotate(${a})`} />)}
          <circle r="2.4" fill="#ffc81f" stroke="#b86a00" strokeWidth=".8" />
        </g>
      ))}
    </svg>
  );
}
