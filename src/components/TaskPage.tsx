import bg from "@/assets/task-border-restored.png.asset.json";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import channel from "@/assets/task-neno-official-channel.png.asset.json";
import group from "@/assets/task-neno-official-group.png.asset.json";
import payment from "@/assets/task-neno-payment-proof.png.asset.json";
import people from "@/assets/task-people.png.asset.json";
import blue from "@/assets/task-button-blue.png.asset.json";
import green from "@/assets/task-button-green.png.asset.json";
import token from "@/assets/task-token.png.asset.json";
import { DEMO_REFERRALS } from "@/game/demo-referrals";
import { CHANNEL_REWARD_COINS, qualifyingReferrals, REFERRAL_MILESTONES, canClaimMilestone } from "@/game/task-rules";

// Task page: the "Perform Task and Earn" picture with the marked boxes emptied out,
// so the three task rows and the reward rows sit on clean cream cards.
// The picture is 941x1490 (its own bottom tab bar was cropped off); it is scaled to
// cover the area above the app's tab row, and a flipped copy continues the ground
// behind the tabs so the page never ends on a hard edge.
const W = 941;
const H = 1490;
const BG_W = `max(100cqw, calc(100cqh * ${W} / ${H}))`;
const tasks = [
  { name: "Join Our Channel", message: "Get the latest updates", icon: channel.url, url: "https://t.me/telegram" },
  { name: "Join Our Group", message: "Be part of our community", icon: group.url, url: "https://t.me/telegram" },
  { name: "Payment Proof", message: "See payment updates", icon: payment.url, url: "https://t.me/telegram" },
];
const position = (x: number, y: number, w: number, h: number) => ({ left: `${x / W * 100}%`, top: `${y / H * 100}%`, width: `${w / W * 100}%`, height: `${h / H * 100}%` });
type TelegramWindow = Window & { Telegram?: { WebApp?: { openTelegramLink?: (url: string) => void } } };

export function TaskPage() {
  const [pending, setPending] = useState<number | null>(null);
  const [ready, setReady] = useState<readonly number[]>([]);
  const [notice, setNotice] = useState("");
  const count = qualifyingReferrals(DEMO_REFERRALS);
  useEffect(() => {
    const returned = () => {
      if (pending === null || document.visibilityState === "hidden") return;
      setReady((old) => old.includes(pending) ? old : [...old, pending]);
      setPending(null);
    };
    window.addEventListener("focus", returned);
    document.addEventListener("visibilitychange", returned);
    return () => { window.removeEventListener("focus", returned); document.removeEventListener("visibilitychange", returned); };
  }, [pending]);
  const act = (index: number) => {
    if (ready.includes(index)) {
      // Random demo destinations cannot prove membership or authorize real coins.
      setReady((old) => old.filter((i) => i !== index));
      setNotice("Demo task — membership verification is not connected.");
      return;
    }
    const task = tasks[index];
    if (!task) return;
    setNotice(""); setPending(index);
    const telegram = (window as TelegramWindow).Telegram?.WebApp;
    if (telegram?.openTelegramLink) telegram.openTelegramLink(task.url);
    else window.open(task.url, "_blank", "noopener,noreferrer");
  };
  return (
    <div data-map-control data-testid="task-page" className="task-page absolute inset-0 z-40 overflow-hidden">
      <div
        className="absolute inset-x-0 top-0 [container-type:size]"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 88px)" }}
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2 [container-type:inline-size]" style={{ width: BG_W }}>
          <img src={bg.url} alt="Perform Task and Earn" draggable={false} className="block w-full max-w-none" />
          {tasks.map((task, index) => <div key={index} className="task-row absolute flex items-center" style={position(115, 309 + index * 130, 715, 111)}>
            <img src={task.icon} alt="" className="task-logo shrink-0 rounded-full" draggable={false} />
            <div className="min-w-0 flex-1">
              <p className="task-name truncate">{task.name}</p>
              <p className="task-message truncate">{task.message}</p>
            </div>
            <Button variant="ghost" className="task-action relative shrink-0" aria-label={`${ready.includes(index) ? "Claim" : "Join"} task ${index + 1}`} onClick={() => act(index)}>
              <img src={ready.includes(index) ? green.url : blue.url} alt="" className="absolute inset-0 size-full" draggable={false} />
              <span className="task-button-label relative">{ready.includes(index) ? <>Claim {CHANNEL_REWARD_COINS}<small>coins</small></> : "Join"}</span>
            </Button>
          </div>)}
          <div aria-label="Referral reward tasks" tabIndex={0} className="task-milestone-list absolute" style={position(116, 858, 708, 312)}>
            {REFERRAL_MILESTONES.map(({ goal, reward }) => <div className="task-milestone flex items-center" key={goal}>
              <img src={people.url} alt="" className="task-referral-logo shrink-0" draggable={false} />
              <span className="task-count flex-1 tabular-nums">{Math.min(count, goal)}/{goal}</span>
              <ArrowRight className="task-arrow shrink-0" aria-hidden />
              <Button variant="ghost" disabled={!canClaimMilestone(count, goal)} className="task-reward relative shrink-0" onClick={() => setNotice("Demo referrals — real rewards are not connected.")}>
                <img src={green.url} alt="" draggable={false} className="absolute inset-0 size-full" />
                <span className="task-button-label relative">Claim {reward}</span>
                <img src={token.url} alt="Neno Token" draggable={false} className="task-token relative" />
              </Button>
            </div>)}
          </div>
          {notice && <p role="status" className="task-notice absolute" style={position(118, 1220, 704, 80)}>{notice}</p>}
          <img
            src={bg.url}
            alt=""
            aria-hidden
            draggable={false}
            className="absolute top-full block w-full max-w-none"
            style={{ transform: "scaleY(-1)" }}
          />
        </div>
      </div>
    </div>
  );
}
