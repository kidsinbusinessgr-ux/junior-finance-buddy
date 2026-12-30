import { Glyph } from "@/components/glyph";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MONTHLY_COSTS, profitTax, type LegalForm } from "@/lib/ceo";
import type { GlossaryTerm } from "@/lib/ceo-glossary";
import { InfoButton, InfoCard } from "@/components/glossary-info";

// The company's monthly books (jfb_startup_books), for the founder and their
// parent: what came in, what went out, the VAT and the tax. A running month
// shows an estimate of what the end of the month will bring.

type Books = {
  month: string;
  sales: number;
  vat: number;
  wages: number;
  efka: number;
  materials: number;
  other: number;
  setup: number;
  rent: number;
  power: number;
  accountant: number;
  gemi: number;
  profit: number | null;
  tax: number;
  carried: number;
  fine: number;
  paid: number;
  unpaid: number;
  closed_at: string | null;
  equipment: number;
  depreciation: number;
  owed: number;
  loan_in: number;
  loan_paid: number;
  interest: number;
  capital_in: number;
  debt_paid: number;
};

/** Equipment loses this share of its value every month (same as the SQL). */
const DEPRECIATION_RATE = 0.05;

const monthName = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("el-GR", { month: "long", year: "numeric" });

const c = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n)} KidsCoins`;

function Line({
  label,
  value,
  hint,
  strong,
  term,
}: {
  label: string;
  value: number;
  hint?: string | undefined;
  strong?: boolean;
  term?: GlossaryTerm;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={strong ? "border-t border-border pt-0.5" : ""}>
      <div className={`flex items-baseline justify-between gap-3 py-1.5 ${strong ? "font-black" : ""}`}>
        <span>
          {label}
          {hint && <span className="ml-1 text-xs font-normal text-muted-foreground">({hint})</span>}
          {term && <InfoButton open={open} onToggle={() => setOpen(!open)} />}
        </span>
        <span className={`shrink-0 ${value < 0 ? "text-[oklch(0.5_0.18_25)]" : ""}`}>{c(value)}</span>
      </div>
      {open && term && <InfoCard term={term} />}
    </div>
  );
}

function TermNote({ term, label }: { term: GlossaryTerm; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <InfoButton open={open} onToggle={() => setOpen(!open)} label={label} />
      {open && <InfoCard term={term} />}
    </>
  );
}

function Statement({
  b,
  startCreated,
  equipmentValue,
  interestDue,
  legalForm,
}: {
  b: Books;
  startCreated: string;
  equipmentValue: number;
  interestDue: number;
  legalForm: LegalForm;
}) {
  const open = !b.closed_at;
  // A running month: the fixed costs are still to come.
  const fixed = open ? MONTHLY_COSTS : { rent: b.rent, power: b.power, accountant: b.accountant };
  const birthdayGemi =
    open && new Date(startCreated).getMonth() === new Date(b.month + "T00:00:00").getMonth() && startCreated < b.month ? 30 : 0;
  const gemi = open ? birthdayGemi : b.gemi;
  const dep = open ? Math.ceil(equipmentValue * DEPRECIATION_RATE) : b.depreciation;
  const interest = open ? interestDue : b.interest;
  const net = b.sales - b.vat;
  const profit = open
    ? net - (b.materials ?? 0) - b.wages - b.efka + b.other - b.setup - fixed.rent - fixed.power - fixed.accountant - gemi - dep - interest
    : (b.profit ?? 0);
  const tax = open ? profitTax(legalForm, profit) : b.tax;

  return (
    <div className="text-sm">
      <p className="mb-1 text-xs font-black uppercase tracking-wider text-muted-foreground">Έσοδα</p>
      <Line label="Πωλήσεις" value={b.sales} hint="με ΦΠΑ" term="sales" />
      <Line label="ΦΠΑ 24% μέσα στις πωλήσεις" value={-b.vat} hint="ανήκει στο κράτος" term="vat" />
      <Line label="Καθαρές πωλήσεις" value={net} strong term="net" />

      <p className="mb-1 mt-4 text-xs font-black uppercase tracking-wider text-muted-foreground">Έξοδα</p>
      {(b.materials ?? 0) > 0 && <Line label="Υλικά" value={-b.materials} hint="για τα κομμάτια που πουλήθηκαν" term="materials" />}
      <Line label="Μισθοί" value={-b.wages} term="wages" />
      <Line label="ΕΦΚΑ" value={-b.efka} hint="εισφορές εργαζομένων" term="efka" />
      {b.other !== 0 && <Line label="Αποφάσεις της ημέρας" value={b.other} term="decisions" />}
      {b.setup > 0 && <Line label="Ίδρυση" value={-b.setup} hint="ΓΕΜΗ και λογιστής" term="setup" />}
      <Line label="Ενοίκιο" value={-fixed.rent} term="rent" />
      <Line label="Ρεύμα" value={-fixed.power} term="power" />
      <Line label="Λογιστής" value={-fixed.accountant} term="accountant" />
      {gemi > 0 && <Line label="Ετήσιο τέλος ΓΕΜΗ" value={-gemi} term="gemi" />}
      {dep > 0 && <Line label="Απόσβεση εξοπλισμού" value={-dep} hint="5% τον μήνα, δε βγαίνει από το ταμείο" term="depreciation" />}
      {interest > 0 && <Line label="Τόκος δανείου" value={-interest} hint="το «ενοίκιο» των χρημάτων" term="interest" />}
      <Line label={profit >= 0 ? "Κέρδος πριν τον φόρο" : "Ζημιά"} value={profit} strong term="profit" />
      <Line label={legalForm === "atomiki" ? "Φόρος κερδών (κλίμακα 9%–44%)" : "Φόρος κερδών 22%"} value={-tax} hint={profit > 0 ? undefined : "χωρίς κέρδος δεν πληρώνεις"} term="tax" />
      <Line label="Καθαρό αποτέλεσμα" value={profit - tax} strong term="result" />

      {b.equipment > 0 && (
        <p className="mt-4 rounded-xl bg-[#EFE7FF] px-3 py-2">
          Αυτόν τον μήνα αγόρασες εξοπλισμό {c(b.equipment)}. Είναι επένδυση, γι' αυτό δε μετράει ολόκληρος ως έξοδο του μήνα. Κάθε
          μήνα χάνει το 5% της αξίας του (απόσβεση) και αυτό μετράει ως έξοδο.
        </p>
      )}
      {(b.loan_in > 0 || b.capital_in > 0 || b.debt_paid > 0 || b.loan_paid > 0) && (
        <div className="mt-4 rounded-xl bg-[#E9DEFF] px-3 py-2">
          <p className="mb-1 text-xs font-black uppercase tracking-wider text-muted-foreground">
            Χρηματοδότηση <TermNote term="funding" label="Τι είναι;" />
          </p>
          {b.loan_in > 0 && <Line label="Δάνειο από την τράπεζα" value={b.loan_in} hint="δεν είναι έσοδο, θα το επιστρέψεις" term="loan" />}
          {b.capital_in > 0 && <Line label="Νέο κεφάλαιο από τον ιδρυτή" value={b.capital_in} hint="δεν είναι έσοδο" term="capital" />}
          {b.loan_paid > 0 && <Line label="Δόση δανείου (κεφάλαιο)" value={-b.loan_paid} />}
          {b.debt_paid > 0 && <Line label="Πληρωμή παλιού χρέους" value={-b.debt_paid} />}
        </div>
      )}
      {b.owed > 0 && (
        <p className="mt-4 rounded-xl bg-[#FFF4D6] px-3 py-2 font-bold">
          <Glyph e="⚠️" /> Από απρόοπτα χρωστάς {c(b.owed)}, γιατί το ταμείο δεν έφτανε. Πληρώνονται με τους λογαριασμούς του μήνα.
        </p>
      )}
      {!open && (
        <div className="mt-4 rounded-xl bg-muted px-3 py-2">
          <p>
            Στο κλείσιμο του μήνα πλήρωσες από το ταμείο <b>{c(b.paid)}</b>: ΦΠΑ, ενοίκιο, ρεύμα, λογιστή
            {b.gemi > 0 && ", ΓΕΜΗ"}
            {b.tax > 0 && ", φόρο"}
            {b.interest > 0 && ", τη δόση του δανείου"}
            {b.owed > 0 && " και τα χρέη από απρόοπτα"}
            {b.carried > 0 && `, μαζί με το χρέος του προηγούμενου μήνα (${c(b.carried)}) και πρόστιμο ${c(b.fine)}`}.
          </p>
          {b.unpaid > 0 && (
            <p className="mt-1 font-bold text-[oklch(0.5_0.18_25)]">
              <Glyph e="⚠️" /> Το ταμείο δεν έφτασε. Χρωστάς {c(b.unpaid)} και η φήμη σου έπεσε. Έχεις 7 ημέρες να το πληρώσεις, αλλιώς η εταιρεία πτωχεύει.{" "}
              <TermNote term="debt" label="Χρέος και πρόστιμο" /> <TermNote term="bankruptcy" label="Πτώχευση" />
            </p>
          )}
        </div>
      )}
      {open && (
        <p className="mt-4 rounded-xl bg-muted px-3 py-2">
          Ο μήνας δεν έχει τελειώσει ακόμη. Το ενοίκιο, το ρεύμα, ο λογιστής, ο ΦΠΑ ({c(b.vat)}) και ο φόρος πληρώνονται από το ταμείο στο
          τέλος του μήνα, γι' αυτό κράτα χρήματα στην άκρη.
        </p>
      )}
    </div>
  );
}

export function CompanyBooks({
  startupId,
  createdAt,
  equipmentValue = 0,
  interestDue = 0,
  legalForm = "ike",
}: {
  startupId: string;
  createdAt: string;
  equipmentValue?: number;
  interestDue?: number;
  legalForm?: LegalForm;
}) {
  const [rows, setRows] = useState<Books[] | null>(null);
  const [pick, setPick] = useState(0);

  useEffect(() => {
    supabase
      .from("jfb_startup_books" as never)
      .select("*")
      .eq("startup_id", startupId)
      .order("month", { ascending: false })
      .limit(12)
      .then(({ data }) => setRows((data ?? []) as unknown as Books[]));
  }, [startupId]);

  if (!rows) return null;
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  // A month with no played day yet still has its fixed costs.
  const list: Books[] = rows.some((r) => r.month === thisMonth)
    ? rows
    : [
        {
          month: thisMonth, sales: 0, vat: 0, wages: 0, efka: 0, materials: 0, other: 0, setup: 0, rent: 0, power: 0,
          accountant: 0, gemi: 0, profit: null, tax: 0, carried: 0, fine: 0, paid: 0, unpaid: 0, closed_at: null,
          equipment: 0, depreciation: 0, owed: 0, loan_in: 0, loan_paid: 0, interest: 0, capital_in: 0, debt_paid: 0,
        },
        ...rows,
      ];
  const b = list[Math.min(pick, list.length - 1)]!;

  return (
    <section className="rounded-3xl border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-black">Τα βιβλία της εταιρείας</h3>
        {list.length > 1 && (
          <select
            value={pick}
            onChange={(e) => setPick(Number(e.target.value))}
            className="rounded-xl border bg-background px-3 py-1.5 text-sm"
            aria-label="Μήνας"
          >
            {list.map((r, i) => (
              <option key={r.month} value={i}>
                {monthName(r.month)}
                {r.closed_at ? "" : " (τρέχει)"}
              </option>
            ))}
          </select>
        )}
      </div>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">
        {monthName(b.month)}
        {b.closed_at ? ": κλεισμένος μήνας." : ": μέχρι σήμερα, με εκτίμηση για το τέλος του μήνα."} Τα βιβλία τα βλέπεις μόνο εσύ και ο
        γονιός σου.
      </p>
      <Statement b={b} startCreated={createdAt} equipmentValue={equipmentValue} interestDue={interestDue} legalForm={legalForm} />
    </section>
  );
}
