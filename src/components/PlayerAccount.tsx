import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { CloudUpload, LogOut } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { addMinedCoins, getAccount } from "@/game/balance.functions";
import { returnPendingNeno, setNeno, takePendingNeno } from "@/game/neno-balance";
import { setAccount } from "@/game/account";
import { Button } from "@/components/ui/button";

const SAVE_EVERY_MS = 5000;

/**
 * The bridge between the shown balance and the player's
 * saved record. Signed out, mining still works and the balance stays on this device;
 * signed in, the saved balance is loaded and mined coins are written back every few
 * seconds through the database's own credit function.
 */
export function PlayerAccount() {
  const [signedIn, setSignedIn] = useState(false);
  const loadAccount = useServerFn(getAccount);
  const credit = useServerFn(addMinedCoins);
  const queryClient = useQueryClient();

  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => { if (alive) setSignedIn(!!data.session); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  // Signed in: start from the saved balance and show the saved name and picture.
  useEffect(() => {
    if (!signedIn) {
      setAccount({ signedIn: false, displayName: null, avatarUrl: null });
      return;
    }
    void loadAccount({})
      .then((a) => {
        setNeno(a.balanceMilli);
        setAccount({ signedIn: true, displayName: a.displayName, avatarUrl: a.avatarUrl });
      })
      .catch(() => toast.error("সেভ করা ব্যালেন্স পড়া যায়নি"));
  }, [signedIn, loadAccount]);

  // Signed in: write everything mined since the last save back to the player's record.
  useEffect(() => {
    if (!signedIn) return;
    const send = () => {
      const all = takePendingNeno();
      if (all <= 0) return;
      // The record accepts at most 1000 per write; the rest waits for the next one.
      const milli = Math.min(all, 1000);
      returnPendingNeno(all - milli);
      void credit({ data: { milli } }).catch(() => returnPendingNeno(milli));
    };
    const id = setInterval(send, SAVE_EVERY_MS);
    document.addEventListener("visibilitychange", send);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", send);
    };
  }, [signedIn, credit]);

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setAccount({ signedIn: false, displayName: null, avatarUrl: null });
  };

  if (signedIn) {
    return (
      <div data-map-control className="account-control pointer-events-auto absolute z-50 flex items-center gap-1 rounded-md border border-border bg-background/95 px-2 py-1 shadow-sm">
        <CloudUpload className="size-4 text-primary" aria-hidden="true" />
        <span className="text-xs font-semibold text-foreground">সেভ হচ্ছে</span>
        <Button variant="ghost" size="icon" className="size-7" aria-label="সাইন আউট" title="সাইন আউট" onClick={() => void signOut()}>
          <LogOut className="size-4" />
        </Button>
      </div>
    );
  }

  // Signed out there is nothing to show: the balance stays on this device.
  return null;
}
