import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Mining credit goes through the database's own add_mined() function: it can only
 * ever raise the caller's own balance, and it refuses an absurd single amount.
 */
export const addMinedCoins = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { milli: number }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("add_mined", { _milli: data.milli });
    if (error) throw error;
    return { ok: true as const };
  });

/** The signed-in player's saved balance plus the name and picture the profile plank shows. */
export const getAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: balance, error: balanceError } = await context.supabase
      .from("player_balances")
      .select("balance_milli, mined_milli")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (balanceError) throw balanceError;

    const { data: profile, error: profileError } = await context.supabase
      .from("profiles")
      .select("display_name, avatar_url")
      .eq("id", context.userId)
      .maybeSingle();
    if (profileError) throw profileError;

    return {
      balanceMilli: Number(balance?.balance_milli ?? 0),
      minedMilli: Number(balance?.mined_milli ?? 0),
      displayName: profile?.display_name ?? null,
      avatarUrl: profile?.avatar_url ?? null,
    };
  });
