import { Link } from "@tanstack/react-router";
import { FOUNDING_CAPITAL, LEGAL_FORMS } from "@/lib/ceo";

// How close the child is to the 300 KidsCoins of share capital needed to found
// a company. The coins come from the lessons' quizzes.
export function FoundingCapital({ coins, compact = false }: { coins: number; compact?: boolean }) {
  const have = Math.min(coins, FOUNDING_CAPITAL);
  const missing = FOUNDING_CAPITAL - have;
  const pct = Math.round((have / FOUNDING_CAPITAL) * 100);
  const ready = missing === 0;

  return (
    <div className="rounded-2xl bg-[oklch(0.96_0.04_85)] p-4 text-[oklch(0.3_0.08_60)] ring-1 ring-[oklch(0.88_0.08_85)]">
      <p className="font-black">🏢 Μετοχικό κεφάλαιο για την εταιρεία σου</p>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full bg-[oklch(0.7_0.16_70)] transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-sm font-bold">
        {ready
          ? `Έχεις ${FOUNDING_CAPITAL} 🪙. Μπορείς να ιδρύσεις την εταιρεία σου!`
          : `🪙 ${have} από ${FOUNDING_CAPITAL}. Σου λείπουν ${missing} 🪙.`}
      </p>
      {!compact && (
        <p className="mt-2 text-sm">
          Κάθε εταιρεία ξεκινά με χρήματα από τον ιδρυτή της, το μετοχικό κεφάλαιο. Τα δικά σου KidsCoins τα κερδίζεις απαντώντας
          σωστά στα κουίζ των μαθημάτων. Με την ίδρυση πληρώνεις τα έξοδα έναρξης ({LEGAL_FORMS.ike.setup} 🪙 για ΙΚΕ ή {LEGAL_FORMS.atomiki.setup} 🪙 για ατομική
          επιχείρηση) και τα υπόλοιπα μπαίνουν στο ταμείο της επιχείρησης.
        </p>
      )}
      {ready ? (
        compact && (
          <Link to="/build" className="mt-2 inline-block text-sm font-black underline">
            Ίδρυσε την εταιρεία σου →
          </Link>
        )
      ) : (
        <Link to="/learn" className="mt-2 inline-block text-sm font-black underline">
          📚 Κέρδισε KidsCoins στα μαθήματα →
        </Link>
      )}
    </div>
  );
}
