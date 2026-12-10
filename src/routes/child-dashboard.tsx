import { useState, useEffect } from "react";
import { ChildNav } from "@/components/child-nav";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  BookOpen, Home, Target, TrendingUp, Wallet,
  Zap, Check, ChevronRight, Bell, Trophy, Star, PiggyBank,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  useChild,
  useTransactions,
  useSavingsGoals,
  useAchievements,
  useStreak,
  xpForNextLevel,
  LEVEL_NAMES,
  useChildNotifications,
  type GoalCents,
} from "@/hooks/useJFB";
import { euroCents } from "@/components/money-ledger";
import { FoundingCapital } from "@/components/founding-capital";

export const Route = createFileRoute("/child-dashboard")({
  head: () => ({
    meta: [
      { title: "Αρχική – Kids in Business" },
      { name: "description", content: "Η αρχική σου σελίδα στο Kids in Business" },
    ],
  }),
  component: ChildDashboard,
});

function ChildDashboard() {
  const navigate = useNavigate();
  const { child, loading: childLoading } = useChild();
  // Whether the child has founded a company yet (null while loading).
  const [hasCompany, setHasCompany] = useState<boolean | null>(null);
  useEffect(() => {
    if (!child) return;
    supabase
      .from("startups")
      .select("id", { count: "exact", head: true })
      .eq("child_id" as never, child.id as never)
      .is("bankrupt_at" as never, null)
      .then(({ count }) => setHasCompany((count ?? 0) > 0));
  }, [child?.id]);
  const { transactions } = useTransactions(child?.id);
  const { goals: rawGoals } = useSavingsGoals(child?.id);
  const goals = rawGoals as unknown as GoalCents[];
  const { earned: earnedBadges, all: allBadges } = useAchievements(child?.id);
  const { notifications, unreadCount, markRead } = useChildNotifications(child?.id ?? null);
  const [showNotifications, setShowNotifications] = useState(false);
  const streak = useStreak(child?.id ?? null);

  // Auth guard
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) navigate({ to: "/login" });
    });
  }, [navigate]);

  // Redirect to onboarding if no profile yet
  useEffect(() => {
    if (!childLoading && !child) navigate({ to: "/onboarding" });
  }, [childLoading, child, navigate]);

  if (childLoading || !child) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "oklch(0.98 0.01 292)" }}>
        <div className="text-center">
          <div className="text-4xl mb-3 animate-pulse">🪙</div>
          <p className="font-bold text-gray-400">Φόρτωση…</p>
        </div>
      </div>
    );
  }

  // XP progress
  const { next: xpNext, pct: xpPct } = xpForNextLevel(child.xp);
  const levelName = LEVEL_NAMES[child.level - 1] ?? "Αρχάριος";

  // First active savings goal
  const activeGoal = goals.find((g) => !g.completed);

  // Recent KidsCoins moves (last 3)
  const recentTx = transactions.slice(0, 3);

  const txIcon: Record<string, string> = {
    lesson: "📚",
    chore: "✅",
    investment: "📈",
    reward: "🎁",
    deposit: "💰",
    withdrawal: "🎯",
    dividend: "💰",
  };

  return (
    <div className="min-h-screen bg-background pb-24 text-foreground">
      {/* Header */}
      <section className="bg-[#160B2E] px-5 pb-10 pt-6 text-primary-foreground sm:px-8">
        <div className="mx-auto max-w-xl">
          <div className="flex items-center justify-between">
            <span className="text-2xl font-black tracking-tight">
              <span className="inline-grid h-7 w-7 place-items-center rounded-full bg-[oklch(0.7_0.22_28)] text-base leading-none text-primary-foreground mr-1">
                ∞
              </span>
              Kids in Business
            </span>
            {/* Ειδοποιήσεις */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative grid h-10 w-10 place-items-center rounded-full bg-[oklch(0.46_0.18_292)] text-primary-foreground hover:bg-[oklch(0.42_0.18_292)] transition-colors"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-5 w-5 place-items-center rounded-full bg-red-500 text-[10px] font-black text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {showNotifications && (
                <div className="absolute right-0 top-12 z-50 w-72 bg-white rounded-xl shadow-2xl border border-gray-100 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                    <span className="font-semibold text-sm text-gray-700">Ειδοποιήσεις</span>
                    {unreadCount > 0 && (
                      <button onClick={() => markRead()} className="text-xs font-bold text-[oklch(0.5_0.2_292)] hover:underline">
                        Τα διάβασα όλα
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-gray-50">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-sm text-gray-400 text-center">Καμία ειδοποίηση</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => markRead(n.id)}
                          className={`w-full text-left px-4 py-3 text-sm hover:bg-gray-50 transition-colors ${!n.read ? "bg-blue-50 font-semibold text-gray-900" : "text-gray-500"}`}
                        >
                          {n.message}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-8">
            <p className="text-sm font-black uppercase tracking-[0.15em] text-[oklch(0.86_0.1_292)]">
              Καλημέρα
            </p>
            <div className="flex items-center gap-2 mt-1">
            <h1 className="text-4xl font-black">{child.name}</h1>
            {streak > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[oklch(0.88_0.12_60)] px-2.5 py-1 text-sm font-black text-[oklch(0.45_0.2_50)]">
                🔥 {streak}
              </span>
            )}
          </div>

            {/* Coins + Level */}
            <div className="mt-6 flex items-end gap-5">
              <div className="rounded-2xl bg-[oklch(0.46_0.18_292)] px-5 py-4">
                <p className="text-xs font-black uppercase tracking-widest text-[oklch(0.86_0.1_292)]">KidsCoins</p>
                <p className="mt-1 text-4xl font-black">🪙 {child.coins}</p>
              </div>
              <div className="flex-1 rounded-2xl bg-[oklch(0.46_0.18_292)] px-5 py-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-black uppercase tracking-widest text-[oklch(0.86_0.1_292)]">
                    Επίπεδο {child.level}
                  </p>
                  <span className="flex items-center gap-1 text-xs font-black text-[oklch(0.86_0.1_292)]">
                    <Zap size={12} /> {child.xp}/{xpNext} XP
                  </span>
                </div>
                <p className="mt-1 text-sm font-black">{levelName}</p>
                <Progress value={xpPct} className="mt-2 h-2 bg-[oklch(0.36_0.13_292)]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-xl px-5 sm:px-8">

        {/* Savings Goal */}
        {activeGoal && (
          <section className="mt-6 rounded-2xl bg-[oklch(0.76_0.15_173)] p-5 text-[oklch(0.17_0.065_195)]">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-[oklch(0.35_0.12_175)]">
                  Στόχος αποταμίευσης
                </p>
                <h2 className="mt-1 text-xl font-black">
                  {activeGoal.emoji} {activeGoal.name}
                </h2>
              </div>
              <PiggyBank size={24} className="text-[oklch(0.35_0.12_175)]" />
            </div>
            <div className="mt-4 flex items-end justify-between">
              <p className="text-3xl font-black">{euroCents(activeGoal.saved_cents)}</p>
              <p className="pb-1 font-bold text-[oklch(0.35_0.12_175)]">
                από {euroCents(activeGoal.target_cents)}
              </p>
            </div>
            <Progress
              value={Math.min(100, Math.round((activeGoal.saved_cents / activeGoal.target_cents) * 100))}
              className="mt-2 h-3 bg-[oklch(0.95_0.08_105)]"
            />
            <p className="mt-2 text-sm font-bold">
              {Math.min(100, Math.round((activeGoal.saved_cents / activeGoal.target_cents) * 100))}% του στόχου. Λείπουν{" "}
              {euroCents(Math.max(0, activeGoal.target_cents - activeGoal.saved_cents))}
            </p>
          </section>
        )}

        {!activeGoal && (
          <Link
            to="/goals"
            className="mt-6 flex items-center gap-3 rounded-2xl bg-[oklch(0.92_0.08_105)] p-5 ring-1 ring-[oklch(0.80_0.12_142)] transition-transform hover:-translate-y-0.5 block"
          >
            <Target size={24} className="text-[oklch(0.45_0.15_142)]" />
            <div>
              <p className="font-black text-gray-800">Βάλε στόχο αποταμίευσης</p>
              <p className="text-sm text-gray-500">Κάτι που θέλεις να αγοράσεις</p>
            </div>
            <ChevronRight size={18} className="ml-auto text-gray-400" />
          </Link>
        )}

        {/* Saving up the share capital for the first company */}
        {child && hasCompany === false && (
          <div className="mt-6">
            <FoundingCapital coins={child.coins} compact />
          </div>
        )}

        {/* Quick actions */}
        <section className="mt-6 grid grid-cols-2 gap-3">
          <Link
            to="/money"
            className="col-span-2 flex items-center gap-3 rounded-2xl bg-card p-5 ring-1 ring-border transition-transform hover:-translate-y-0.5"
          >
            <span className="text-2xl">📒</span>
            <div>
              <p className="font-black text-foreground">Τα χρήματά μου</p>
              <p className="text-xs text-muted-foreground">Γράψε τα έσοδα και τα έξοδά σου σε ευρώ</p>
            </div>
            <ChevronRight size={18} className="ml-auto text-gray-400" />
          </Link>
          <Link
            to="/learn"
            className="flex flex-col gap-2 rounded-2xl bg-[oklch(0.88_0.1_292)] p-5 transition-transform hover:-translate-y-0.5"
          >
            <BookOpen size={22} className="text-primary" />
            <p className="font-black text-foreground">Μάθε</p>
            <p className="text-xs text-muted-foreground">12 μαθήματα · +XP</p>
          </Link>
          <Link
            to="/investments"
            className="flex flex-col gap-2 rounded-2xl bg-[oklch(0.89_0.11_51)] p-5 transition-transform hover:-translate-y-0.5"
          >
            <TrendingUp size={22} className="text-[oklch(0.55_0.18_37)]" />
            <p className="font-black text-foreground">Επένδυσε</p>
            <p className="text-xs text-muted-foreground">Μετοχές · Startups</p>
          </Link>
          <Link
            to="/wallet"
            className="flex flex-col gap-2 rounded-2xl bg-[oklch(0.86_0.09_214)] p-5 transition-transform hover:-translate-y-0.5"
          >
            <Wallet size={22} className="text-[oklch(0.4_0.14_214)]" />
            <p className="font-black text-foreground">KidsCoins</p>
            <p className="text-xs text-muted-foreground">Τα νομίσματα του παιχνιδιού</p>
          </Link>
          <Link
            to="/goals"
            className="flex flex-col gap-2 rounded-2xl bg-[oklch(0.92_0.08_105)] p-5 transition-transform hover:-translate-y-0.5"
          >
            <Target size={22} className="text-[oklch(0.45_0.15_142)]" />
            <p className="font-black text-foreground">Στόχοι</p>
            <p className="text-xs text-muted-foreground">Αποταμίευση σε ευρώ</p>
          </Link>
        </section>

        {/* Achievements — real data from DB */}
        <section className="mt-6 rounded-2xl bg-card p-5 ring-1 ring-border">
          <div className="flex items-center justify-between">
            <h2 className="font-black">Επιτεύγματα</h2>
            <span className="text-xs font-bold text-[oklch(0.7_0.2_60)]">
              {earnedBadges.length}/{allBadges.length} ξεκλειδωμένα
            </span>
          </div>
          <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
            {allBadges.map((badge) => {
              const isDone = earnedBadges.some((e) => e.badge_key === badge.key);
              return (
                <div
                  key={badge.key}
                  className={`flex shrink-0 flex-col items-center gap-1 rounded-xl px-4 py-3 ${
                    isDone ? "bg-[oklch(0.88_0.1_292)]" : "bg-secondary opacity-40"
                  }`}
                  title={badge.description_gr}
                >
                  <span className="text-2xl">{isDone ? badge.icon : "🔒"}</span>
                  <span className="text-[10px] font-black text-center leading-tight max-w-[64px]">
                    {badge.name_gr.replace("!", "")}
                  </span>
                  {isDone && <Star size={10} className="text-[oklch(0.6_0.2_60)]" fill="oklch(0.6 0.2 60)" />}
                </div>
              );
            })}
            {allBadges.length === 0 && (
              <p className="text-sm text-muted-foreground py-2">Φόρτωση…</p>
            )}
          </div>
        </section>

        {/* Recent Activity */}
        <section className="mt-6 rounded-2xl bg-card p-5 ring-1 ring-border">
          <div className="flex items-center justify-between">
            <h2 className="font-black">🪙 KidsCoins: πρόσφατα</h2>
            <Link
              to="/wallet"
              className="flex items-center gap-1 text-xs font-bold text-muted-foreground"
            >
              Όλα <ChevronRight size={14} />
            </Link>
          </div>
          <div className="mt-4 divide-y divide-border">
            {recentTx.length === 0 && (
              <p className="text-sm text-muted-foreground py-3 text-center">
                Κανένα KidsCoin ακόμα. Ξεκίνα με ένα μάθημα. 🚀
              </p>
            )}
            {recentTx.map((tx) => (
              <div key={tx.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[oklch(0.93_0.03_292)] text-lg">
                  {txIcon[tx.type] ?? "🪙"}
                </span>
                <p className="min-w-0 flex-1 text-sm font-bold leading-tight">{tx.description}</p>
                <div className="text-right">
                  <p
                    className="text-sm font-black"
                    style={{ color: tx.amount >= 0 ? "oklch(0.55 0.18 37)" : "oklch(0.55 0.18 22)" }}
                  >
                    {tx.amount >= 0 ? "+" : ""}{tx.amount} 🪙
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(tx.created_at).toLocaleDateString("el-GR", { day: "numeric", month: "short" })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Navigation */}
      <ChildNav active="/child-dashboard" />
    </div>
  );
}
