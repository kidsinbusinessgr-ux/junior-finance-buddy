import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// The Junior card holds real pocket money in euros (cents in the database),
// separate from KidsCoins. See migration 20261130160000_card_euros.sql.

const EUR = new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" });

export const formatEur = (cents: number) => EUR.format(cents / 100);

/** "2", "2,5", "2.50" → cents; null when it is not a positive amount. */
export function parseEur(text: string): number | null {
  const t = text.trim().replace(/\s|€/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const cents = Math.round(parseFloat(t) * 100);
  return cents > 0 ? cents : null;
}

export type CardEurRow = {
  id: string;
  kind: "topup" | "payment";
  amount_cents: number;
  description: string;
  emoji: string | null;
  status: "to_buy" | "bought" | null;
  spend_kind: "need" | "want" | null;
  created_at: string;
};

/** The card's euro movements from `since` on (newest last). */
export function useCardEur(childId: string | null, since?: Date) {
  const [rows, setRows] = useState<CardEurRow[] | null>(null);
  const sinceIso = since?.toISOString();
  const load = useCallback(async () => {
    if (!childId) return;
    const { data } = await supabase
      .from("jfb_card_eur" as never)
      .select("id, kind, amount_cents, description, emoji, status, spend_kind, created_at")
      .eq("child_id" as never, childId as never)
      .gte("created_at" as never, (sinceIso ?? "1970-01-01T00:00:00Z") as never)
      .order("created_at" as never, { ascending: true })
      .limit(2000);
    setRows((data as unknown as CardEurRow[]) ?? []);
  }, [childId, sinceIso]);
  useEffect(() => { load(); }, [load]);
  return { rows, reload: load, setRows };
}

/** Card payments (cents) over the last 7 days, for the weekly limit. */
export const weekSpentCents = (rows: CardEurRow[] | null) => {
  const from = Date.now() - 7 * 86400000;
  return (rows ?? [])
    .filter((r) => r.kind === "payment" && new Date(r.created_at).getTime() > from)
    .reduce((a, r) => a - r.amount_cents, 0);
};
