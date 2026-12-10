import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  useParentState,
  useParentChildren,
} from "@/hooks/useJFB";
import { supabase } from "@/integrations/supabase/client";
import { ParentLedgerSummary } from "@/components/parent-ledger-summary";
import { BusinessGuide } from "@/components/business-guide";
import { TeacherLink } from "@/components/teacher-onboarding";
import { ChildAccessInfo } from "@/components/child-invite-help";
import { DeleteAccount } from "@/components/delete-account";
import { FoundingMemberCard } from "@/components/founding-member-card";

export const Route = createFileRoute("/parent-dashboard")({
  component: ParentDashboard,
});

function ParentDashboard() {
  const navigate = useNavigate();
  const { parent, state: parentState } = useParentState();
  const { children } = useParentChildren(parent?.id);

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

      <FoundingMemberCard createdAt={parent.created_at} userId={parent.user_id} />

      {/* Children overview */}
      <TeacherLink />

      <section className="mb-6">
        <h2 className="mb-3 text-lg font-semibold text-[oklch(0.35_0.08_250)]">
          Τα παιδιά μου
        </h2>
        {children.length === 0 ? (
          <p className="text-[oklch(0.55_0.04_250)]">Δεν υπάρχουν παιδιά ακόμη.</p>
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

      <BusinessGuide />

      <DeleteAccount kids={children} />
    </div>
  );
}
