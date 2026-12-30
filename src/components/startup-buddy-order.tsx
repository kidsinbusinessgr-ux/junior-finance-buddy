import type { ReactNode } from "react";
import { Coin, Glyph } from "@/components/glyph";
import { useEffect, useState } from "react";
import { answerBuddyOrder, getBuddyOrder, type BuddyOrderView } from "@/lib/startups.functions";

// «Παραγγελία από τον Buddy»: every day Buddy offers the company an order.
// Some are worth it and some are not; the founder does the sums and decides.

const KIND: Record<BuddyOrderView["kind"], { title: string; text: string }> = {
  bulk: {
    title: "Μεγάλη παραγγελία με έκπτωση",
    text: "Θέλω πολλά κομμάτια για τη γιορτή του σχολείου. Επειδή παίρνω πολλά, ζητώ χαμηλότερη τιμή.",
  },
  rush: {
    title: "Βιαστική παραγγελία",
    text: "Τα χρειάζομαι σήμερα! Πληρώνω παραπάνω, αλλά για να προλάβεις χρειάζεσαι κούριερ.",
  },
  custom: {
    title: "Ειδική παραγγελία",
    text: "Θέλω κομμάτια με το όνομά μου πάνω τους. Πληρώνω καλά, αλλά θέλουν λίγο περισσότερο υλικό το καθένα.",
  },
  trap: {
    title: "Πολλά κομμάτια σε πολύ χαμηλή τιμή",
    text: "Θέλω πολλά κομμάτια, αλλά δε δίνω πολλά για το καθένα. Και θα μου τα φέρεις εσύ.",
  },
};

const EXTRA_LABEL: Record<BuddyOrderView["kind"], string> = {
  bulk: "Επιπλέον έξοδα",
  rush: "Κούριερ",
  custom: "Επιπλέον έξοδα",
  trap: "Μεταφορά",
};

export function BuddyOrder({ startupId, onDone }: { startupId: string; onDone: () => void }) {
  const [order, setOrder] = useState<BuddyOrderView | null>(null);
  const [showSums, setShowSums] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getBuddyOrder({ data: { startupId } })
      .then((res) => res.ok && setOrder(res.order))
      .catch(() => {});
  }, [startupId]);

  if (!order) return null;

  const revenue = order.units * order.unitPrice;
  const materials = order.units * order.unitCost;
  const profit = revenue - materials - order.extraCost;
  const fits = order.piecesFree >= order.units;

  const answer = async (accept: boolean) => {
    setSending(true);
    setError(null);
    const res = await answerBuddyOrder({ data: { startupId, accept } });
    if (res.ok) {
      setOrder(res.order);
      onDone();
    } else if (res.reason === "no_capacity") setError("Η ομάδα σου δεν προλαβαίνει να φτιάξει τόσα κομμάτια σήμερα.");
    else if (res.reason === "no_cash") setError("Δεν έχεις αρκετά KidsCoins στο ταμείο για τα έξοδα.");
    else setError("Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά.");
    setSending(false);
  };

  const k = KIND[order.kind];

  return (
    <section className="mt-6 rounded-3xl border-2 border-[#B79BFF] bg-[#EFE7FF] p-6">
      <p className="text-xs font-black uppercase tracking-widest text-[#5B21D6]">Παραγγελία από τον Buddy</p>
      <h3 className="mt-1 text-xl font-black">{k.title}</h3>
      <p className="mt-1 text-sm italic text-muted-foreground">«{k.text}»</p>

      <div className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <Stat label="Κομμάτια" value={`${order.units}`} />
        <Stat label="Πληρώνει για το καθένα" value={<><Coin /> {order.unitPrice}</>} hint={`Στην αγορά: ${order.marketPrice}`} />
        <Stat label="Υλικά για το καθένα" value={<><Coin /> {order.unitCost}</>} />
        <Stat label={EXTRA_LABEL[order.kind]} value={order.extraCost > 0 ? <><Coin /> {order.extraCost}</> : "κανένα"} />
      </div>

      <p className={`mt-3 text-xs font-bold ${fits ? "text-muted-foreground" : "text-destructive"}`}>
        Η ομάδα σου μπορεί να φτιάξει ακόμη {order.piecesFree} κομμάτια σήμερα.{" "}
        {fits
          ? "Ό,τι δώσεις στον Buddy δεν μπορείς να το πουλήσεις στην αγορά."
          : "Δε φτάνουν για αυτή την παραγγελία."}
      </p>

      {order.status === "open" ? (
        <>
          <button onClick={() => setShowSums((v) => !v)} className="mt-3 text-sm font-bold text-[#5B21D6] underline">
            <Glyph e="🧮" /> {showSums ? "Κρύψε τον λογαριασμό" : "Κάνε πρώτα τον λογαριασμό στο χαρτί και μετά πάτα εδώ"}
          </button>
          {showSums && <Sums revenue={revenue} materials={materials} extra={order.extraCost} profit={profit} />}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={() => answer(true)}
              disabled={sending || !fits}
              className="h-11 rounded-full bg-[#7B3FF2] px-6 font-black text-white disabled:opacity-40"
            >
              Δέχομαι
            </button>
            <button onClick={() => answer(false)} disabled={sending} className="h-11 rounded-full border-2 px-6 font-black disabled:opacity-40">
              Όχι, ευχαριστώ
            </button>
          </div>
          {error && <p className="mt-2 text-sm font-bold text-destructive">{error}</p>}
        </>
      ) : (
        <div className="mt-4 rounded-2xl bg-white p-4 text-sm">
          <Sums revenue={revenue} materials={materials} extra={order.extraCost} profit={profit} />
          <p className="mt-3 font-bold">{verdict(order, profit)}</p>
        </div>
      )}
    </section>
  );
}

function verdict(order: BuddyOrderView, profit: number) {
  const accepted = order.status === "accepted";
  if (profit < 0) {
    return accepted
      ? `Αυτή η παραγγελία σου έφερε ζημιά ${Math.abs(profit)} KidsCoins. Η τιμή δεν κάλυπτε τα υλικά και τη μεταφορά. Πριν πεις «ναι», κάνε πάντα τον λογαριασμό.`
      : `Σωστά! Θα είχες ζημιά ${Math.abs(profit)} KidsCoins. Μια μεγάλη παραγγελία δεν είναι πάντα καλή δουλειά.`;
  }
  const perPiece = Math.round((profit / order.units) * 10) / 10;
  const marketPerPiece = order.marketPrice - order.unitCost;
  if (accepted) {
    const rep = order.reputation > 0 ? ` Η φήμη σου ανέβηκε +${order.reputation}.` : "";
    return perPiece < marketPerPiece
      ? `Κέρδισες ${profit} KidsCoins.${rep} Πρόσεξε όμως: κάθε κομμάτι σού άφησε ${perPiece} KidsCoins, ενώ στην αγορά αφήνει περίπου ${marketPerPiece} KidsCoins. Αξίζει όταν η αγορά έχει λίγους αγοραστές.`
      : `Καλή δουλειά! Κέρδισες ${profit} KidsCoins.${rep}`;
  }
  return `Θα κέρδιζες ${profit} KidsCoins. Κράτησες όμως τα κομμάτια για την αγορά και τους μαθητές. Αν πουληθούν εκεί, ίσως κερδίσεις περισσότερα.`;
}

function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl bg-white px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-black">{value}</p>
      {hint && <p className="text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Sums({ revenue, materials, extra, profit }: { revenue: number; materials: number; extra: number; profit: number }) {
  return (
    <div className="mt-2 max-w-sm space-y-1 text-sm">
      <Row label="Έσοδα" value={revenue} />
      <Row label="Υλικά" value={-materials} />
      {extra > 0 && <Row label="Έξοδα" value={-extra} />}
      <div className="border-t pt-1">
        <Row label={profit >= 0 ? "Κέρδος" : "Ζημιά"} value={profit} strong />
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "font-black" : ""}`}>
      <span>{label}</span>
      <span className={value < 0 ? "text-destructive" : strong ? "text-[#0F6E64]" : ""}>
        {value < 0 ? "−" : ""}<Coin /> {Math.abs(value)}
      </span>
    </div>
  );
}
