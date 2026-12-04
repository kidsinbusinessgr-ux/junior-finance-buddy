// "Γίνε CEO": the numbers of the company game. Same values as the SQL in
// supabase/migrations/20261205120000_ceo_phase1.sql; change both together.

/** KidsCoins of share capital needed to found a company (earned in the lessons). */
export const FOUNDING_CAPITAL = 300;
/** Founding costs taken from the capital: ΓΕΜΗ 30 + λογιστής 20. */
export const FOUNDING_COSTS = 50;
/** Monthly fixed costs. */
export const MONTHLY_COSTS = { rent: 40, power: 15, accountant: 15 };
export const VAT_RATE = 0.24;
export const PROFIT_TAX_RATE = 0.22;

// ── Legal form (lesson 12) ─────────────────────────────────────────────────────
// Same numbers as supabase/migrations/20261205220000_legal_forms.sql.

export type LegalForm = "ike" | "atomiki";

export const LEGAL_FORMS: Record<
  LegalForm,
  { name: string; short: string; emoji: string; setup: number; tax: string; liability: string; shares: string }
> = {
  ike: {
    name: "ΙΚΕ (Ιδιωτική Κεφαλαιουχική Εταιρεία)",
    short: "ΙΚΕ",
    emoji: "🏢",
    setup: 50,
    tax: "Φόρος 22% στο κέρδος, όσο και αν κερδίσεις.",
    liability: "Περιορισμένη ευθύνη: αν πτωχεύσει, τα δικά σου KidsCoins είναι ασφαλή.",
    shares: "Έχει μερίδια: μπορείς να βρεις επενδυτές και να ανοίξεις γύρο χρηματοδότησης.",
  },
  atomiki: {
    name: "Ατομική επιχείρηση",
    short: "Ατομική",
    emoji: "🧑‍💼",
    setup: 20,
    tax: "Φόρος με κλίμακα: 9% στο μικρό κέρδος, που ανεβαίνει ως 44% όσο μεγαλώνει το κέρδος.",
    liability: "Απεριόριστη ευθύνη: αν πτωχεύσει, το χρέος πληρώνεται από τα δικά σου KidsCoins.",
    shares: "Δεν έχει μερίδια: δεν μπορείς να βρεις επενδυτές. Τα χρήματα τα βάζεις μόνο εσύ.",
  },
};

/** The ατομική's tax brackets in the game (per month, KidsCoins). */
export const ATOMIKI_BRACKETS: [top: number, rate: number][] = [
  [100, 0.09],
  [200, 0.2],
  [300, 0.26],
  [400, 0.34],
  [600, 0.39],
  [Infinity, 0.44],
];

/** The month's profit tax for a legal form. */
export function profitTax(form: LegalForm, profit: number): number {
  if (profit <= 0) return 0;
  if (form !== "atomiki") return Math.round(profit * PROFIT_TAX_RATE);
  let tax = 0;
  let low = 0;
  for (const [top, rate] of ATOMIKI_BRACKETS) {
    if (profit <= low) break;
    tax += (Math.min(profit, top) - low) * rate;
    low = top;
  }
  return Math.round(tax);
}
