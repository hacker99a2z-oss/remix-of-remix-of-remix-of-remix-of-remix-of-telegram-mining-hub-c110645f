import { useEffect, useState } from "react";
import plank from "@/assets/profile_plank.png.asset.json";
import avatar from "@/assets/avatar_1.png.asset.json";
import { useNenoBalance } from "@/game/neno-balance";
import { useAccount } from "@/game/account";
import neno from "@/assets/neno_balance.png.asset.json";

type TelegramUser = { id: number; first_name: string; last_name?: string };
type TelegramWindow = Window & { Telegram?: { WebApp?: { initDataUnsafe?: { user?: TelegramUser } } } };

// Demo values until the player's real identity and balance exist.
const DEMO_USER: TelegramUser = { id: 583920174, first_name: "Gerard" };

// Display-only client data. Never use initDataUnsafe for authorization or payouts.
export function TelegramProfile() {
  const [user, setUser] = useState<TelegramUser>(DEMO_USER);
  useEffect(() => {
    const u = (window as TelegramWindow).Telegram?.WebApp?.initDataUnsafe?.user;
    if (u) setUser(u);
  }, []);
  const balance = useNenoBalance();
  const account = useAccount();
  // A signed-in player's saved name wins over the demo/Telegram one.
  const name = (account.signedIn && account.displayName) || [user.first_name, user.last_name].filter(Boolean).join(" ");
  return (
    <>
      <section aria-label="Telegram profile" data-testid="telegram-profile" className="telegram-profile pointer-events-none absolute z-50 [container-type:inline-size]">
        <img src={plank.url} alt="" draggable={false} className="absolute inset-0 size-full" />
        {/* The player's saved picture when there is one, the demo avatar otherwise. */}
        <img src={account.avatarUrl ?? avatar.url} alt="" draggable={false} className="absolute rounded-full object-cover" style={{ left: "7.4%", top: "11%", width: "20.8%", aspectRatio: "1" }} />
        <div className="hud-text absolute flex flex-col justify-center" style={{ left: "35%", right: "12%", top: "12%", bottom: "12%" }}>
          <p className="truncate font-extrabold leading-tight" style={{ fontSize: "8.5cqw" }} title={name}>{name}</p>
          <p className="truncate font-extrabold leading-tight tabular-nums" style={{ fontSize: "6.4cqw" }}>ID: {user.id}</p>
        </div>
      </section>
      <section aria-label="Neno Token balance" data-testid="neno-balance" className="neno-balance pointer-events-none absolute z-50 [container-type:inline-size]">
        <img src={neno.url} alt="" draggable={false} className="absolute inset-0 size-full" />
        <span className="neno-balance-value hud-text absolute flex items-center justify-center font-extrabold tabular-nums">
          {balance.toFixed(3)}
        </span>
      </section>
    </>
  );
}
