import { Coin, Glyph } from "@/components/glyph";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BrightlyNav } from "@/components/brightly-nav";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Award } from "lucide-react";
import { useChild, useCurrentUser } from "@/hooks/useJFB";
import { CompanyStats, FounderDecision, FounderReminder } from "@/components/startup-company";
import { FounderMoneyTools, MyStake, SharesInfo } from "@/components/startup-investors";
import { StartupReactions } from "@/components/startup-community";
import { CostingSummary } from "@/components/startup-costing";
import { AdPreview } from "@/components/startup-ad";
import { BreakEvenCard } from "@/components/break-even-card";
import { FounderPlan } from "@/components/startup-plan-panel";
import { StartupJourney } from "@/components/startup-journey";
import { readPlan } from "@/lib/startup-plan";
import { CardCheckout } from "@/components/card-checkout";
import { CompanyBooks } from "@/components/company-books";
import { BankruptReport, FundingPanel } from "@/components/company-funding";
import { LEGAL_FORMS, type LegalForm } from "@/lib/ceo";
import { BusinessModelCanvas } from "@/components/bmc-canvas";
import { MarketPanel } from "@/components/startup-market";
import { BuddyOrder } from "@/components/startup-buddy-order";
import { InvestorNumbers, InvestQuiz, StakeScenarios, useStartupNumbers } from "@/components/startup-investor-guide";

// Most a child can put into one startup in total (same as jfb_startup_invest_limit()).
const INVEST_LIMIT = 200;

// Database error messages from jfb_invest_in_startup → what the child sees.
function investErrorText(message: string): string {
  if (message.includes("Not enough coins")) return "Δεν έχεις αρκετά KidsCoins.";
  if (message.includes("Own startup")) return "Δεν μπορείς να επενδύσεις στη δική σου startup.";
  if (message.includes("Startup limit")) return `Έχεις φτάσει το όριο των ${INVEST_LIMIT} KidsCoins σε αυτή τη startup. Μοίρασε τα KidsCoins σου και σε άλλες.`;
  if (message.includes("child account")) return "Μόνο ο λογαριασμός παιδιού μπορεί να επενδύσει.";
  return "Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά.";
}

export const Route = createFileRoute("/startups/$id")({
  head: () => ({
    meta: [
      { title: "Startup Pitch – Kids in Business" },
    ],
  }),
  component: StartupPage,
});

type Startup = {
  id: string;
  ad_url?: string | null;
  name: string;
  emoji: string;
  problem: string;
  solution: string;
  customer: string;
  model: string;
  creator_name: string;
  coins_raised: number;
  created_at: string;
  child_id: string | null;
  customers: number;
  cash: number;
  reputation: number;
  team: number;
  valuation: number;
  ceo_streak: number;
  total_shares: number;
  round_goal: number | null;
  round_raised: number;
  round_ends_at: string | null;
  rounds_won: number;
  last_dividend_at: string | null;
  image_url: string | null;
  plan: unknown;
  equipment_value?: number | null;
  debt?: number | null;
  crisis_deadline?: string | null;
  bankrupt_at?: string | null;
  founder_shares?: number | null;
  loan_principal?: number | null;
  loan_interest?: number | null;
  loan_months?: number | null;
  legal_form?: LegalForm | null;
};

type Investment = {
  id: string;
  investor_name: string;
  coins: number;
  created_at: string;
};

const COIN_OPTIONS = [10, 25, 50, 100];

export default function StartupPage() {
  const { id } = Route.useParams();
  const [startup, setStartup] = useState<Startup | null>(null);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [investing, setInvesting] = useState(false);
  const [investError, setInvestError] = useState<string | null>(null);
  const [myInvested, setMyInvested] = useState(0);
  const [myPledged, setMyPledged] = useState(0);
  const { userId, loading: userLoading } = useCurrentUser();
  const { child, loading: childLoading, refetch: refetchChild } = useChild();
  const [selectedCoins, setSelectedCoins] = useState(10);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const numbers = useStartupNumbers(id);
  // The quiz is passed once per startup on this device.
  const quizKey = `jfb-invest-quiz-${id}`;
  const [quizPassed, setQuizPassed] = useState(false);
  useEffect(() => {
    setQuizPassed(typeof window !== "undefined" && window.localStorage.getItem(quizKey) === "1");
  }, [quizKey]);
  const passQuiz = () => {
    window.localStorage.setItem(quizKey, "1");
    setQuizPassed(true);
  };

  const fetchData = async () => {
    const [{ data: s }, { data: inv }] = await Promise.all([
      supabase.from("startups").select("*").eq("id", id).single(),
      supabase.from("startup_investments").select("id, investor_name, coins, created_at")
        .eq("startup_id", id).order("created_at", { ascending: false }).limit(20),
    ]);
    if (!s) { setNotFound(true); setLoading(false); return; }
    setStartup(s);
    setInvestments(inv ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [id]);

  // How much this child has already put into this startup (for the limit).
  // What this child has in this startup now: shares bought plus coins held in an open round.
  const fetchMine = async () => {
    if (!child) return;
    const [{ data: holding }, { data: pledges }] = await Promise.all([
      supabase.from("jfb_startup_holdings" as never).select("invested").eq("child_id", child.id).eq("startup_id", id).maybeSingle(),
      supabase.from("jfb_round_pledges" as never).select("coins").eq("child_id", child.id).eq("startup_id", id).eq("status", "pending"),
    ]);
    const pledged = ((pledges ?? []) as { coins: number }[]).reduce((sum, r) => sum + r.coins, 0);
    setMyPledged(pledged);
    setMyInvested(((holding as { invested: number } | null)?.invested ?? 0) + pledged);
  };
  useEffect(() => { fetchMine(); }, [id, child?.id]);

  // Investing goes through the card checkout (card details, then the bank's code).
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [costingRequest, setCostingRequest] = useState(0);
  const handleInvest = () => {
    if (!startup) return;
    setInvestError(null);
    setCheckoutOpen(true);
  };
  const investAfterCheckout = async (): Promise<string | null> => {
    if (!startup) return "Η startup δε βρέθηκε.";
    setSubmitting(true);
    const { error } = await supabase.rpc("jfb_invest_in_startup" as never, {
      p_startup_id: startup.id,
      p_coins: selectedCoins,
    } as never);
    setSubmitting(false);
    if (error) return investErrorText(error.message);
    await Promise.all([fetchData(), fetchMine(), refetchChild()]);
    return null;
  };

  if (loading) return (
    <main className="min-h-screen bg-background">
      <section className="text-white bg-[#160B2E] px-6 pb-12 pt-5">
        <div className="mx-auto max-w-[1440px]"><BrightlyNav active="startups" /></div>
      </section>
      <div className="py-24 text-center text-muted-foreground">Φορτώνει…</div>
    </main>
  );

  if (notFound || !startup) return (
    <main className="min-h-screen bg-background">
      <section className="bg-[#7B3FF2] px-6 pb-12 pt-5">
        <div className="mx-auto max-w-[1440px]"><BrightlyNav active="startups" /></div>
      </section>
      <div className="py-24 text-center">
        <div className="text-6xl"><Glyph e="😕" /></div>
        <p className="mt-4 text-xl font-black">Η startup δε βρέθηκε</p>
        <Link to="/startups"><Button className="mt-6 rounded-full">← Πίσω στις startups</Button></Link>
      </div>
    </main>
  );

  const totalInvestors = investments.length;
  const plan = readPlan(startup.plan);
  const isFounder = Boolean(child) && startup.child_id === child?.id;
  const bankrupt = Boolean(startup.bankrupt_at);
  const form: LegalForm = startup.legal_form === "atomiki" ? "atomiki" : "ike";
  const atomiki = form === "atomiki";

  // The founder's journey: a done step opens what the child made on this page.
  const scrollTo = (id: string) =>
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  const openJourneyStep = (lesson: number) => {
    if (lesson === 8) {
      setCanvasOpen(true);
      scrollTo("startup-canvas");
    } else if (lesson === 9) {
      if (startup.ad_url) scrollTo("startup-ad");
      else window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (lesson === 10) scrollTo("startup-costing");
    else if (lesson === 11) scrollTo("startup-pitch");
    else if (lesson === 12) scrollTo("startup-form");
    else scrollTo("startup-idea");
  };
  const openCosting = () => {
    setCostingRequest((n) => n + 1);
    scrollTo("startup-plan");
  };
  const adInfo = { name: startup.name, emoji: startup.emoji, imageUrl: startup.image_url, costing: plan.costing, usp: plan.usp };
  const roundIsOpen = startup.round_goal !== null && startup.round_ends_at !== null && new Date(startup.round_ends_at) > new Date();

  return (
    <main className="min-h-screen bg-background">
      {/* Hero */}
      <section className="bg-[#7B3FF2] px-6 pb-20 pt-5 text-primary-foreground lg:px-16">
        <div className="mx-auto max-w-[1440px]">
          <BrightlyNav active="startups" />
          <div className="mx-auto max-w-2xl pt-16 text-center">
            {startup.logo_url ? (
              <img src={startup.logo_url} alt={`Λογότυπο ${startup.name}`} className="mx-auto h-28 w-28 rounded-3xl bg-white object-contain p-1 shadow-lg" />
            ) : (
              <div className="text-7xl">{startup.emoji}</div>
            )}
            <h1 className="mt-4 text-5xl font-black sm:text-6xl">{startup.name}</h1>
            <p className="mt-3 text-lg text-[#E9DEFF]">by {startup.creator_name}</p>
            <p id="startup-form" className="mt-2 inline-block scroll-mt-24 rounded-full bg-white/15 px-3 py-1 text-sm font-bold">
              <Glyph e={LEGAL_FORMS[form].emoji} /> {LEGAL_FORMS[form].name}
            </p>

            {startup.image_url && (
              <img
                src={startup.image_url}
                alt={`Ζωγραφιά του προϊόντος ${startup.name}`}
                className="mx-auto mt-8 aspect-[4/3] w-full max-w-md rounded-2xl border-4 border-white/80 bg-white object-contain shadow-xl"
              />
            )}

            {/* Coins */}
            <div className="mx-auto mt-8 inline-flex items-center gap-3 rounded-2xl bg-[#5B21D6] px-8 py-4">
              <span className="text-3xl"><Coin /></span>
              <div className="text-left">
                <p className="text-3xl font-black">{startup.coins_raised.toLocaleString()}</p>
                <p className="text-xs text-[#D9CCFF]">εικονικά KidsCoins · {totalInvestors} επενδυτές</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Break-even, on every startup */}
      <section className={`mx-auto px-4 pt-12 sm:px-6 ${isFounder && !bankrupt ? "max-w-5xl" : "max-w-2xl"}`}>
        <BreakEvenCard costing={plan.costing} onOpen={isFounder && !bankrupt ? openCosting : undefined} />
      </section>

      {/* Founder: phases 2 and 3 of the business plan */}
      {isFounder && !bankrupt && (
        <section className="mx-auto max-w-5xl space-y-6 px-4 pt-12 sm:px-6">
          {child && <StartupJourney startup={startup} childId={child.id} onOpen={openJourneyStep} />}
          {canvasOpen && (
            <div id="startup-canvas" className="scroll-mt-6 rounded-3xl border bg-card p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-lg font-black">Το Business Model Canvas σου</p>
                <Button variant="outline" className="rounded-full font-bold" onClick={() => setCanvasOpen(false)}>
                  Κλείσε το canvas
                </Button>
              </div>
              <BusinessModelCanvas />
            </div>
          )}
          <div id="startup-plan" className="scroll-mt-6">
            <FounderPlan startup={startup} onChange={setStartup} costingRequest={costingRequest} />
          </div>
        </section>
      )}

      <section className="mx-auto max-w-2xl px-6 py-12">
        {/* Success banner */}
        {success && (
          <div className="mb-8 flex items-center gap-3 rounded-2xl bg-[#E3F7F4] px-5 py-4 text-[#0F6E64]">
            <span className="text-2xl"><Glyph e="🎉" /></span>
            <div>
              <p className="font-black">Επένδυσες επιτυχώς!</p>
              <p className="text-sm">Ευχαριστούμε για την υποστήριξη.</p>
            </div>
          </div>
        )}

        {/* The company: founder's daily decision, then its numbers */}
        <div className="mb-8 space-y-4">
          {bankrupt && <BankruptReport startup={startup} isFounder={isFounder} />}
          {child && startup.child_id === child.id && !bankrupt && (
            <>
              <MarketPanel startupId={startup.id} onDone={fetchData} />
              <BuddyOrder startupId={startup.id} onDone={fetchData} />
              <FounderDecision startupId={startup.id} streak={startup.ceo_streak} onDone={fetchData} />
              <FounderReminder />
            </>
          )}
          <CompanyStats company={startup} />
          {numbers.loaded && <InvestorNumbers startup={startup} months={numbers.months} dividends={numbers.dividends} />}
          {atomiki ? (
            <p className="rounded-2xl border bg-card px-5 py-4 text-sm">
              <Glyph e="🧑‍💼" /> <b>Ατομική επιχείρηση:</b> ανήκει ολόκληρη στον ιδρυτή της. Δεν έχει μερίδια, γι' αυτό δε δέχεται επενδυτές.
            </p>
          ) : (
            <SharesInfo startup={startup} />
          )}
          {child && startup.child_id === child.id && !bankrupt && (
            <>
              <FundingPanel startup={startup} childCoins={child.coins} onChanged={() => { fetchData(); refetchChild(); }} />
              {!atomiki && <FounderMoneyTools startup={startup} onChanged={fetchData} />}
            </>
          )}
          {child && startup.child_id === child.id && <CompanyBooks
              startupId={startup.id}
              createdAt={startup.created_at}
              equipmentValue={startup.equipment_value ?? 0}
              interestDue={(startup.loan_months ?? 0) > 0 ? Math.ceil((startup.loan_interest ?? 0) / (startup.loan_months ?? 1)) : 0}
              legalForm={form}
            />}
          {child && startup.child_id !== child.id && myPledged > 0 && (
            <p className="rounded-2xl border-2 border-dashed border-[#FFD166] bg-[#EFE7FF] px-5 py-4 text-sm font-bold">
              <Glyph e="⏳" /> Έχεις δεσμεύσει <Coin /> {myPledged} στον γύρο χρηματοδότησης. Αν πιάσει τον στόχο, θα γίνουν μερίδια· αν όχι, θα σου επιστραφούν.
            </p>
          )}
          {child && startup.child_id !== child.id && !atomiki && (
            <MyStake startup={startup} childId={child.id} onChanged={() => { fetchData(); fetchMine(); refetchChild(); }} />
          )}
        </div>

        <div className="mb-8">
          <StartupReactions
            startupId={startup.id}
            canReact={Boolean(child) && startup.child_id !== child?.id}
            isFounder={Boolean(child) && startup.child_id === child?.id}
          />
        </div>

        {/* Pitch content */}
        <div className="space-y-6">
          {[
            { id: "startup-idea", label: "Το πρόβλημα", content: startup.problem },
            { label: "Η λύση μας", content: startup.solution },
            { label: "Ο πελάτης μας", content: startup.customer },
            { id: "startup-pitch", label: "Το pitch μας", content: plan.action?.pitch ?? "" },
            { label: "Τι μας κάνει να ξεχωρίζουμε", content: plan.usp ?? "" },
            { label: "Ο ανταγωνισμός", content: plan.competitors ?? "" },
            { label: "Πώς κερδίζουμε χρήματα", content: startup.model },
          ].filter((block) => block.content.trim()).map((block) => (
            <div key={block.label} id={"id" in block ? block.id : undefined} className="scroll-mt-6 rounded-2xl border bg-card p-6">
              <h3 className="mb-2 text-sm font-black uppercase tracking-widest text-muted-foreground">{block.label}</h3>
              <p className="text-base leading-relaxed">{block.content}</p>
            </div>
          ))}
          {plan.costing && (
            <div id="startup-costing" className="scroll-mt-6">
              <CostingSummary costing={plan.costing} />
            </div>
          )}
          {startup.ad_url && (
            <div id="startup-ad" className="scroll-mt-6 rounded-2xl border bg-card p-6">
              <h3 className="mb-3 text-sm font-black uppercase tracking-widest text-muted-foreground">Η διαφήμισή μας</h3>
              <img src={startup.ad_url} alt={`Διαφήμιση της ${startup.name}`} loading="lazy" className="mx-auto w-full max-w-sm rounded-xl border bg-white" />
            </div>
          )}
          {plan.ad && !isFounder && <AdPreview design={plan.ad} info={adInfo} />}
        </div>

        {/* Invest CTA */}
        {!bankrupt && !atomiki && <div className="mt-10 rounded-2xl border-2 border-[#0F8A7E] bg-[#EFE7FF] p-6">
          <h3 className="text-xl font-black">Πιστεύεις σε αυτή την ιδέα;</h3>
          <p className="mt-1 text-muted-foreground">Επένδυσε εικονικά KidsCoins και δείξε ότι πιστεύεις στην ιδέα.</p>

          {!userLoading && !userId ? (
            <Link to="/login">
              <Button className="mt-4 h-12 w-full rounded-full bg-[#0F8A7E] font-black text-white hover:bg-[#0F8A7E]">
                Συνδέσου για να επενδύσεις →
              </Button>
            </Link>
          ) : userId && !childLoading && !child ? (
            <p className="mt-4 text-sm font-bold text-muted-foreground">Μόνο ο λογαριασμός παιδιού μπορεί να επενδύσει.</p>
          ) : child && startup.child_id === child.id ? (
            <p className="mt-4 rounded-xl bg-white/70 px-4 py-3 text-sm font-bold">
              Αυτή είναι η δική σου startup. Δείξ' τη στους φίλους σου για να επενδύσουν.
            </p>
          ) : !investing ? (
            <>
              {child && (
                <p className="mt-3 text-sm font-bold text-muted-foreground">
                  Έχεις <Coin /> {child.coins}{child.invest_capital > 0 && <> + <Glyph e="🚀" /> {child.invest_capital} για επενδύσεις</>} · Έχεις επενδύσει εδώ {myInvested}/{INVEST_LIMIT}
                </p>
              )}
              <Button
                className="mt-4 h-12 w-full rounded-full bg-[#0F8A7E] font-black text-white hover:bg-[#0F8A7E]"
                disabled={!child || myInvested >= INVEST_LIMIT}
                onClick={() => { setInvesting(true); setSuccess(false); setInvestError(null); }}
              >
                {myInvested >= INVEST_LIMIT ? "Έφτασες το όριο για αυτή τη startup" : "Επένδυσε KidsCoins"}
              </Button>
            </>
          ) : (
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-bold">Πόσα KidsCoins;</label>
                <div className="flex gap-2">
                  {COIN_OPTIONS.map((c) => {
                    const tooMuch = c > (child?.coins ?? 0) + (child?.invest_capital ?? 0) || myInvested + c > INVEST_LIMIT;
                    return (
                      <button key={c}
                        disabled={tooMuch}
                        onClick={() => setSelectedCoins(c)}
                        className={`flex-1 rounded-xl py-3 text-sm font-black transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                          selectedCoins === c
                            ? "bg-[#0F8A7E] text-white"
                            : "border bg-background hover:bg-muted"
                        }`}>
                        <Coin /> {c}
                      </button>
                    );
                  })}
                </div>
                {roundIsOpen && (
                  <p className="mt-2 rounded-xl bg-[#FFF4D6] px-3 py-2 text-xs font-bold">
                    Τώρα γίνεται γύρος χρηματοδότησης («όλα ή τίποτα»). Τα KidsCoins σου φυλάγονται μέχρι να κλείσει:
                    αν ο γύρος πιάσει τον στόχο, γίνονται μερίδια· αν όχι, σου επιστρέφονται όλα.
                  </p>
                )}
                <div className="mt-3">
                  <StakeScenarios startup={startup} coins={selectedCoins} />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {(child?.invest_capital ?? 0) > 0
                    ? "Πρώτα χρησιμοποιούνται τα επενδυτικά KidsCoins και μετά τα δικά σου. Μην τα βάλεις όλα σε μία startup."
                    : "Τα KidsCoins φεύγουν από το πορτοφόλι σου. Μην τα βάλεις όλα σε μία startup."}
                </p>
              </div>
              {!quizPassed && numbers.loaded && (
                <InvestQuiz startup={startup} months={numbers.months} coins={selectedCoins} onPassed={passQuiz} />
              )}
              {quizPassed && (
                <p className="rounded-xl bg-[#E3F7F4] px-4 py-2 text-sm font-bold text-[#0F6E64]">
                  Διάβασες τα στοιχεία της εταιρείας. Μπορείς να επενδύσεις.
                </p>
              )}
              {investError && (
                <p className="rounded-xl bg-destructive/10 px-4 py-2 text-sm font-bold text-destructive">{investError}</p>
              )}
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1 rounded-full" onClick={() => setInvesting(false)}>Ακύρωση</Button>
                <Button
                  className="flex-1 rounded-full bg-[#0F8A7E] font-black text-white"
                  disabled={!quizPassed || submitting || selectedCoins > (child?.coins ?? 0) + (child?.invest_capital ?? 0) || myInvested + selectedCoins > INVEST_LIMIT}
                  onClick={handleInvest}
                >
                  {submitting ? "…" : `Επένδυσε ${selectedCoins} KidsCoins`}
                </Button>
              </div>
            </div>
          )}
        </div>}

        {/* Investors list */}
        {investments.length > 0 && (
          <div className="mt-8">
            <h3 className="mb-4 flex items-center gap-2 font-black">
              <Award size={18} className="text-[#FFD166]" /> Επενδυτές
            </h3>
            <div className="space-y-2">
              {investments.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm">
                  <span className="font-bold">{inv.investor_name}</span>
                  <span className="font-black text-[#0F8A7E]"><Coin /> {inv.coins}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Back */}
        <div className="mt-10">
          <Link to="/startups">
            <Button variant="outline" className="rounded-full">← Όλες οι startups</Button>
          </Link>
        </div>
      </section>
      {checkoutOpen && startup && (
        <CardCheckout
          amount={selectedCoins}
          merchant={`Επένδυση στη startup «${startup.name}»`}
          name={child?.name}
          onPay={investAfterCheckout}
          onClose={(paid) => {
            setCheckoutOpen(false);
            if (paid) {
              setSuccess(true);
              setInvesting(false);
            }
          }}
        />
      )}
    </main>
  );
}
