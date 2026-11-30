import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { type CardEurRow, formatEur, useCardEur } from "@/lib/euro";

// Monthly statement of the Junior card in euros, like the one a bank sends:
// balance at the start and end of the month, pocket money in, payments out,
// and every movement. The child marks each payment as a need or a want; the
// parent marks what they have bought.

const MONTHS = [
  "Ιανουάριος", "Φεβρουάριος", "Μάρτιος", "Απρίλιος", "Μάιος", "Ιούνιος",
  "Ιούλιος", "Αύγουστος", "Σεπτέμβριος", "Οκτώβριος", "Νοέμβριος", "Δεκέμβριος",
];

type Kind = "need" | "want" | null;

export function CardStatement({
  childId,
  balanceCents,
  name,
  forParent = false,
  onChanged,
}: {
  childId: string;
  balanceCents: number;
  name: string;
  forParent?: boolean;
  onChanged?: () => void;
}) {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const start = useMemo(() => new Date(ym.y, ym.m, 1), [ym.y, ym.m]);
  const end = new Date(ym.y, ym.m + 1, 1);
  const isCurrent = ym.y === now.getFullYear() && ym.m === now.getMonth();
  const { rows, setRows } = useCardEur(childId, start);
  const [error, setError] = useState(false);

  const s = useMemo(() => {
    if (!rows) return null;
    const month = rows.filter((r) => new Date(r.created_at) < end);
    const later = rows.filter((r) => new Date(r.created_at) >= end);
    const closing = balanceCents - later.reduce((a, r) => a + r.amount_cents, 0);
    const totalIn = month.filter((r) => r.kind === "topup").reduce((a, r) => a + r.amount_cents, 0);
    const totalOut = month.filter((r) => r.kind === "payment").reduce((a, r) => a - r.amount_cents, 0);
    return { month, closing, opening: closing - totalIn + totalOut, totalIn, totalOut };
  }, [rows, balanceCents, ym.y, ym.m]);

  const step = (d: number) => {
    const m = ym.m + d;
    setYm({ y: ym.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 });
  };

  const patch = (id: string, change: Partial<CardEurRow>) =>
    setRows((list) => (list ? list.map((r) => (r.id === id ? { ...r, ...change } : r)) : list));

  const tag = async (r: CardEurRow, k: Kind) => {
    const before = r.spend_kind;
    const next = before === k ? null : k;
    setError(false);
    patch(r.id, { spend_kind: next });
    const { error: e } = await supabase.rpc("jfb_card_tag" as never, { p_payment_id: r.id, p_kind: next } as never);
    if (e) { patch(r.id, { spend_kind: before }); setError(true); }
  };

  const markBought = async (r: CardEurRow) => {
    const bought = r.status !== "bought";
    setError(false);
    patch(r.id, { status: bought ? "bought" : "to_buy" });
    const { error: e } = await supabase.rpc("jfb_parent_mark_bought" as never, { p_payment_id: r.id, p_bought: bought } as never);
    if (e) { patch(r.id, { status: r.status }); setError(true); return; }
    onChanged?.();
  };

  const payments = s?.month.filter((r) => r.kind === "payment") ?? [];
  const sumOf = (k: Kind) => payments.filter((r) => r.spend_kind === k).reduce((a, r) => a - r.amount_cents, 0);
  const need = sumOf("need");
  const want = sumOf("want");
  const open = sumOf(null);
  const total = need + want + open;
  const pct = (n: number) => `${total ? (n / total) * 100 : 0}%`;

  let insight = "";
  if (s && s.totalIn > 0) {
    const kept = Math.round(((s.totalIn - s.totalOut) / s.totalIn) * 100);
    insight = kept >= 0
      ? `${forParent ? "Κράτησε" : "Κράτησες"} το ${kept}% από το χαρτζιλίκι του μήνα.`
      : `Αυτόν τον μήνα ${forParent ? "ξόδεψε" : "ξόδεψες"} περισσότερα από το χαρτζιλίκι του μήνα.`;
  }

  return (
    <div className="statement rounded-2xl bg-card p-5 text-foreground ring-1 ring-border">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Kids in Business · Κίνηση κάρτας</p>
          <h3 className="mt-1 text-xl font-black">{MONTHS[ym.m]} {ym.y}</h3>
          <p className="text-sm text-muted-foreground">Κάτοχος: {name}</p>
        </div>
        <div className="flex items-center gap-1 print:hidden">
          <button onClick={() => step(-1)} aria-label="Προηγούμενος μήνας" className="rounded-lg p-2 hover:bg-muted">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button onClick={() => step(1)} disabled={isCurrent} aria-label="Επόμενος μήνας" className="rounded-lg p-2 hover:bg-muted disabled:opacity-30">
            <ChevronRight className="h-4 w-4" />
          </button>
          <button onClick={() => window.print()} aria-label="Εκτύπωση" className="rounded-lg p-2 hover:bg-muted">
            <Printer className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!s ? (
        <p className="mt-6 text-sm text-muted-foreground">Φόρτωση…</p>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Αρχικό υπόλοιπο", formatEur(s.opening), ""],
              ["Χαρτζιλίκι", `+${formatEur(s.totalIn)}`, "text-[oklch(0.5_0.15_160)]"],
              ["Αγορές", `−${formatEur(s.totalOut)}`, "text-[oklch(0.55_0.18_25)]"],
              [isCurrent ? "Υπόλοιπο σήμερα" : "Τελικό υπόλοιπο", formatEur(s.closing), ""],
            ].map(([label, value, cls]) => (
              <div key={label} className="rounded-xl bg-muted/60 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
                <p className={`mt-1 text-lg font-black ${cls}`}>{value}</p>
              </div>
            ))}
          </div>

          {insight && <p className="mt-4 rounded-xl bg-[oklch(0.95_0.04_292)] px-4 py-2.5 text-sm font-semibold text-[oklch(0.4_0.15_292)]">{insight}</p>}

          {payments.length > 0 && (
            <div className="mt-5 rounded-xl p-4 ring-1 ring-border">
              <p className="text-sm font-black">Ανάγκη ή επιθυμία;</p>
              <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-muted">
                <div className="bg-[oklch(0.62_0.14_230)]" style={{ width: pct(need) }} />
                <div className="bg-[oklch(0.72_0.16_60)]" style={{ width: pct(want) }} />
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-[oklch(0.62_0.14_230)]" />Ανάγκες: <b>{formatEur(need)}</b></span>
                <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-[oklch(0.72_0.16_60)]" />Επιθυμίες: <b>{formatEur(want)}</b></span>
                {open > 0 && <span className="text-muted-foreground">Χωρίς απάντηση: {formatEur(open)}</span>}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {forParent
                  ? "Το παιδί σημειώνει μόνο του κάθε αγορά ως ανάγκη ή επιθυμία."
                  : open > 0
                    ? "Πάτησε «Ανάγκη» ή «Επιθυμία» σε κάθε αγορά. Ανάγκη είναι κάτι που χρειάζεσαι, επιθυμία κάτι που απλώς θέλεις."
                    : "Μπράβο! Σημείωσες όλες τις αγορές του μήνα."}
              </p>
            </div>
          )}
          {error && <p className="mt-2 text-xs font-semibold text-destructive">Η αλλαγή δεν αποθηκεύτηκε. Δοκίμασε ξανά.</p>}

          <div className="mt-6">
            <p className="text-sm font-black">Κινήσεις</p>
            {s.month.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Καμία κίνηση αυτόν τον μήνα.</p>
            ) : (
              <table className="mt-2 w-full text-sm">
                <tbody>
                  {s.month.map((r) => (
                    <tr key={r.id} className="border-t border-border align-top">
                      <td className="whitespace-nowrap py-2 pr-3 text-muted-foreground">
                        {new Date(r.created_at).toLocaleDateString("el-GR", { day: "2-digit", month: "2-digit" })}
                      </td>
                      <td className="py-2 pr-3">
                        {r.emoji} {r.description}
                        {r.kind === "payment" && (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {(["need", "want"] as const).map((k) => {
                              const on = r.spend_kind === k;
                              const label = k === "need" ? "Ανάγκη" : "Επιθυμία";
                              const onCls = k === "need" ? "bg-[oklch(0.62_0.14_230)] text-white" : "bg-[oklch(0.72_0.16_60)] text-white";
                              if (forParent) return on ? <span key={k} className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${onCls}`}>{label}</span> : null;
                              return (
                                <button
                                  key={k}
                                  onClick={() => tag(r, k)}
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold transition-colors print:hidden ${on ? onCls : "bg-muted text-muted-foreground hover:bg-muted/70"}`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                            {forParent ? (
                              <button
                                onClick={() => markBought(r)}
                                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.status === "bought" ? "bg-[oklch(0.94_0.06_173)] text-[oklch(0.35_0.1_173)]" : "bg-[oklch(0.95_0.06_80)] text-[oklch(0.42_0.12_60)]"}`}
                              >
                                {r.status === "bought" ? "✓ Αγοράστηκε" : "Πάτα όταν το αγοράσεις"}
                              </button>
                            ) : (
                              <span className={`text-[11px] font-bold ${r.status === "bought" ? "text-[oklch(0.45_0.12_173)]" : "text-muted-foreground"}`}>
                                {r.status === "bought" ? "✓ Το πήρες" : "⏳ Περιμένει τον γονιό σου"}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className={`whitespace-nowrap py-2 text-right font-bold ${r.amount_cents > 0 ? "text-[oklch(0.5_0.15_160)]" : "text-[oklch(0.55_0.18_25)]"}`}>
                        {r.amount_cents > 0 ? "+" : "−"}{formatEur(Math.abs(r.amount_cents))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <details className="mt-5 text-sm text-muted-foreground print:hidden">
            <summary className="cursor-pointer font-bold text-foreground">Τι είναι η κίνηση της κάρτας;</summary>
            <p className="mt-2 leading-relaxed">
              Κάθε μήνα η τράπεζα στέλνει μια τέτοια κατάσταση για κάθε κάρτα. Δείχνει με τι ποσό ξεκίνησες τον μήνα, τι μπήκε, τι
              πλήρωσες και με τι ποσό τελείωσες. Αν τη διαβάζεις κάθε μήνα, βλέπεις πού πηγαίνουν τα χρήματά σου.
            </p>
          </details>
        </>
      )}
    </div>
  );
}
