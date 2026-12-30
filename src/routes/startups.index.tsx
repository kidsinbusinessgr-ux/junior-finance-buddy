import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BrightlyNav } from "@/components/brightly-nav";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useChild } from "@/hooks/useJFB";
import { MyStartupInvestments } from "@/components/startup-investors";
import { ShoppingBasket } from "@/components/startup-shop";
import { SeasonBoard, StartupLeaderboard } from "@/components/startup-community";
import { breakEvenOf, readPlan } from "@/lib/startup-plan";
import { stageFor } from "@/lib/startup-stages";

export const Route = createFileRoute("/startups/")({
  head: () => ({
    meta: [
      { title: "Startups – Kids in Business" },
      { name: "description", content: "Δες τις startups που έφτιαξαν οι μαθητές μας. Επένδυσε εικονικά KidsCoins στις ιδέες που πιστεύεις." },
    ],
  }),
  component: StartupsPage,
});

type Startup = {
  id: string;
  name: string;
  emoji: string;
  problem: string;
  solution: string;
  creator_name: string;
  coins_raised: number;
  created_at: string;
  valuation: number;
  image_url: string | null;
  logo_url: string | null;
  bankrupt_at: string | null;
  plan: unknown;
};

function BreakEvenLine({ plan }: { plan: unknown }) {
  const be = breakEvenOf(readPlan(plan).costing);
  return (
    <p className="mt-1 text-xs font-bold text-[#5B21D6]">
      ⚖️ Νεκρό σημείο: {be.kind === "ok" ? `${be.pieces} ${be.pieces === 1 ? "πώληση" : "πωλήσεις"}` : "δεν έχει υπολογιστεί"}
    </p>
  );
}

export default function StartupsPage() {
  const [startups, setStartups] = useState<Startup[]>([]);
  const [loading, setLoading] = useState(true);
  const { child } = useChild();

  useEffect(() => {
    supabase
      .from("startups")
      .select("id, name, emoji, problem, solution, creator_name, coins_raised, created_at, valuation, image_url, logo_url, bankrupt_at, plan" as "id, name, emoji, problem, solution, creator_name, coins_raised, created_at, valuation, image_url, logo_url")
      .order("valuation", { ascending: false })
      .then(({ data }) => {
        setStartups((data ?? []) as unknown as Startup[]);
        setLoading(false);
      });
  }, []);

  const live = startups.filter((s) => !s.bankrupt_at);
  const closed = startups.filter((s) => s.bankrupt_at);
  const top3 = live.slice(0, 3);
  const rest = live.slice(3);

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <section className="bg-[#160B2E] px-6 pb-20 pt-5 text-primary-foreground lg:px-16">
        <div className="mx-auto max-w-[1440px]">
          <BrightlyNav active="startups" />
          <div className="mx-auto max-w-3xl pt-20 text-center">
            <p className="text-sm font-black uppercase tracking-widest text-[#B79BFF]">Student Startups</p>
            <h1 className="mt-4 text-5xl font-black leading-tight sm:text-6xl">Οι ιδέες μας</h1>
            <p className="mt-5 text-xl text-[#D9CCFF]">Startups που έφτιαξαν μαθητές. Επένδυσε εικονικά KidsCoins στις ιδέες που πιστεύεις.</p>
            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Link to="/build">
                <Button className="h-12 rounded-full bg-white px-8 font-black text-[#7B3FF2] hover:bg-white/90">
                  + Φτιάξε τη δική σου
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-6 py-12">
        {child && <ShoppingBasket />}
        {child && <MyStartupInvestments childId={child.id} />}
        <SeasonBoard />
        <StartupLeaderboard />
        {loading && (
          <div className="py-20 text-center text-muted-foreground">Φορτώνει…</div>
        )}

        {!loading && startups.length === 0 && (
          <div className="py-20 text-center">
            <div className="text-6xl">🌱</div>
            <p className="mt-4 text-xl font-black">Δεν υπάρχουν startups ακόμη.</p>
            <p className="mt-2 text-muted-foreground">Φτιάξε εσύ την πρώτη!</p>
            <Link to="/build">
              <Button className="mt-6 h-12 rounded-full px-8 font-black">🚀 Φτιάξε την πρώτη startup</Button>
            </Link>
          </div>
        )}

        {/* Top 3 — featured */}
        {top3.length > 0 && (
          <>
            <h2 className="mb-6 text-2xl font-black">Top startups</h2>
            <div className="mb-10 grid gap-4 sm:grid-cols-3">
              {top3.map((s, i) => (
                <Link key={s.id} to="/startups/$id" params={{ id: s.id }}>
                  <div className={`group relative overflow-hidden rounded-2xl border-2 p-5 transition-all hover:-translate-y-1 hover:shadow-xl ${
                    i === 0 ? "border-[#FFD166] bg-[#FFF8EC]" :
                    i === 1 ? "border-[oklch(0.8_0.05_0)] bg-[#EFE7FF]" :
                    "border-[#FFD166] bg-[#EFE7FF]"
                  }`}>
                    <div className="mb-3 flex items-center gap-2">
                      <span className="text-3xl">{i === 0 ? "🥇" : i === 1 ? "🥈" : "🥉"}</span>
                      {s.logo_url ? (
                        <img src={s.logo_url} alt={`Λογότυπο ${s.name}`} loading="lazy" className="h-9 w-9 rounded-lg border bg-white object-contain" />
                      ) : (
                        <span className="text-2xl">{s.emoji}</span>
                      )}
                    </div>
                    {s.image_url && (
                      <img src={s.image_url} alt="" loading="lazy" className="mb-3 aspect-[4/3] w-full rounded-xl border bg-white object-contain" />
                    )}
                    <h3 className="text-lg font-black">{s.name}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{s.solution}</p>
                    <div className="mt-3 flex items-center gap-2">
                      <span className="text-lg">🪙</span>
                      <span className="text-sm font-black">{s.valuation.toLocaleString("el-GR")} αξία · {stageFor(s.valuation).stage.emoji} {stageFor(s.valuation).stage.name}</span>
                    </div>
                    <BreakEvenLine plan={s.plan} />
                    <p className="mt-1 text-xs text-muted-foreground">by {s.creator_name}</p>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}

        {/* Rest */}
        {rest.length > 0 && (
          <>
            <h2 className="mb-6 text-2xl font-black">Όλες οι startups</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {rest.map((s) => (
                <Link key={s.id} to="/startups/$id" params={{ id: s.id }}>
                  <div className="group rounded-2xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
                    <div className="flex items-start gap-4">
                      {s.logo_url || s.image_url ? (
                        <img src={(s.logo_url || s.image_url)!} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl border bg-white object-contain" />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-muted text-3xl">{s.emoji}</div>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-black">{s.name}</h3>
                        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{s.solution}</p>
                        <div className="mt-2 flex items-center gap-3 text-xs">
                          <span className="font-bold text-[#0F8A7E]">🪙 {s.valuation.toLocaleString("el-GR")} · {stageFor(s.valuation).stage.emoji} {stageFor(s.valuation).stage.name}</span>
                          <span className="text-muted-foreground">by {s.creator_name}</span>
                        </div>
                        <BreakEvenLine plan={s.plan} />
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}

        {/* Companies that went bankrupt */}
        {closed.length > 0 && (
          <div className="mt-12">
            <h2 className="mb-2 text-2xl font-black">🪦 Έκλεισαν</h2>
            <p className="mb-6 text-sm text-muted-foreground">Εταιρείες που πτώχευσαν. Και από αυτές μαθαίνουμε.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {closed.map((s) => (
                <Link key={s.id} to="/startups/$id" params={{ id: s.id }}>
                  <div className="flex items-center gap-3 rounded-2xl border bg-muted/40 p-4 opacity-75 grayscale transition-opacity hover:opacity-100">
                    <span className="text-2xl">{s.emoji}</span>
                    <div className="min-w-0">
                      <h3 className="font-black">{s.name}</h3>
                      <p className="text-xs text-muted-foreground">by {s.creator_name}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
