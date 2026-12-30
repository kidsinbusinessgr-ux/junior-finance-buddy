import type { ReactNode } from "react";
import { Coin, Glyph, rich } from "@/components/glyph";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  answerDecision,
  getFounderToday,
  type DecisionView,
} from "@/lib/startups.functions";
import { stageFor } from "@/lib/startup-stages";
import { hasSubscription, pushSupported, saveSubscription, subscribeThisBrowser, type PushState } from "@/lib/push-client";

// The company's numbers, shown to everyone on the startup page.
export type CompanyNumbers = {
  id: string;
  customers: number;
  cash: number;
  reputation: number;
  team: number;
  valuation: number;
  ceo_streak: number;
};

const fmt = (n: number) => n.toLocaleString("el-GR");

export function CompanyStats({ company }: { company: CompanyNumbers }) {
  const [history, setHistory] = useState<{ day: string; valuation: number }[]>([]);
  const { stage, next } = stageFor(company.valuation);

  useEffect(() => {
    supabase
      .from("jfb_startup_history" as never)
      .select("day, valuation")
      .eq("startup_id", company.id)
      .order("day", { ascending: true })
      .limit(30)
      .then(({ data }) => setHistory((data ?? []) as { day: string; valuation: number }[]));
  }, [company.id, company.valuation]);

  const progress = next ? Math.min(100, Math.round(((company.valuation - stage.min) / (next.min - stage.min)) * 100)) : 100;

  return (
    <div className="rounded-2xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Αξία εταιρείας</p>
          <p className="text-3xl font-black"><Coin /> {fmt(company.valuation)}</p>
        </div>
        <div className="rounded-full bg-[#E9DEFF] px-4 py-2 text-sm font-black text-[#5B21D6]">
          <Glyph e={stage.emoji} /> {stage.name}
        </div>
      </div>

      {next && (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-[#7B3FF2]" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Επόμενο στάδιο: {next.name} στα <Coin /> {fmt(next.min)}
          </p>
        </div>
      )}

      {history.length > 1 && <ValueChart points={history.map((h) => h.valuation)} />}

      <ValueParts startupId={company.id} value={company.valuation} />

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat emoji="👥" label="Πελάτες" value={fmt(company.customers)} />
        <Stat emoji="💰" label="Ταμείο" value={<><Coin /> {fmt(company.cash)}</>} />
        <Stat emoji="⭐" label="Φήμη" value={`${company.reputation}/100`} />
        <Stat emoji="🧑‍🤝‍🧑" label="Ομάδα" value={fmt(company.team)} />
      </div>
    </div>
  );
}

function Stat({ emoji, label, value }: { emoji: string; label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl bg-muted/50 p-3">
      <p className="text-xs font-bold text-muted-foreground"><Glyph e={emoji} /> {label}</p>
      <p className="mt-0.5 text-lg font-black">{value}</p>
    </div>
  );
}

// A small line of the company's value over the played days.
function ValueChart({ points }: { points: number[] }) {
  const w = 300;
  const h = 60;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const d = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${((i / (points.length - 1)) * w).toFixed(1)},${(h - ((p - min) / span) * (h - 6) - 3).toFixed(1)}`)
    .join(" ");
  const up = points[points.length - 1]! >= points[0]!;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-4 h-16 w-full" preserveAspectRatio="none" aria-label="Η αξία της εταιρείας τις τελευταίες ημέρες">
      <path d={d} fill="none" stroke={up ? "#0F8A7E" : "oklch(0.6 0.2 25)"} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const EFFECT_LABELS: [key: string, emoji: string, label: string][] = [
  ["customers", "👥", "Πελάτες"],
  ["cash", "💰", "Ταμείο"],
  ["reputation", "⭐", "Φήμη"],
  ["team", "🧑‍🤝‍🧑", "Ομάδα"],
  ["equipment", "⚙️", "Εξοπλισμός"],
];

// The header of the day's card, by kind.
const KIND_LABELS: Record<string, string> = {
  decision: "Απόφαση της ημέρας",
  opportunity: "Ευκαιρία: τη δέχεσαι ή όχι;",
  equipment: "Επένδυση σε εξοπλισμό",
  sponsorship: "Πρόταση χορηγίας",
  surprise: "Απρόοπτο: δεν μπορείς να το αγνοήσεις",
};

// The founder's daily decision. Only shown to the startup's own founder.
export function FounderDecision({
  startupId,
  streak,
  onDone,
}: {
  startupId: string;
  streak: number;
  onDone: () => void;
}) {
  const [view, setView] = useState<DecisionView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const load = () =>
    getFounderToday({ data: { startupId } })
      .then((res) => (res.ok ? setView(res.today) : setError("Δε βρέθηκε η απόφαση της ημέρας.")))
      .catch(() => setError("Δε βρέθηκε η απόφαση της ημέρας. Δοκίμασε ξανά σε λίγο."));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startupId]);

  const choose = async (choice: number) => {
    if (!view) return;
    setSending(true);
    setError(null);
    try {
      const res = await answerDecision({ data: { startupId, cardId: view.card.id, choice } });
      if (res.ok) {
        setView({ ...view, decided: { choice, result: res.result, lesson: res.lesson, effects: res.effects, story: res.story } });
        onDone();
      } else if (res.reason === "no_cash") {
        setError("Δε φτάνει το ταμείο για αυτή την επιλογή. Διάλεξε κάτι άλλο.");
      } else if (res.reason === "already" || res.reason === "stale") {
        await load();
      } else {
        setError("Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά.");
      }
    } catch {
      setError("Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά.");
    } finally {
      setSending(false);
    }
  };

  if (!view) {
    return (
      <div className="rounded-2xl border-2 border-dashed p-6 text-center text-sm text-muted-foreground">
        {error ?? "Φορτώνει η απόφαση της ημέρας…"}
      </div>
    );
  }

  const { card, decided } = view;
  const fx = decided?.effects ?? {};
  const surprise = card.kind === "surprise";
  return (
    <div
      className={`rounded-2xl border-2 p-6 ${surprise ? "border-[#FFD166] bg-[#FFF8EC]" : "border-[#7B3FF2] bg-[#EFE7FF]"}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className={`text-xs font-black uppercase tracking-widest ${surprise ? "text-[#4A3388]" : "text-[#5B21D6]"}`}>
          {KIND_LABELS[card.kind] ?? KIND_LABELS["decision"]}
        </p>
        {streak > 0 && (
          <span className="rounded-full bg-[#FFF4D6] px-3 py-1 text-xs font-black text-[#4A3388]">
            <Glyph e="🔥" /> {streak} {streak === 1 ? "ημέρα" : "ημέρες"} CEO
          </span>
        )}
      </div>
      <h3 className="mt-3 text-xl font-black"><Glyph e={card.emoji} className="text-primary" /> {rich(card.title)}</h3>
      <p className="mt-1 text-base">{rich(card.text)}</p>

      {!decided ? (
        <div className="mt-4 space-y-2">
          {card.choices.map((c, i) => (
            <button
              key={i}
              disabled={sending || c.blocked}
              onClick={() => choose(i)}
              className={`w-full rounded-xl border-2 px-4 py-3 text-left text-sm font-bold transition-all hover:border-[#7B3FF2] disabled:opacity-60 ${c.decline ? "bg-muted text-muted-foreground" : "bg-white"}`}
            >
              {rich(c.label)}
              {c.blocked && <span className="mt-0.5 block text-xs font-semibold text-destructive"><Glyph e="🔒" /> Δε φτάνει το ταμείο της εταιρείας</span>}
            </button>
          ))}
          {surprise && (
            <p className="text-xs text-muted-foreground">
              Ό,τι δε φτάνει το ταμείο να πληρώσει σήμερα, το χρωστάς και πληρώνεται με τους λογαριασμούς του μήνα.
            </p>
          )}
          {error && <p className="text-sm font-bold text-destructive">{error}</p>}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="rounded-xl bg-white px-4 py-3 text-sm">
            <span className="font-black">Επέλεξες: </span>{rich(card.choices[decided.choice]?.label)}
          </p>
          <p className="text-sm font-bold">{rich(decided.result)}</p>
          <div className="flex flex-wrap gap-2">
            {EFFECT_LABELS.filter(([k]) => fx[k]).map(([k, emoji, label]) => (
              <span key={k} className={`rounded-full px-3 py-1 text-xs font-black ${fx[k]! > 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                <Glyph e={emoji} /> {label} {fx[k]! > 0 ? "+" : ""}{fx[k]}
              </span>
            ))}
          </div>
          {(fx["revenue"] !== undefined || fx["costs"] !== undefined) && (
            <p className="text-xs text-muted-foreground">
              Σημερινά έσοδα από πελάτες: <Coin /> {fx["revenue"] ?? 0} · Έξοδα ομάδας: <Coin /> {fx["costs"] ?? 0}
            </p>
          )}
          {(fx["missed"] ?? 0) > 0 && (
            <p className="text-xs font-bold text-[oklch(0.5_0.18_40)]">
              Έλειψες {fx["missed"]} {fx["missed"] === 1 ? "ημέρα" : "ημέρες"} και η εταιρεία έχασε λίγη φήμη και πελάτες. Έλα κάθε ημέρα.
            </p>
          )}
          {(fx["owed"] ?? 0) > 0 && (
            <p className="text-xs font-bold text-[oklch(0.5_0.18_40)]">
              Το ταμείο δεν έφτασε: χρωστάς <Coin /> {fx["owed"]}, που θα πληρωθούν στο τέλος του μήνα.
            </p>
          )}
          <div className="rounded-xl bg-[#E3F7F4] px-4 py-3 text-sm">
            <span className="font-black">Τι μαθαίνουμε: </span>{rich(decided.lesson)}
          </div>
          {decided.story && (
            <div className="rounded-xl border bg-white px-4 py-3 text-sm">
              <p className="font-black">Στον πραγματικό κόσμο: {decided.story.company}</p>
              <p className="mt-1">{rich(decided.story.text)}</p>
              <p className="mt-2">
                <span className="rounded-full bg-[#E9DEFF] px-2 py-0.5 text-xs font-black text-[#5B21D6]">
                  {decided.story.concept}
                </span>
              </p>
              <p className="mt-2 font-bold">{decided.story.principle}</p>
            </div>
          )}
          <p className="text-center text-xs font-bold text-muted-foreground">Έλα αύριο για την επόμενη απόφαση.</p>
        </div>
      )}
    </div>
  );
}

// "Remind me every morning" for founders. A browser that already gets
// notifications is linked to the founder quietly, so reminders reach it too.
export function FounderReminder() {
  const [state, setState] = useState<PushState | "idle" | "checking">("checking");

  useEffect(() => {
    if (!pushSupported()) {
      setState("unsupported");
      return;
    }
    hasSubscription().then(async (has) => {
      if (!has) return setState("idle");
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) await saveSubscription(sub);
      } catch { /* the reminder still works for the stock note */ }
      setState("subscribed");
    });
  }, []);

  if (state === "checking" || state === "unsupported") return null;
  if (state === "subscribed") {
    return (
      <p className="rounded-xl bg-green-50 px-4 py-2 text-xs font-black text-green-700">
        Θα σου θυμίζουμε κάθε πρωί να ανοίξεις το μαγαζί σου.
      </p>
    );
  }
  if (state === "denied") {
    return (
      <p className="rounded-xl bg-red-50 px-4 py-2 text-xs font-bold text-red-600">
        Οι ειδοποιήσεις είναι κλειστές στον browser σου.
      </p>
    );
  }
  return (
    <button
      onClick={async () => setState(await subscribeThisBrowser())}
      className="w-full rounded-xl bg-muted px-4 py-2 text-xs font-black hover:bg-muted/70"
    >
      {state === "error" ? "Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά" : "Θύμιζέ μου κάθε πρωί να ανοίξω το μαγαζί"}
    </button>
  );
}

type ValuePartsData = { owns: number; owes: number; profit30: number; customers: number; reputation: number; value: number };

// «Πώς βγαίνει η αξία;»: the value comes from what the company owns and owes,
// its profit of the last 30 days, and its loyal customers and reputation.
function ValueParts({ startupId, value }: { startupId: string; value: number }) {
  const [open, setOpen] = useState(false);
  const [parts, setParts] = useState<ValuePartsData | null>(null);

  useEffect(() => {
    if (!open) return;
    supabase
      .rpc("jfb_company_value_parts" as never, { p_startup_id: startupId } as never)
      .then(({ data }) => setParts((data as unknown as ValuePartsData | null) ?? null));
  }, [open, startupId, value]);

  const line = (label: string, n: number, hint?: string) => (
    <div className="flex items-start justify-between gap-3 py-1">
      <div>
        <p>{label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <p className={`whitespace-nowrap font-bold ${n < 0 ? "text-destructive" : ""}`}>
        {n < 0 ? "−" : "+"}<Coin /> {fmt(Math.abs(n))}
      </p>
    </div>
  );

  return (
    <div className="mt-3">
      <button onClick={() => setOpen((v) => !v)} className="text-sm font-bold text-[#5B21D6] underline">
        <Glyph e="🧮" /> {open ? "Κρύψε τον λογαριασμό" : "Πώς βγαίνει η αξία;"}
      </button>
      {open && parts && (
        <div className="mt-2 rounded-xl bg-muted/50 p-4 text-sm">
          <p className="text-xs text-muted-foreground">
            Όπως στον πραγματικό κόσμο, μια εταιρεία αξίζει όσο έχει και όσο κερδίζει. Αν σταματήσει να πουλάει ή πουλάει
            με ζημιά, η αξία της πέφτει.
          </p>
          <div className="mt-2 divide-y">
            {line("Ό,τι έχει", parts.owns, "Ταμείο και εξοπλισμός")}
            {parts.owes > 0 && line("Ό,τι χρωστά", -parts.owes, "Χρέη και δάνεια")}
            {line(
              "6 × το κέρδος των τελευταίων 30 ημερών",
              6 * parts.profit30,
              `Κέρδος 30 ημερών: ${fmt(parts.profit30)} KidsCoins. Πωλήσεις χωρίς ΦΠΑ, μείον υλικά, μισθούς, ΕΦΚΑ, κινήσεις και πάγια έξοδα.`,
            )}
            {line("Πιστοί πελάτες × 10", 10 * parts.customers, `${fmt(parts.customers)} πελάτες`)}
            {line("Φήμη × 4", 4 * parts.reputation, `Φήμη ${parts.reputation}/100`)}
          </div>
          <div className="mt-2 flex justify-between border-t pt-2 font-black">
            <span>Αξία εταιρείας</span>
            <span><Coin /> {fmt(parts.value)}</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Η ομάδα δεν ανεβάζει από μόνη της την αξία. Ανεβάζει την αξία μόνο αν φέρνει περισσότερες πωλήσεις από όσα
            κοστίζει.
          </p>
        </div>
      )}
    </div>
  );
}
