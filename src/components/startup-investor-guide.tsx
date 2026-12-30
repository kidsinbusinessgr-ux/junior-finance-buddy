import { Coin } from "@/components/glyph";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { sharePrice } from "@/components/startup-investors";

// What an investor needs before putting KidsCoins into a startup:
// 1. the company's numbers (InvestorNumbers),
// 2. what the percentage they buy means (StakeScenarios),
// 3. a short check that they read them (InvestQuiz).

export type MonthNumbers = {
  month: string;
  closed: boolean;
  net_sales: number;
  costs: number | null;
  profit: number | null;
  tax: number | null;
  result: number | null;
};

type GuideStartup = {
  id: string;
  name: string;
  problem: string;
  valuation: number;
  total_shares: number;
  cash: number;
  customers: number;
  debt?: number | null;
};

const fmt = (n: number, digits = 0) =>
  n.toLocaleString("el-GR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

const MONTHS = [
  "Ιανουάριος", "Φεβρουάριος", "Μάρτιος", "Απρίλιος", "Μάιος", "Ιούνιος",
  "Ιούλιος", "Αύγουστος", "Σεπτέμβριος", "Οκτώβριος", "Νοέμβριος", "Δεκέμβριος",
];
const monthName = (iso: string) => {
  const d = new Date(iso + "T00:00:00");
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

// Monthly totals (closed months and the running one), newest first.
export function useStartupNumbers(startupId: string) {
  const [months, setMonths] = useState<MonthNumbers[]>([]);
  const [dividends, setDividends] = useState<{ total: number; count: number }>({ total: 0, count: 0 });
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    Promise.all([
      supabase.rpc("jfb_startup_public_numbers" as never, { p_startup_id: startupId } as never),
      supabase.from("jfb_startup_dividends" as never).select("total").eq("startup_id", startupId),
    ]).then(([{ data: m }, { data: d }]) => {
      setMonths((m ?? []) as unknown as MonthNumbers[]);
      const rows = (d ?? []) as { total: number }[];
      setDividends({ total: rows.reduce((sum, r) => sum + r.total, 0), count: rows.length });
      setLoaded(true);
    });
  }, [startupId]);
  return { months, dividends, loaded };
}

function Trend({ now, before }: { now: number; before: number | undefined }) {
  if (before === undefined || now === before) return null;
  return now > before ? <span className="text-green-700"> ↑</span> : <span className="text-red-600"> ↓</span>;
}

// 1. The company's numbers, for everyone who looks at the startup.
export function InvestorNumbers({
  startup,
  months,
  dividends,
}: {
  startup: GuideStartup;
  months: MonthNumbers[];
  dividends: { total: number; count: number };
}) {
  const running = months.find((m) => !m.closed);
  const closed = months.filter((m) => m.closed).slice(0, 3);
  const debt = startup.debt ?? 0;

  return (
    <div id="startup-numbers" className="scroll-mt-6 rounded-2xl border bg-card p-6">
      <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Τα νούμερα της εταιρείας</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Πριν επενδύσεις, δες αν η εταιρεία πουλάει και αν της μένουν χρήματα μετά τα έξοδα.
      </p>

      {closed.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-1 pr-2 font-bold">Μήνας</th>
                <th className="py-1 pr-2 text-right font-bold">Πωλήσεις</th>
                <th className="py-1 pr-2 text-right font-bold">Έξοδα</th>
                <th className="py-1 text-right font-bold">Κέρδος ή ζημιά</th>
              </tr>
            </thead>
            <tbody>
              {closed.map((m, i) => {
                const prev = closed[i + 1];
                const result = m.result ?? 0;
                return (
                  <tr key={m.month} className="border-t">
                    <td className="py-2 pr-2 font-bold">{monthName(m.month)}</td>
                    <td className="py-2 pr-2 text-right"><Coin /> {fmt(m.net_sales)}<Trend now={m.net_sales} before={prev?.net_sales} /></td>
                    <td className="py-2 pr-2 text-right"><Coin /> {fmt(m.costs ?? 0)}</td>
                    <td className={`py-2 text-right font-black ${result >= 0 ? "text-green-700" : "text-red-600"}`}>
                      {result >= 0 ? "+" : "−"}<Coin /> {fmt(Math.abs(result))}
                      <Trend now={result} before={prev?.result ?? undefined} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">
            Πωλήσεις χωρίς ΦΠΑ. Το κέρδος είναι μετά τον φόρο. Τα βελάκια δείχνουν αν ανέβηκε ή έπεσε σε σύγκριση με τον προηγούμενο μήνα.
          </p>
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-muted/50 px-4 py-3 text-sm">
          Η εταιρεία δεν έχει κλείσει ακόμη ολόκληρο μήνα, οπότε δεν ξέρουμε αν βγάζει κέρδος. Μια νέα εταιρεία είναι πιο
          αβέβαιη επένδυση.
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-muted/50 p-3">
          <p className="text-xs font-bold text-muted-foreground">Πωλήσεις αυτόν τον μήνα</p>
          <p className="mt-0.5 text-lg font-black"><Coin /> {fmt(running?.net_sales ?? 0)}</p>
          <p className="text-[11px] text-muted-foreground">μέχρι σήμερα</p>
        </div>
        <div className="rounded-xl bg-muted/50 p-3">
          <p className="text-xs font-bold text-muted-foreground">Χρέη</p>
          <p className={`mt-0.5 text-lg font-black ${debt > 0 ? "text-red-600" : ""}`}><Coin /> {fmt(debt)}</p>
          <p className="text-[11px] text-muted-foreground">{debt > 0 ? "πρέπει να τα πληρώσει" : "δε χρωστά"}</p>
        </div>
        <div className="rounded-xl bg-muted/50 p-3">
          <p className="text-xs font-bold text-muted-foreground">Μερίσματα</p>
          <p className="mt-0.5 text-lg font-black"><Coin /> {fmt(dividends.total)}</p>
          <p className="text-[11px] text-muted-foreground">
            {dividends.count === 0 ? "δεν έχει μοιράσει ακόμη" : `σε ${dividends.count} ${dividends.count === 1 ? "φορά" : "φορές"}`}
          </p>
        </div>
      </div>
    </div>
  );
}

// How big a stake a number of coins buys now.
export function stakeFor(startup: { valuation: number; total_shares: number }, coins: number) {
  const newShares = coins / sharePrice(startup);
  return (newShares / (Number(startup.total_shares) + newShares)) * 100;
}

// 2. What the percentage means, shown while the child picks an amount.
export function StakeScenarios({ startup, coins }: { startup: GuideStartup; coins: number }) {
  const pct = stakeFor(startup, coins);
  const pctText = fmt(pct, pct < 1 ? 2 : 1);
  return (
    <div className="rounded-xl border bg-white p-4 text-sm">
      <p className="font-black">Τι σημαίνει το ποσοστό σου;</p>
      <p className="mt-1">
        Με <Coin /> {coins} γίνεσαι ιδιοκτήτης του <b>{pctText}%</b> της «{startup.name}». Δηλαδή από κάθε 100 κομμάτια της
        εταιρείας, τα {pctText} θα είναι δικά σου.
      </p>
      <ul className="mt-3 space-y-1.5">
        <li>Αν η εταιρεία μοιράσει μέρισμα <Coin /> 100, παίρνεις το {pctText}%, δηλαδή περίπου <Coin /> {fmt(pct, 1)}.</li>
        <li>Αν η αξία της διπλασιαστεί, το μερίδιό σου αξίζει περίπου <Coin /> {fmt(coins * 2)}.</li>
        <li>Αν η αξία της πέσει στο μισό, το μερίδιό σου αξίζει περίπου <Coin /> {fmt(Math.floor(coins / 2))}.</li>
        <li>Αν η εταιρεία πτωχεύσει, χάνεις και τα <Coin /> {coins}.</li>
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Δε σου υπόσχεται κανείς κέρδος. Γι' αυτό μοιράζουμε τα χρήματά μας σε πολλές εταιρείες.
      </p>
    </div>
  );
}

type Question = { q: string; options: string[]; answer: number; hint: string };

const shuffle = <T,>(items: T[], seed: number) =>
  items
    .map((item, i) => ({ item, k: Math.sin(seed * 9301 + i * 49297) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.item);

// All options look alike (capital first letter, no final full stop), so the
// right one cannot be spotted by its punctuation.
const short = (text: string) => {
  const clean = text.trim().replace(/[.!;·…]+$/u, "");
  const cut = clean.length > 90 ? clean.slice(0, 88).trimEnd() + "…" : clean;
  return cut.charAt(0).toLocaleUpperCase("el-GR") + cut.slice(1);
};

// 3. Three questions about this startup before the invest button opens.
export function InvestQuiz({
  startup,
  months,
  coins,
  onPassed,
}: {
  startup: GuideStartup;
  months: MonthNumbers[];
  coins: number;
  onPassed: () => void;
}) {
  const [others, setOthers] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<(number | null)[]>([null, null, null]);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    supabase
      .from("startups")
      .select("problem")
      .neq("id", startup.id)
      .limit(20)
      .then(({ data }) => {
        const own = startup.problem.trim().toLowerCase();
        const texts = ((data ?? []) as { problem: string }[])
          .map((r) => r.problem?.trim())
          .filter((t): t is string => Boolean(t) && t.toLowerCase() !== own);
        setOthers(Array.from(new Set(texts)));
      });
  }, [startup.id, startup.problem]);

  const questions = useMemo<Question[]>(() => {
    const seed = startup.id.charCodeAt(0) + startup.id.charCodeAt(1);
    const list: Question[] = [];

    // Q1: the problem it solves (only when there are other startups to compare).
    if (others && others.length >= 2 && startup.problem.trim()) {
      const wrong = shuffle(others, seed).slice(0, 2).map(short);
      const opts = shuffle([short(startup.problem.trim()), ...wrong], seed + 1);
      list.push({
        q: "Ποιο πρόβλημα λύνει αυτή η εταιρεία;",
        options: opts,
        answer: opts.indexOf(short(startup.problem.trim())),
        hint: "Διάβασε την κάρτα «Το πρόβλημα» πιο κάτω.",
      });
    }

    // Q2: profit or loss in the last closed month, or else its customers.
    const lastClosed = months.find((m) => m.closed);
    if (lastClosed) {
      const opts = ["Είχε κέρδος", "Είχε ζημιά"];
      list.push({
        q: `Τον τελευταίο μήνα που έκλεισε (${monthName(lastClosed.month)}) η εταιρεία είχε κέρδος ή ζημιά;`,
        options: opts,
        answer: (lastClosed.result ?? 0) >= 0 ? 0 : 1,
        hint: "Κοίτα τη στήλη «Κέρδος ή ζημιά» στην κάρτα «Τα νούμερα της εταιρείας».",
      });
    } else {
      const c = startup.customers;
      const values = Array.from(new Set([c, c * 2 + 5, Math.floor(c / 2) + 3])).slice(0, 3);
      const opts = shuffle(values, seed + 2).map((v) => `${fmt(v)} πελάτες`);
      list.push({
        q: "Πόσους πελάτες έχει η εταιρεία;",
        options: opts,
        answer: opts.indexOf(`${fmt(c)} πελάτες`),
        hint: "Κοίτα το «Πελάτες» στα στοιχεία της εταιρείας πιο πάνω.",
      });
    }

    // Q3: the stake these coins buy.
    const pct = stakeFor(startup, coins);
    const digits = pct < 1 ? 2 : 1;
    const right = `${fmt(pct, digits)}%`;
    const wrongs = [`${fmt(coins)}%`, `${fmt(Math.min(pct * 10, 99), digits)}%`, `${fmt(pct / 10, digits + 1)}%`];
    const opts = shuffle(Array.from(new Set([right, ...wrongs])).slice(0, 3), seed + 3);
    list.push({
      q: `Με ${coins} KidsCoins, τι ποσοστό της εταιρείας θα αποκτήσεις;`,
      options: opts,
      answer: opts.indexOf(right),
      hint: "Δες το «Τι σημαίνει το ποσοστό σου;» πιο πάνω.",
    });
    return list;
  }, [others, months, startup, coins]);

  useEffect(() => {
    setPicked(questions.map(() => null));
    setChecked(false);
  }, [questions]);

  if (others === null) return null;

  const allAnswered = picked.length === questions.length && picked.every((p) => p !== null);
  const allRight = questions.every((q, i) => picked[i] === q.answer);

  const check = () => {
    setChecked(true);
    if (allRight) onPassed();
  };

  return (
    <div className="rounded-xl border-2 border-dashed border-[#0F8A7E] bg-white p-4 text-sm">
      <p className="font-black">Ξέρω σε τι επενδύω</p>
      <p className="mt-1 text-xs text-muted-foreground">Ένας καλός επενδυτής διαβάζει πρώτα τα στοιχεία. Απάντησε σωστά για να ανοίξει το κουμπί.</p>
      <div className="mt-3 space-y-4">
        {questions.map((q, qi) => {
          const wrong = checked && picked[qi] !== null && picked[qi] !== q.answer;
          return (
            <div key={q.q}>
              <p className="font-bold">{qi + 1}. {q.q}</p>
              <div className="mt-2 grid gap-2">
                {q.options.map((o, oi) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => {
                      setChecked(false);
                      setPicked((p) => p.map((v, i) => (i === qi ? oi : v)));
                    }}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      picked[qi] === oi ? "border-[#0F8A7E] bg-[#E3F7F4] font-bold" : "hover:bg-muted"
                    }`}
                  >
                    {o}
                  </button>
                ))}
              </div>
              {wrong && <p className="mt-1 text-xs font-bold text-[oklch(0.5_0.18_40)]">Όχι ακριβώς. {q.hint}</p>}
            </div>
          );
        })}
      </div>
      <button
        type="button"
        disabled={!allAnswered}
        onClick={check}
        className="mt-4 w-full rounded-full border-2 border-[#0F8A7E] py-2 font-black text-[#0F6E64] disabled:opacity-40"
      >
        Έλεγξε τις απαντήσεις μου
      </button>
    </div>
  );
}
