import { Coin, Glyph } from "@/components/glyph";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { InfoButton, InfoCard } from "@/components/glossary-info";
import type { GlossaryTerm } from "@/lib/ceo-glossary";

function Explain({ term }: { term: GlossaryTerm }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <InfoButton open={open} onToggle={() => setOpen(!open)} />
      {open && <InfoCard term={term} />}
    </>
  );
}

// "Γίνε CEO", phase 3: the founder's money tools for hard times (pay the debt,
// a bank loan, new capital from their own KidsCoins), and what a bankrupt
// company's page shows. The SQL functions check everything again.

export type FundingStartup = {
  id: string;
  name: string;
  cash: number;
  reputation: number;
  debt?: number | null;
  crisis_deadline?: string | null;
  bankrupt_at?: string | null;
  loan_principal?: number | null;
  loan_interest?: number | null;
  loan_months?: number | null;
  legal_form?: string | null;
};

const LOAN_OPTIONS = [100, 200, 300];
const CAPITAL_OPTIONS = [50, 100, 200];
const LOAN_RATE = 0.1;
const LOAN_MONTHS = 3;
const MIN_REPUTATION = 20;

const dateGr = (iso: string) =>
  new Date(iso.length === 10 ? iso + "T00:00:00" : iso).toLocaleDateString("el-GR", { day: "numeric", month: "long" });

const daysUntil = (iso: string) => Math.ceil((new Date(iso + "T23:59:59").getTime() - Date.now()) / 86400000);

function errorText(message: string) {
  if (message.includes("Not enough coins")) return "Δεν έχεις τόσα KidsCoins.";
  if (message.includes("Bank says no")) return "Η τράπεζα δε δανείζει σε εταιρεία με τόσο χαμηλή φήμη.";
  if (message.includes("Loan already open")) return "Έχεις ήδη ένα δάνειο. Πρώτα πρέπει να το ξεπληρώσεις.";
  if (message.includes("bankrupt")) return "Η εταιρεία έχει κλείσει.";
  return "Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά.";
}

export function FundingPanel({
  startup,
  childCoins,
  onChanged,
}: {
  startup: FundingStartup;
  childCoins: number;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [loanPick, setLoanPick] = useState<number | null>(null);

  const debt = startup.debt ?? 0;
  const atomiki = startup.legal_form === "atomiki";
  const loanOpen = (startup.loan_months ?? 0) > 0;
  const loanLeft = (startup.loan_principal ?? 0) + (startup.loan_interest ?? 0);

  async function run(fn: string, args: Record<string, unknown>, okText: string) {
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.rpc(fn as never, args as never);
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: errorText(error.message) });
      return;
    }
    setMsg({ ok: true, text: okText });
    setLoanPick(null);
    onChanged();
  }

  return (
    <section className="space-y-4 rounded-3xl border bg-card p-5 shadow-sm">
      <h3 className="text-lg font-black">Χρηματοδότηση</h3>

      {debt > 0 && (
        <div className="rounded-2xl border-2 border-destructive bg-red-50 p-4 text-sm">
          <p className="text-base font-black text-destructive">
            Κρίση ρευστότητας <Explain term="debt" />
          </p>
          <p className="mt-1">
            Η εταιρεία χρωστάει <b>{debt} <Coin /></b> από τους λογαριασμούς του μήνα.
            {startup.crisis_deadline && (
              <>
                {" "}
                Πρέπει να το πληρώσεις μέχρι τις <b>{dateGr(startup.crisis_deadline)}</b>
                {daysUntil(startup.crisis_deadline) >= 0 && ` (σου μένουν ${Math.max(daysUntil(startup.crisis_deadline), 0)} ημέρες)`}, αλλιώς η
                εταιρεία πτωχεύει.
              </>
            )}
          </p>
          <p className="mt-2">
            {atomiki
              ? "Τι μπορείς να κάνεις: να πληρώσεις από το ταμείο, να πάρεις δάνειο ή να βάλεις δικά σου KidsCoins. Προσοχή: η επιχείρησή σου είναι ατομική, οπότε αν πτωχεύσει, το χρέος θα πληρωθεί από τα δικά σου KidsCoins."
              : "Τι μπορείς να κάνεις: να πληρώσεις από το ταμείο, να πάρεις δάνειο, να βάλεις δικά σου KidsCoins ή να ανοίξεις γύρο χρηματοδότησης για να μπουν επενδυτές."}
          </p>
          <Button
            className="mt-3 rounded-full"
            disabled={busy || startup.cash <= 0}
            onClick={() =>
              run(
                "jfb_pay_company_debt",
                { p_startup_id: startup.id },
                startup.cash >= debt ? "Πλήρωσες όλο το χρέος. Η κρίση πέρασε!" : "Πλήρωσες ό,τι είχε το ταμείο. Χρωστάς ακόμη το υπόλοιπο.",
              )
            }
          >
            {startup.cash <= 0
              ? "Το ταμείο είναι άδειο"
              : `Πλήρωσε ${Math.min(startup.cash, debt)} KidsCoins από το ταμείο`}
          </Button>
        </div>
      )}

      {/* Bank loan */}
      <div className="rounded-2xl bg-muted/50 p-4 text-sm">
        <p className="font-black">
          Δάνειο από την τράπεζα <Explain term="loan" />
        </p>
        {loanOpen ? (
          <p className="mt-1">
            Έχεις δάνειο. Χρωστάς στην τράπεζα <b>{loanLeft} <Coin /></b> μαζί με τον τόκο, σε {startup.loan_months}{" "}
            {startup.loan_months === 1 ? "δόση" : "δόσεις"} που πληρώνονται με τους λογαριασμούς κάθε μήνα.
          </p>
        ) : (
          <>
            <p className="mt-1 text-muted-foreground">
              Η τράπεζα σού δίνει χρήματα τώρα και τα επιστρέφεις σε {LOAN_MONTHS} μήνες, με τόκο {LOAN_RATE * 100}%. Ο τόκος είναι το «ενοίκιο»
              των χρημάτων και μετράει ως έξοδο.
            </p>
            {startup.reputation < MIN_REPUTATION ? (
              <p className="mt-2 font-bold text-destructive">
                Η φήμη της εταιρείας είναι κάτω από {MIN_REPUTATION}, γι' αυτό η τράπεζα δε σου δανείζει. Οι τράπεζες δανείζουν σε όσους
                εμπιστεύονται.
              </p>
            ) : (
              <>
                <div className="mt-3 flex flex-wrap gap-2">
                  {LOAN_OPTIONS.map((a) => (
                    <button
                      key={a}
                      onClick={() => setLoanPick(a)}
                      className={`rounded-full px-4 py-2 font-black ${loanPick === a ? "bg-[#7B3FF2] text-white" : "bg-white ring-1 ring-border"}`}
                    >
                      {a} <Coin />
                    </button>
                  ))}
                </div>
                {loanPick && (
                  <div className="mt-3 rounded-xl bg-white p-3">
                    <p>
                      Παίρνεις <b>{loanPick} <Coin /></b> τώρα και επιστρέφεις <b>{loanPick + Math.round(loanPick * LOAN_RATE)} <Coin /></b>, σε{" "}
                      {LOAN_MONTHS} δόσεις των περίπου {Math.ceil((loanPick * (1 + LOAN_RATE)) / LOAN_MONTHS)} <Coin /> τον μήνα.
                    </p>
                    <Button
                      className="mt-2 rounded-full"
                      disabled={busy}
                      onClick={() =>
                        run("jfb_take_loan", { p_startup_id: startup.id, p_amount: loanPick }, `Η τράπεζα έβαλε ${loanPick} KidsCoins στο ταμείο.`)
                      }
                    >
                      Παίρνω το δάνειο
                    </Button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* Founder's own capital */}
      <div className="rounded-2xl bg-muted/50 p-4 text-sm">
        <p className="font-black">
          Βάλε δικά σου KidsCoins{atomiki ? "" : " (αύξηση κεφαλαίου)"} <Explain term="capital" />
        </p>
        <p className="mt-1 text-muted-foreground">
          {atomiki
            ? "Βάζεις δικά σου KidsCoins στο ταμείο της επιχείρησης. Η ατομική επιχείρηση δεν έχει μερίδια, οπότε είναι όλη δική σου έτσι κι αλλιώς."
            : "Βάζεις δικά σου KidsCoins στο ταμείο της εταιρείας και παίρνεις νέα μερίδια. Η εταιρεία δεν τα επιστρέφει· αν πτωχεύσει, τα χάνεις."}{" "}
          Έχεις <Coin /> {childCoins}.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {CAPITAL_OPTIONS.map((a) => (
            <Button
              key={a}
              variant="outline"
              className="rounded-full"
              disabled={busy || childCoins < a}
              onClick={() =>
                run("jfb_add_founder_capital", { p_startup_id: startup.id, p_coins: a }, atomiki ? `Έβαλες ${a} KidsCoins στο ταμείο της επιχείρησης.` : `Έβαλες ${a} KidsCoins στην εταιρεία και πήρες νέα μερίδια.`)
              }
            >
              +{a} <Coin />
            </Button>
          ))}
        </div>
      </div>

      {msg && (
        <p className={`rounded-xl px-4 py-3 text-sm font-bold ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-destructive"}`}>
          {msg.text}
        </p>
      )}
    </section>
  );
}

type ClosedMonth = { month: string; profit: number | null; unpaid: number };

// A bankrupt company: what happened and what to learn from it.
export function BankruptReport({ startup, isFounder }: { startup: FundingStartup; isFounder: boolean }) {
  const [months, setMonths] = useState<ClosedMonth[]>([]);

  useEffect(() => {
    if (!isFounder) return;
    supabase
      .from("jfb_startup_books" as never)
      .select("month, profit, unpaid")
      .eq("startup_id", startup.id)
      .not("closed_at", "is", null)
      .order("month", { ascending: true })
      .then(({ data }) => setMonths((data ?? []) as unknown as ClosedMonth[]));
  }, [startup.id, isFounder]);

  return (
    <section className="space-y-4 rounded-3xl border-2 border-[#4B3F66] bg-[#EFE7FF] p-6">
      <p className="text-4xl"><Glyph e="🪦" /></p>
      <h3 className="text-2xl font-black">
        Η εταιρεία πτώχευσε <Explain term="bankruptcy" />
      </h3>
      <p className="text-sm">
        {startup.bankrupt_at && <>Στις {dateGr(startup.bankrupt_at)} </>}
        η {startup.name} έκλεισε, γιατί είχε χρέος που δεν πληρώθηκε μέσα σε 7 ημέρες. Η αξία της έγινε 0
        {startup.legal_form === "atomiki" ? "." : " και οι επενδυτές της έχασαν τα μερίδιά τους."}
      </p>

      {isFounder && (
        <>
          {startup.legal_form === "atomiki" ? (
            <p className="rounded-xl bg-white px-4 py-3 text-sm">
              <Glyph e="⚠️" /> Ήταν <b>ατομική επιχείρηση</b>, δηλαδή με <b>απεριόριστη ευθύνη</b>: όταν πτωχεύει, το χρέος της πληρώνεται από τα
              χρήματα του ιδρυτή. Γι' αυτό το χρέος πληρώθηκε από τα δικά σου KidsCoins. Την επόμενη φορά σκέψου αν σε συμφέρει μια ΙΚΕ.
            </p>
          ) : (
            <p className="rounded-xl bg-white px-4 py-3 text-sm">
              Τα δικά σου KidsCoins είναι ασφαλή. Η εταιρεία ήταν ΙΚΕ, δηλαδή εταιρεία <b>περιορισμένης ευθύνης</b>: όταν πτωχεύει, χάνονται
              τα χρήματα της εταιρείας, όχι του ιδρυτή.
            </p>
          )}

          {months.length > 0 && (
            <div className="rounded-xl bg-white px-4 py-3 text-sm">
              <p className="font-black">Οι μήνες της εταιρείας</p>
              {months.map((m) => (
                <p key={m.month} className="mt-1 flex justify-between gap-3">
                  <span>{new Date(m.month + "T00:00:00").toLocaleDateString("el-GR", { month: "long", year: "numeric" })}</span>
                  <span className={(m.profit ?? 0) < 0 ? "text-destructive" : "text-green-700"}>
                    {(m.profit ?? 0) >= 0 ? `κέρδος ${m.profit ?? 0}` : `ζημιά ${Math.abs(m.profit ?? 0)}`} <Coin />
                    {m.unpaid > 0 && ` · χρέος ${m.unpaid}`}
                  </span>
                </p>
              ))}
            </div>
          )}

          <div className="rounded-xl bg-white px-4 py-3 text-sm">
            <p className="font-black">Τι μαθαίνουμε</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li>Κράτα πάντα χρήματα στο ταμείο για τους λογαριασμούς του μήνα: ενοίκιο, ΦΠΑ, φόρους.</li>
              <li>Οι ημέρες που λείπεις κοστίζουν: η εταιρεία χάνει πελάτες, αλλά τα έξοδα συνεχίζονται.</li>
              <li>Σε μια κρίση ζήτα βοήθεια νωρίς: δάνειο, νέο κεφάλαιο ή επενδυτές.</li>
              <li>Πριν από μια μεγάλη αγορά, σκέψου τι θα γίνει αν έρθει ένα απρόοπτο.</li>
            </ul>
          </div>

          <div className="rounded-xl bg-white px-4 py-3 text-sm">
            <p className="font-black">Στον πραγματικό κόσμο: Henry Ford</p>
            <p className="mt-1">
              Η πρώτη εταιρεία αυτοκινήτων του Henry Ford, η Detroit Automobile Company, έκλεισε το 1901, χωρίς να έχει πουλήσει πολλά
              αυτοκίνητα. Ο Ford έμαθε από τα λάθη του και το 1903 ίδρυσε τη Ford Motor Company, μια από τις μεγαλύτερες εταιρείες του
              κόσμου.
            </p>
            <p className="mt-2 font-bold">Η αποτυχία δεν είναι το τέλος. Είναι μάθημα για την επόμενη προσπάθεια.</p>
          </div>

          <Link to="/build">
            <Button className="h-12 w-full rounded-full font-black">Ίδρυσε μια νέα εταιρεία</Button>
          </Link>
        </>
      )}
    </section>
  );
}
