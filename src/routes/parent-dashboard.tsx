import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  useParentState,
  useParentChildren,
  giveInvestCapital,
} from "@/hooks/useJFB";
import { supabase } from "@/integrations/supabase/client";
import { ParentLedgerSummary } from "@/components/parent-ledger-summary";
import { BusinessGuide } from "@/components/business-guide";
import { TeacherLink } from "@/components/teacher-onboarding";
import { ChildAccessInfo } from "@/components/child-invite-help";
import { DeleteAccount } from "@/components/delete-account";

export const Route = createFileRoute("/parent-dashboard")({
  component: ParentDashboard,
});

function ParentDashboard() {
  const navigate = useNavigate();
  const { parent, state: parentState } = useParentState();
  const { children, refresh: refreshChildren } = useParentChildren(parent?.id);

  const [capitalChild, setCapitalChild] = useState<string>("");
  const [capitalAmount, setCapitalAmount] = useState<number>(50);
  const [capitalState, setCapitalState] = useState<"idle" | "sending" | "done" | "error">("idle");

  async function handleGiveCapital() {
    if (!capitalChild || capitalAmount <= 0) return;
    setCapitalState("sending");
    try {
      await giveInvestCapital(capitalChild, capitalAmount);
    } catch (err) {
      console.error("Investment capital failed:", err);
      setCapitalState("error");
      return;
    }
    await refreshChildren();
    setCapitalState("done");
    setTimeout(() => setCapitalState("idle"), 2500);
  }

  const levelEmoji = (lvl: number) =>
    lvl >= 10 ? "🏆" : lvl >= 5 ? "⭐" : lvl >= 3 ? "🌟" : "🌱";

  if (!parent) {
    // Not a parent account: say so, instead of loading forever.
    const message =
      parentState === "signed_out"
        ? "Για να δεις τον πίνακα του γονιού, συνδέσου με τον λογαριασμό γονιού."
        : parentState === "child"
          ? "Έχεις συνδεθεί με λογαριασμό παιδιού. Ο πίνακας του γονιού ανοίγει μόνο με τον λογαριασμό γονιού."
          : parentState === "not_parent"
            ? "Αυτός ο λογαριασμός δεν είναι λογαριασμός γονιού."
            : null;
    return (
      <div className="flex min-h-screen items-center justify-center bg-[oklch(0.97_0.01_250)] p-6">
        {message === null ? (
          <p className="text-[oklch(0.5_0.04_250)]">Φόρτωση…</p>
        ) : (
          <div className="max-w-sm rounded-2xl bg-white p-6 text-center shadow-sm">
            <p className="text-3xl">👋</p>
            <p className="mt-3 text-[oklch(0.35_0.08_250)]">{message}</p>
            <div className="mt-5 flex flex-col gap-2">
              {parentState === "child" && (
                <button onClick={() => navigate({ to: "/child-dashboard" })} className="rounded-xl bg-[oklch(0.55_0.18_250)] py-2.5 text-sm font-bold text-white">
                  Πήγαινε στην αρχική του παιδιού
                </button>
              )}
              <button
                onClick={async () => {
                  await supabase.auth.signOut();
                  navigate({ to: "/login" });
                }}
                className="rounded-xl border border-[oklch(0.85_0.04_250)] py-2.5 text-sm font-bold text-[oklch(0.4_0.08_250)]"
              >
                {parentState === "signed_out" ? "Σύνδεση" : "Αποσύνδεση και σύνδεση ως γονιός"}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[oklch(0.97_0.01_250)] px-4 pb-24">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between bg-[oklch(0.97_0.01_250)] py-4">
        <button
          onClick={() => navigate({ to: "/" })}
          className="rounded-full bg-white p-2 shadow text-[oklch(0.4_0.1_250)]"
        >
          ←
        </button>
        <h1 className="text-xl font-bold text-[oklch(0.3_0.08_250)]">
          👨‍👩‍👧 {parent.name}
        </h1>
        <div className="w-10" />
      </div>

      {/* Children overview */}
      <TeacherLink />

      <section className="mb-6">
        <h2 className="mb-3 text-lg font-semibold text-[oklch(0.35_0.08_250)]">
          Τα παιδιά μου
        </h2>
        {children.length === 0 ? (
          <p className="text-[oklch(0.55_0.04_250)]">Δεν υπάρχουν παιδιά ακόμα.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {children.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm"
              >
                <span className="text-3xl">{c.avatar}</span>
                <div className="flex-1">
                  <p className="font-semibold text-[oklch(0.3_0.08_250)]">{c.name}</p>
                  <p className="text-sm text-[oklch(0.5_0.04_250)]">
                    🪙 {c.coins} · 🔥 {c.current_streak} · {levelEmoji(c.level)} Lv {c.level}
                    {c.invest_capital > 0 && <> · 🚀 {c.invest_capital} επενδυτικά</>}
                  </p>
                  <ChildAccessInfo
                    name={c.name}
                    code={c.invite_code}
                    username={c.username}
                    hasOwnLogin={Boolean(c.user_id && c.user_id !== parent.user_id)}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* The child's real money: month totals only, read-only */}
      <ParentLedgerSummary kids={children} />

      {/* Investment capital */}
      <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-[oklch(0.35_0.08_250)]">
          🚀 Δώσε επενδυτικό κεφάλαιο
        </h2>
        <p className="mb-4 mt-1 text-sm text-[oklch(0.5_0.04_250)]">
          Μια ανταμοιβή που μπορεί να χρησιμοποιηθεί μόνο για επενδύσεις σε startups άλλων παιδιών.
          Αν η επένδυση πάει καλά, το παιδί κερδίζει κανονικά KidsCoins. Αν πάει άσχημα, μαθαίνει τι σημαίνει ρίσκο.
        </p>
        <select
          value={capitalChild}
          onChange={(e) => setCapitalChild(e.target.value)}
          className="mb-3 w-full rounded-xl border border-[oklch(0.85_0.04_250)] p-3 text-[oklch(0.3_0.08_250)]"
        >
          <option value="">Επίλεξε παιδί…</option>
          {children.map((c) => (
            <option key={c.id} value={c.id}>
              {c.avatar} {c.name}{c.invest_capital > 0 ? ` (έχει 🚀 ${c.invest_capital})` : ""}
            </option>
          ))}
        </select>
        <div className="mb-4 flex gap-2">
          {[25, 50, 100, 200].map((amt) => (
            <button
              key={amt}
              onClick={() => setCapitalAmount(amt)}
              className={`flex-1 rounded-xl py-2 text-sm font-bold transition ${capitalAmount === amt ? "bg-[oklch(0.57_0.23_292)] text-white" : "bg-[oklch(0.95_0.03_292)] text-[oklch(0.4_0.12_292)]"}`}
            >
              🚀 {amt}
            </button>
          ))}
        </div>
        <button
          disabled={!capitalChild || capitalState === "sending"}
          onClick={handleGiveCapital}
          className="w-full rounded-2xl bg-[oklch(0.57_0.23_292)] py-3 font-bold text-white disabled:opacity-50"
        >
          {capitalState === "done" ? "✅ Δόθηκε!" : capitalState === "sending" ? "Αποστολή…" : capitalState === "error" ? "Κάτι δεν πήγε καλά. Δοκίμασε ξανά" : `Δώσε 🚀 ${capitalAmount} επενδυτικά KidsCoins`}
        </button>
      </section>

      <BusinessGuide />

      <DeleteAccount kids={children} />
    </div>
  );
}
