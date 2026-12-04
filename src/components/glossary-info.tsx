import { CEO_GLOSSARY, type GlossaryTerm } from "@/lib/ceo-glossary";

// «ℹ️ Τι είναι;»: a small button and the card it opens, explaining one money word.

export function InfoButton({ open, onToggle, label = "Τι είναι;" }: { open: boolean; onToggle: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="ml-1 inline-flex items-center rounded-full bg-[oklch(0.94_0.04_292)] px-2 py-0.5 align-middle text-[11px] font-bold normal-case tracking-normal text-[oklch(0.45_0.2_292)] hover:bg-[oklch(0.9_0.07_292)]"
    >
      ℹ️ {open ? "Κλείσε" : label}
    </button>
  );
}

export function InfoCard({ term }: { term: GlossaryTerm }) {
  const g = CEO_GLOSSARY[term];
  return (
    <span className="my-2 block rounded-xl border border-[oklch(0.85_0.07_292)] bg-[oklch(0.97_0.02_292)] px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground">
      <span className="block font-black">📘 {g.title}</span>
      <span className="block mt-1">
        <b>Τι είναι:</b> {g.what}
      </span>
      <span className="block mt-1">
        <b>Γιατί υπάρχει:</b> {g.why}
      </span>
      <span className="block mt-1 rounded-lg bg-white px-2 py-1">
        <b>Παράδειγμα:</b> {g.example}
      </span>
    </span>
  );
}
