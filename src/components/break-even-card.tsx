import { Button } from "@/components/ui/button";
import { breakEvenOf, costingResult, euro, type Costing } from "@/lib/startup-plan";

// The break-even point on every startup's page, for the founder and for
// visitors. Without a costing (or without one-off costs) there is no number to
// show, so the founder is sent to the costing and visitors are told why.
export function BreakEvenCard({ costing, onOpen }: { costing?: Costing | undefined; onOpen?: (() => void) | undefined }) {
  const be = breakEvenOf(costing);
  const r = costing ? costingResult(costing) : null;
  const founder = Boolean(onOpen);
  const text =
    be.kind === "ok"
      ? `Κάθε πώληση αφήνει ${euro(r!.profitPerUnit)}. Με ${be.pieces === 1 ? "1 πώληση" : `${be.pieces} πωλήσεις`} καλύπτονται τα ${euro(r!.fixedTotal)} των αρχικών εξόδων. Από εκεί και πέρα αρχίζει το κέρδος.`
      : be.kind === "loss"
        ? "Με αυτή την τιμή δεν υπάρχει νεκρό σημείο, γιατί κάθε πώληση δεν αφήνει κέρδος. Χρειάζεται μεγαλύτερη τιμή ή μικρότερο κόστος."
        : be.kind === "no_fixed"
          ? founder
            ? "Δεν έχεις γράψει έξοδα που πληρώνεις μία φορά, όπως εργαλεία ή εξοπλισμό. Πρόσθεσέ τα, για να βρεις το νεκρό σημείο."
            : "Η κοστολόγηση δεν έχει ακόμη αρχικά έξοδα, άρα δεν υπάρχει νεκρό σημείο."
          : founder
            ? "Γράψε την τιμή και τα έξοδά σου, για να δεις πόσα πρέπει να πουλήσεις για να μη χάσεις χρήματα."
            : "Ο ιδρυτής δεν έχει κάνει ακόμη την κοστολόγηση.";
  return (
    <div className="rounded-3xl border-2 border-[#7B3FF2] bg-[#EFE7FF] p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-[150px]">
          <p className="text-sm font-black text-[#5B21D6]">⚖️ Νεκρό σημείο</p>
          <p className="mt-1 text-3xl font-black">{be.kind === "ok" ? be.pieces : "—"}</p>
          {be.kind === "ok" && <p className="text-sm font-bold text-muted-foreground">πωλήσεις ({be.unit})</p>}
        </div>
        <div className="min-w-[220px] flex-1">
          <p className="text-sm leading-relaxed">{text}</p>
          {onOpen && (
            <Button variant={be.kind === "ok" ? "outline" : "default"} className="mt-3 rounded-full font-bold" onClick={onOpen}>
              {be.kind === "none" ? "🧮 Υπολόγισέ το" : "🧮 Άνοιξε την κοστολόγηση"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
