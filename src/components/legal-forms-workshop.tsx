import { Glyph } from "@/components/glyph";
import { useState } from "react";
import { useLessonWork } from "@/hooks/useLessonWork";
import { SaveNote } from "@/components/brainstorm-workshop";

// Lesson 12 (Ποια μορφή εταιρείας;) workshop: five short stories, each with
// the legal form that fits best, and a calculator that compares the profit tax
// of an ατομική επιχείρηση with a ΙΚΕ (Greek rates for 2026, simplified: no
// ΕΦΚΑ, no discounts for young people or families).

type Form = "atomiki" | "oe" | "ee" | "ike" | "ae";

const FORMS: { id: Form; label: string }[] = [
  { id: "atomiki", label: "Ατομική" },
  { id: "oe", label: "ΟΕ" },
  { id: "ee", label: "ΕΕ" },
  { id: "ike", label: "ΙΚΕ" },
  { id: "ae", label: "ΑΕ" },
];

const STORIES: { text: string; best: Form; why: string }[] = [
  {
    text: "Η Μαρία φτιάχνει μόνη της βραχιόλια και τα πουλάει στη γειτονιά. Θέλει να ξεκινήσει με τα λιγότερα δυνατά έξοδα.",
    best: "atomiki",
    why: "Η ατομική επιχείρηση είναι η πιο απλή και φθηνή μορφή για έναν άνθρωπο. Η Μαρία πρέπει όμως να ξέρει ότι έχει απεριόριστη ευθύνη.",
  },
  {
    text: "Τρεις φίλοι ανοίγουν ένα καφέ. Θέλουν, αν το καφέ κλείσει με χρέη, να μη χάσουν τα δικά τους χρήματα.",
    best: "ike",
    why: "Η ΙΚΕ έχει περιορισμένη ευθύνη: αν κλείσει, χάνονται τα χρήματα της εταιρείας, όχι των εταίρων. Μπορεί να έχει έναν ή περισσότερους εταίρους.",
  },
  {
    text: "Δύο αδέρφια ανοίγουν συνεργείο ποδηλάτων. Δουλεύουν και οι δύο εκεί και εμπιστεύονται απόλυτα ο ένας τον άλλον.",
    best: "oe",
    why: "Η ΟΕ ταιριάζει σε λίγους εταίρους που δουλεύουν μαζί και εμπιστεύονται ο ένας τον άλλον, γιατί όλοι έχουν απεριόριστη ευθύνη.",
  },
  {
    text: "Ο Νίκος ανοίγει φούρνο. Η θεία του θα βάλει χρήματα, αλλά δε θα δουλεύει εκεί και θέλει να κινδυνεύει μόνο με όσα θα βάλει.",
    best: "ee",
    why: "Στην ΕΕ ο Νίκος είναι ο ομόρρυθμος εταίρος, με απεριόριστη ευθύνη. Η θεία του είναι ετερόρρυθμη: κινδυνεύει μόνο με όσα έβαλε.",
  },
  {
    text: "Μια ομάδα θέλει να φτιάξει μεγάλη εταιρεία τεχνολογίας με 100.000 € και μετοχές που θα αγοράσουν πολλοί επενδυτές.",
    best: "ae",
    why: "Η ΑΕ είναι για μεγάλες επιχειρήσεις: χρειάζεται τουλάχιστον 25.000 € κεφάλαιο και έχει μετοχές που αγοράζουν επενδυτές.",
  },
];

// Greek income tax scale for 2026 (ατομική επιχείρηση).
const SCALE: [top: number, rate: number][] = [
  [10000, 0.09],
  [20000, 0.2],
  [30000, 0.26],
  [40000, 0.34],
  [60000, 0.39],
  [Infinity, 0.44],
];
const scaleTax = (profit: number) => {
  let tax = 0;
  let low = 0;
  for (const [top, rate] of SCALE) {
    if (profit <= low) break;
    tax += (Math.min(profit, top) - low) * rate;
    low = top;
  }
  return Math.round(tax);
};
const eur = (n: number) => `${n.toLocaleString("el-GR")} €`;

type Work = { picks: (Form | null)[] };
const parseWork = (raw: unknown): Work => {
  const d = (raw ?? {}) as Partial<Work>;
  const ok = (v: unknown): v is Form => typeof v === "string" && FORMS.some((f) => f.id === v);
  return { picks: STORIES.map((_, i) => (Array.isArray(d.picks) && ok(d.picks[i]) ? d.picks[i]! : null)) };
};
const EMPTY: Work = parseWork({});

export function LegalFormsWorkshop() {
  const { data, setData, signedIn, saved } = useLessonWork<Work>("legalforms", EMPTY, parseWork);
  const [profit, setProfit] = useState(15000);
  const [share, setShare] = useState(true);

  const right = data.picks.filter((p, i) => p === STORIES[i]!.best).length;
  const atomiki = scaleTax(profit);
  const ike = Math.round(profit * 0.22);
  const dividend = share ? Math.round((profit - ike) * 0.05) : 0;
  const ikeTotal = ike + dividend;

  return (
    <div className="space-y-6 rounded-3xl bg-card p-4 shadow-sm ring-1 ring-border sm:p-6">
      <p className="text-center text-sm font-black uppercase tracking-widest text-[#7B3FF2]">Εργαστήριο · Ποια μορφή ταιριάζει;</p>

      <div className="space-y-4">
        {STORIES.map((s, i) => {
          const pick = data.picks[i];
          return (
            <div key={i} className="rounded-2xl bg-muted/40 p-4">
              <p className="text-sm font-bold">
                {i + 1}. {s.text}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {FORMS.map((f) => {
                  const chosen = pick === f.id;
                  const good = f.id === s.best;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setData((d) => ({ picks: d.picks.map((p, k) => (k === i ? f.id : p)) }))}
                      className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${
                        chosen ? (good ? "bg-green-600 text-white ring-green-600" : "bg-red-500 text-white ring-red-500") : "bg-white ring-border"
                      }`}
                    >
                      {chosen ? <><Glyph e={good ? "✅" : "❌"} /> </> : null}
                      {f.label}
                    </button>
                  );
                })}
              </div>
              {pick && (
                <p className={`mt-3 rounded-xl px-3 py-2 text-sm ${pick === s.best ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-900"}`}>
                  {pick === s.best ? "Σωστά! " : `Ταιριάζει καλύτερα: ${FORMS.find((f) => f.id === s.best)!.label}. `}
                  {s.why}
                </p>
              )}
            </div>
          );
        })}
        <p className="text-center text-sm font-black">
          Σωστές απαντήσεις: {right} από {STORIES.length}
        </p>
      </div>

      <div className="rounded-2xl bg-[#EFE7FF] p-4">
        <p className="font-black">Υπολόγισε τον φόρο: ατομική επιχείρηση ή ΙΚΕ;</p>
        <label className="mt-3 block text-sm font-bold">
          Κέρδος τον χρόνο: {eur(profit)}
          <input
            type="range"
            min={0}
            max={100000}
            step={1000}
            value={profit}
            onChange={(e) => setProfit(Number(e.target.value))}
            className="mt-2 w-full"
          />
        </label>
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
          Η ΙΚΕ μοιράζει όλο το κέρδος που μένει στους εταίρους (μέρισμα, φόρος 5%)
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className={`rounded-xl bg-white p-3 text-sm ${atomiki < ikeTotal ? "ring-2 ring-green-600" : ""}`}>
            <p className="font-black">Ατομική επιχείρηση</p>
            <p className="mt-1">Φόρος με κλίμακα: <b>{eur(atomiki)}</b></p>
            <p className="text-xs text-muted-foreground">Μένουν: {eur(profit - atomiki)}</p>
          </div>
          <div className={`rounded-xl bg-white p-3 text-sm ${ikeTotal < atomiki ? "ring-2 ring-green-600" : ""}`}>
            <p className="font-black">ΙΚΕ</p>
            <p className="mt-1">Φόρος 22%: <b>{eur(ike)}</b></p>
            {share && <p>Φόρος μερίσματος 5%: <b>{eur(dividend)}</b></p>}
            <p className="text-xs text-muted-foreground">Μένουν: {eur(profit - ikeTotal)}</p>
          </div>
        </div>
        <p className="mt-3 text-sm font-bold">
          {profit === 0
            ? "Χωρίς κέρδος δεν πληρώνει φόρο καμία από τις δύο."
            : atomiki < ikeTotal
              ? "Με αυτό το κέρδος, η ατομική επιχείρηση πληρώνει λιγότερο φόρο."
              : atomiki > ikeTotal
                ? "Με αυτό το κέρδος, η ΙΚΕ πληρώνει λιγότερο φόρο."
                : "Με αυτό το κέρδος, πληρώνουν τον ίδιο φόρο."}{" "}
          Μετακίνησε την μπάρα και βρες πού αλλάζει!
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Απλοποιημένος υπολογισμός με τους συντελεστές του 2026, χωρίς ΕΦΚΑ και χωρίς τις μειώσεις για νέους ή για οικογένειες με παιδιά.
          Στην πραγματική ζωή ρωτάμε πάντα έναν λογιστή.
        </p>
      </div>

      <SaveNote signedIn={signedIn} saved={saved} />
    </div>
  );
}
