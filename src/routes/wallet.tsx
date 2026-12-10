import { useState, useEffect } from "react";
import { ChildNav } from "@/components/child-nav";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BookOpen, Coins, Loader2, Star, TrendingUp } from "lucide-react";
import { KibCard } from "@/components/kib-card";
import { MonthlyStatement } from "@/components/monthly-statement";
import { supabase } from "@/integrations/supabase/client";
import { useChild, useTransactions } from "@/hooks/useJFB";

export const Route = createFileRoute("/wallet")({
  head: () => ({
    meta: [
      { title: "KidsCoins – Kids in Business" },
      { name: "description", content: "Τα KidsCoins σου: τα νομίσματα του παιχνιδιού" },
    ],
  }),
  component: WalletPage,
});

type Tab = "history" | "statement";

function txIcon(type: string) {
  if (type === "lesson") return { Icon: BookOpen, color: "bg-[oklch(0.88_0.1_292)]" };
  if (type === "investment") return { Icon: TrendingUp, color: "bg-[oklch(0.76_0.15_173)]" };
  if (type === "dividend") return { Icon: Coins, color: "bg-[oklch(0.89_0.11_51)]" };
  return { Icon: Star, color: "bg-secondary" };
}

function relativeDate(iso: string) {
  const d = new Date(iso);
  const diffDays = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (diffDays === 0) return "Σήμερα";
  if (diffDays === 1) return "Χθες";
  if (diffDays < 7) return `${diffDays} ημέρες πριν`;
  return d.toLocaleDateString("el-GR", { day: "numeric", month: "short" });
}

function WalletPage() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [tab, setTab] = useState<Tab>("history");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        navigate({ to: "/login" });
      } else {
        setUserId(data.user.id);
      }
      setAuthChecked(true);
    });
  }, [navigate]);

  const { child, loading: childLoading } = useChild(userId);
  const { transactions } = useTransactions(child?.id ?? null);

  if (!authChecked || childLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!child) {
    navigate({ to: "/onboarding" });
    return null;
  }

  // Only the game's coins: the old euro card movements stay hidden.
  const coinTx = transactions.filter((t) => t.type !== "card" && t.type !== "parent_load");
  const weekStart = Date.now() - 7 * 86400000;
  const weekTx = coinTx.filter((t) => new Date(t.created_at).getTime() >= weekStart);
  const weekEarned = weekTx.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const weekSpent = weekTx.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0);

  return (
    <div className="min-h-screen bg-background pb-24 text-foreground">
      <section className="bg-[#160B2E] px-5 pb-8 pt-6 text-primary-foreground sm:px-8">
        <div className="mx-auto max-w-xl">
          <Link to="/child-dashboard" className="mb-6 flex items-center gap-2 text-sm font-bold text-[oklch(0.86_0.1_292)]">
            ← Αρχική
          </Link>
          <h1 className="text-3xl font-black">🪙 KidsCoins</h1>
          <p className="mt-2 text-sm text-[oklch(0.92_0.05_292)]">
            Τα νομίσματα του παιχνιδιού. Τα κερδίζεις με τα μαθήματα και τις αποφάσεις σου και τα χρησιμοποιείς για μετοχές και startups.
            Δεν είναι ευρώ και δεν αλλάζουν σε ευρώ.
          </p>
          <div className="mt-5 max-w-sm">
            <KibCard color={child.card_color} pattern={child.card_pattern} name={child.name} coins={child.coins} level={child.level} />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-bold text-[oklch(0.86_0.1_292)]">
              {weekEarned > 0 && <p>+{weekEarned} 🪙 αυτή την εβδομάδα</p>}
              {weekSpent < 0 && <p className="mt-1 text-[oklch(0.76_0.15_292)]">{weekSpent} 🪙 σε επενδύσεις</p>}
              {weekEarned === 0 && weekSpent === 0 && <p className="text-[oklch(0.76_0.15_292)]">Καμία κίνηση αυτή την εβδομάδα</p>}
            </div>
            <Link to="/spend" hash="card" className="rounded-full bg-white/15 px-4 py-2 text-sm font-bold text-white hover:bg-white/25">
              Άλλαξε σχέδιο κάρτας
            </Link>
          </div>
          <Link to="/money" className="mt-4 block rounded-2xl bg-white/15 px-4 py-3 text-sm font-bold text-white hover:bg-white/25">
            📒 Τα πραγματικά σου χρήματα, σε ευρώ, τα γράφεις στο «Τα χρήματά μου» →
          </Link>
        </div>
      </section>

      <div className="sticky top-0 z-20 bg-background px-5 pt-4 sm:px-8">
        <div className="mx-auto max-w-xl">
          <div className="flex rounded-xl bg-secondary p-1">
            {(["history", "statement"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 rounded-lg py-2 text-sm font-black transition-colors ${tab === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
              >
                {t === "history" ? "Ιστορικό" : "Μήνας"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-xl px-5 pt-4 sm:px-8">
        {tab === "history" &&
          (coinTx.length === 0 ? (
            <div className="rounded-2xl bg-card p-8 text-center ring-1 ring-border">
              <p className="mb-3 text-4xl">🪙</p>
              <p className="font-black text-foreground">Καμία κίνηση ακόμα</p>
              <p className="mt-1 text-sm text-muted-foreground">Ξεκίνα με ένα μάθημα.</p>
            </div>
          ) : (
            <div className="rounded-2xl bg-card ring-1 ring-border">
              {coinTx.slice(0, 20).map((tx) => {
                const { Icon, color } = txIcon(tx.type);
                return (
                  <div key={tx.id} className="flex items-center gap-4 border-border px-5 py-4 [&:not(:last-child)]:border-b">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${color}`}>
                      <Icon size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold leading-tight">{tx.description}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{relativeDate(tx.created_at)}</p>
                    </div>
                    <p className={`text-sm font-black ${tx.amount > 0 ? "text-[oklch(0.45_0.18_142)]" : "text-destructive"}`}>
                      {tx.amount > 0 ? "+" : ""}
                      {tx.amount} 🪙
                    </p>
                  </div>
                );
              })}
            </div>
          ))}

        {tab === "statement" && <MonthlyStatement childId={child.id} coins={child.coins} name={child.name} />}
      </div>

      <ChildNav />
    </div>
  );
}
