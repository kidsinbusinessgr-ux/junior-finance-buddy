// The AIDA model (Attention, Interest, Desire, Action) from lesson 9. The
// child writes the four parts in the lesson's workshop (lesson work "aida"),
// and the founder's ad (startup-ad.tsx) can be filled from them:
// Attention → the headline, Interest and Desire → the text, Action → the CTA.

export type Aida = { attention: string; interest: string; desire: string; action: string };
export type AidaKey = keyof Aida;

export const AIDA_STEPS: { key: AidaKey; letter: string; name: string; greek: string; hint: string; max: number; example: string }[] = [
  {
    key: "attention",
    letter: "A",
    name: "Attention",
    greek: "Προσοχή",
    hint: "Ένα σύνθημα που κάνει τον πελάτη να σταματήσει και να κοιτάξει.",
    max: 50,
    example: "π.χ. Το πιο γλυκό διάλειμμα!",
  },
  {
    key: "interest",
    letter: "I",
    name: "Interest",
    greek: "Ενδιαφέρον",
    hint: "Τι είναι το προϊόν σου και τι το κάνει ενδιαφέρον;",
    max: 70,
    example: "π.χ. Σπιτικά cupcakes με αληθινό βούτυρο.",
  },
  {
    key: "desire",
    letter: "D",
    name: "Desire",
    greek: "Επιθυμία",
    hint: "Γιατί να το θέλει; Πώς θα νιώσει ή τι θα κερδίσει;",
    max: 70,
    example: "π.χ. Φρέσκα κάθε Παρασκευή, για ένα διάλειμμα που θα θυμάσαι!",
  },
  {
    key: "action",
    letter: "A",
    name: "Action",
    greek: "Δράση",
    hint: "Τι να κάνει τώρα ο πελάτης;",
    max: 30,
    example: "π.χ. Παράγγειλε σήμερα!",
  },
];

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export const parseAida = (raw: unknown): Aida => {
  const d = (raw ?? {}) as Partial<Aida>;
  return {
    attention: str(d.attention, 50),
    interest: str(d.interest, 70),
    desire: str(d.desire, 70),
    action: str(d.action, 30),
  };
};
export const EMPTY_AIDA: Aida = parseAida({});

export const aidaFilled = (a: Aida) => AIDA_STEPS.filter((s) => a[s.key].trim()).length;

// The ad's texts from the AIDA parts.
export function aidaToAd(a: Aida): { headline: string; text: string; cta: string } {
  return {
    headline: a.attention.trim(),
    text: [a.interest.trim(), a.desire.trim()].filter(Boolean).join(" ").slice(0, 140),
    cta: a.action.trim(),
  };
}

// Each AIDA part as a sentence: a full stop is added where it has none.
const sentence = (t: string) => {
  const s = t.trim();
  return !s ? "" : /[.!;…»]$/.test(s) ? s : `${s}.`;
};

// A 30-second pitch from the AIDA parts, for the startup's «🎤 Το pitch μας».
export function aidaToPitch(a: Aida, name: string): string {
  return [sentence(a.attention), name.trim() ? `Σας παρουσιάζω την εταιρεία «${name.trim()}».` : "", sentence(a.interest), sentence(a.desire), sentence(a.action)]
    .filter(Boolean)
    .join(" ")
    .slice(0, 400);
}
