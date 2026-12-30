import { Coin } from "@/components/glyph";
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
    <div className="rounded-2xl bg-[#FFF4D6] p-4 text-[#4A3388] ring-1 ring-[#FFD166]">
      <p className="font-black">Μετοχικό κεφάλαιο για την εταιρεία σου</p>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full bg-[#FFD166] transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-sm font-bold">
        {ready
          ? `Έχεις ${FOUNDING_CAPITAL} KidsCoins. Μπορείς να ιδρύσεις την εταιρεία σου!`
          : `${have} KidsCoins από ${FOUNDING_CAPITAL}. Σου λείπουν ${missing} KidsCoins.`}
      </p>
      {!compact && (
        <p className="mt-2 text-sm">
          Κάθε εταιρεία ξεκινά με χρήματα από τον ιδρυτή της, το μετοχικό κεφάλαιο. Τα δικά σου KidsCoins τα κερδίζεις απαντώντας
          σωστά στα κουίζ των μαθημάτων. Με την ίδρυση πληρώνεις τα έξοδα έναρξης ({LEGAL_FORMS.ike.setup} <Coin /> για ΙΚΕ ή {LEGAL_FORMS.atomiki.setup} <Coin /> για ατομική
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
          Κέρδισε KidsCoins στα μαθήματα →
        </Link>
      )}
    </div>
  );
}
