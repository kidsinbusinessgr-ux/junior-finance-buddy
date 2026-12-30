import { Coin, Glyph, rich } from "@/components/glyph";
import { useEffect, useState } from "react";
import {
  changeStartupTeam,
  getMarketToday,
  playMarketMove,
  setStartupSector,
  type MarketPlayedRow,
  type MarketTodayView,
} from "@/lib/startups.functions";
import { MARKET_MOVES, MOVE_INFO, SECTORS, SECTOR_INFO, type MarketMove, type Sector } from "@/lib/startup-market";

// «Η αγορά σήμερα»: the founder's daily move. The market has a limited number
// of buyers that all companies share, so the founder has to win them.

const fmt = (n: number) => n.toLocaleString("el-GR");

export function MarketPanel({ startupId, onDone }: { startupId: string; onDone: () => void }) {
  const [view, setView] = useState<MarketTodayView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [move, setMove] = useState<MarketMove | null>(null);
  const [price, setPrice] = useState(3);
  const [sending, setSending] = useState(false);
  const [pickSector, setPickSector] = useState(false);
  const [teamMsg, setTeamMsg] = useState<string | null>(null);

  const load = () =>
    getMarketToday({ data: { startupId } })
      .then((res) => {
        if (!res.ok) return setError("Δε φόρτωσε η αγορά. Δοκίμασε ξανά σε λίγο.");
        setView(res.market);
        setPrice(res.market.price);
        setPickSector(res.market.sector === "other");
      })
      .catch(() => setError("Δε φόρτωσε η αγορά. Δοκίμασε ξανά σε λίγο."));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startupId]);

  if (!view) {
    return (
      <div className="rounded-2xl border-2 border-dashed p-6 text-center text-sm text-muted-foreground">
        {error ?? "Φορτώνει η αγορά…"}
      </div>
    );
  }

  const sector = view.sector as Sector;
  const sameSector = view.rivals.filter((r) => r.sector === sector && sector !== "other");
  const avgPrice = sameSector.length
    ? sameSector.reduce((s, r) => s + r.price, 0) / sameSector.length
    : view.rivals.length
      ? view.rivals.reduce((s, r) => s + r.price, 0) / view.rivals.length
      : null;
  const usedRecently = (m: MarketMove) => m !== "rest" && view.recent.slice(0, 3).some((r) => r.move === m);

  const chooseSector = async (s: Sector) => {
    const res = await setStartupSector({ data: { startupId, sector: s } });
    if (res.ok) {
      setView({ ...view, sector: s });
      setPickSector(false);
    }
  };

  const changeTeam = async (delta: 1 | -1) => {
    setTeamMsg(null);
    const res = await changeStartupTeam({ data: { startupId, delta } });
    if (res.ok) {
      await load();
      onDone();
    } else if (res.reason === "no_cash") setTeamMsg("Χρειάζονται 10 KidsCoins στο ταμείο.");
    else if (res.reason === "limit") setTeamMsg(delta > 0 ? "Η ομάδα μπορεί να έχει έως 10 άτομα." : "Χρειάζεται τουλάχιστον 1 άτομο.");
    else setTeamMsg("Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά.");
  };

  const play = async () => {
    if (!move) return;
    setSending(true);
    setError(null);
    try {
      const res = await playMarketMove({ data: { startupId, move, price } });
      if (res.ok || res.reason === "already") {
        await load();
        onDone();
      } else if (res.reason === "no_cash") {
        setError("Δε φτάνει το ταμείο για αυτή την κίνηση. Διάλεξε κάτι φθηνότερο.");
      } else {
        setError("Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά.");
      }
    } catch {
      setError("Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά.");
    } finally {
      setSending(false);
    }
  };

  const p = view.played;
  return (
    <div className="rounded-2xl border-2 border-[#2DD4BF] bg-[#E3F7F4] p-6">
      <p className="text-xs font-black uppercase tracking-widest text-[#0F6E64]">Η αγορά σήμερα</p>

      <div className="mt-3 rounded-xl bg-white px-4 py-3 text-sm">
        <p className="font-black">Αυτή την εβδομάδα: {view.event.title}</p>
        <p className="mt-1 text-muted-foreground">{view.event.body}</p>
      </div>

      {pickSector ? (
        <div className="mt-4">
          <p className="text-sm font-black">Σε ποιον κλάδο ανήκει η εταιρεία σου;</p>
          <p className="text-xs text-muted-foreground">Οι εταιρείες του ίδιου κλάδου διεκδικούν τους ίδιους αγοραστές.</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SECTORS.map((s) => (
              <button
                key={s}
                onClick={() => chooseSector(s)}
                className={`rounded-xl border-2 bg-white px-3 py-2 text-left text-sm font-bold hover:border-[#2DD4BF] ${s === sector ? "border-[#2DD4BF]" : ""}`}
              >
                <Glyph e={SECTOR_INFO[s].emoji} /> {SECTOR_INFO[s].name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="font-bold">
            <Glyph e={SECTOR_INFO[sector].emoji} /> {SECTOR_INFO[sector].name}
          </span>
          <button onClick={() => setPickSector(true)} className="text-xs font-bold text-muted-foreground underline">
            Άλλαξε κλάδο
          </button>
        </div>
      )}

      <div className="mt-3 rounded-xl bg-white px-4 py-3 text-sm">
        <p className="font-black">Ανταγωνισμός</p>
        <p className="mt-1">
          Στην αγορά είναι {view.rivals.length === 0 ? "μόνο η εταιρεία σου και τα άλλα μαγαζιά της πόλης" : `άλλες ${view.rivals.length} εταιρείες μαθητών και τα άλλα μαγαζιά της πόλης`}.
          {sector !== "other" && ` Στον κλάδο σου: ${sameSector.length}.`}
        </p>
        {sameSector.length > 0 && (
          <ul className="mt-2 space-y-1">
            {sameSector.map((r) => (
              <li key={r.name} className="flex justify-between gap-2">
                <span>{r.emoji} {r.name}</span>
                <span className="font-bold"><Coin /> {r.price} το κομμάτι</span>
              </li>
            ))}
          </ul>
        )}
        {avgPrice !== null && (
          <p className="mt-2 text-xs text-muted-foreground">
            Μέση τιμή {sameSector.length ? "στον κλάδο σου" : "στην αγορά"}: <Coin /> {avgPrice.toLocaleString("el-GR", { maximumFractionDigits: 1 })}
          </p>
        )}
      </div>

      <div className="mt-3 rounded-xl bg-white px-4 py-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-black">Η ομάδα σου: {view.team} {view.team === 1 ? "άτομο" : "άτομα"}</p>
          <div className="flex gap-2">
            <button onClick={() => changeTeam(-1)} disabled={view.team <= 1} className="rounded-full border-2 px-3 py-1 text-xs font-black disabled:opacity-40">
              − Απόλυση
            </button>
            <button onClick={() => changeTeam(1)} disabled={view.team >= 10} className="rounded-full border-2 border-[#0F8A7E] px-3 py-1 text-xs font-black text-[#0F6E64] disabled:opacity-40">
              + Πρόσληψη
            </button>
          </div>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Κάθε άτομο φτιάχνει 20 κομμάτια την ημέρα και κοστίζει <Coin /> 8 την ημέρα σε μισθό και ΕΦΚΑ. Η πρόσληψη κοστίζει <Coin /> 10 για την εκπαίδευση και η απόλυση <Coin /> 10 για αποζημίωση.
        </p>
        {teamMsg && <p className="mt-1 text-xs font-bold text-destructive">{teamMsg}</p>}
      </div>

      {!p ? (
        <div className="mt-4 space-y-4">
          <div>
            <p className="text-sm font-black">Η τιμή σου για κάθε κομμάτι</p>
            <div className="mt-2 flex items-center gap-3">
              <button
                onClick={() => setPrice((v) => Math.max(1, v - 1))}
                className="h-10 w-10 rounded-full border-2 bg-white text-lg font-black"
                aria-label="Μείωσε την τιμή"
              >
                −
              </button>
              <span className="min-w-[4rem] text-center text-2xl font-black"><Coin /> {price}</span>
              <button
                onClick={() => setPrice((v) => Math.min(20, v + 1))}
                className="h-10 w-10 rounded-full border-2 bg-white text-lg font-black"
                aria-label="Αύξησε την τιμή"
              >
                +
              </button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Φθηνότερα φέρνει περισσότερους αγοραστές, αλλά μικρότερο κέρδος από το καθένα. Η ομάδα σου φτιάχνει έως {view.capacity} κομμάτια την ημέρα.
            </p>
          </div>

          <div>
            <p className="text-sm font-black">Η κίνησή σου σήμερα</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {MARKET_MOVES.map((m) => {
                const info = MOVE_INFO[m];
                const blocked = info.cost > view.cash;
                return (
                  <button
                    key={m}
                    disabled={blocked || sending}
                    onClick={() => setMove(m)}
                    className={`rounded-xl border-2 bg-white px-4 py-3 text-left text-sm transition-all disabled:opacity-50 ${
                      move === m ? "border-[#0F8A7E] ring-2 ring-[#2DD4BF]" : "hover:border-[#2DD4BF]"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2 font-black">
                      <span><Glyph e={info.emoji} /> {info.title}</span>
                      <span className="text-xs">{info.cost > 0 ? <><Coin /> {info.cost}</> : "δωρεάν"}</span>
                    </span>
                    <span className="mt-1 block">{info.what}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{rich(info.tradeOff)}</span>
                    {usedRecently(m) && (
                      <span className="mt-1 block text-xs font-bold text-[oklch(0.5_0.18_40)]">
                        <Glyph e="⚠️" /> Την έκανες πρόσφατα: θα φέρει λιγότερους αγοραστές.
                      </span>
                    )}
                    {blocked && <span className="mt-1 block text-xs font-bold text-destructive"><Glyph e="🔒" /> Δε φτάνει το ταμείο</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="text-sm font-bold text-destructive">{error}</p>}
          <button
            disabled={!move || sending || pickSector}
            onClick={play}
            className="h-12 w-full rounded-full bg-[#0F8A7E] font-black text-white disabled:opacity-50"
          >
            {sending ? "…" : pickSector ? "Διάλεξε πρώτα κλάδο" : move ? `Άνοιξε το μαγαζί: ${MOVE_INFO[move].title}` : "Διάλεξε κίνηση"}
          </button>
        </div>
      ) : (
        <DayResult played={p} />
      )}

      <div className="mt-4 rounded-xl bg-white px-4 py-3 text-sm">
        <p className="font-black">Αγορές από μαθητές σήμερα</p>
        {view.students.units === 0 ? (
          <p className="mt-1 text-xs text-muted-foreground">
            Κανείς ακόμη. Οι μαθητές ψωνίζουν από τη σελίδα Startups. Μια καλή τιμή, μια προσφορά ή μια διαφήμιση τους φέρνει σε σένα.
          </p>
        ) : (
          <p className="mt-1">
            {fmt(view.students.buyers)} {view.students.buyers === 1 ? "μαθητής αγόρασε" : "μαθητές αγόρασαν"} {fmt(view.students.units)} κομμάτια
            και πλήρωσαν <Coin /> {fmt(view.students.paid)}.
            {view.students.likes + view.students.dislikes > 0 && (
              <span className="ml-1 font-bold">
                <Glyph e="👍" /> {view.students.likes} · <Glyph e="👎" /> {view.students.dislikes}
              </span>
            )}
          </p>
        )}
      </div>

      {view.recent.length > (p ? 1 : 0) && (
        <div className="mt-5">
          <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Οι τελευταίες ημέρες</p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1 pr-2 font-bold">Ημέρα</th>
                  <th className="py-1 pr-2 font-bold">Κίνηση</th>
                  <th className="py-1 pr-2 text-right font-bold">Αγοραστές</th>
                  <th className="py-1 text-right font-bold">Κέρδος ημέρας</th>
                </tr>
              </thead>
              <tbody>
                {view.recent.map((r) => {
                  const profit = r.revenue - r.materials - r.wages - r.move_cost;
                  const info = MOVE_INFO[r.move as MarketMove];
                  return (
                    <tr key={r.day} className="border-t">
                      <td className="py-1.5 pr-2">{new Date(r.day + "T00:00:00").toLocaleDateString("el-GR", { day: "numeric", month: "numeric" })}</td>
                      <td className="py-1.5 pr-2">{info ? `$<Glyph e={info.emoji} /> ${info.title}` : r.move}</td>
                      <td className="py-1.5 pr-2 text-right">{fmt(r.buyers)}</td>
                      <td className={`py-1.5 text-right font-black ${profit >= 0 ? "text-green-700" : "text-red-600"}`}>
                        {profit >= 0 ? "+" : "−"}<Coin /> {fmt(Math.abs(profit))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Το κέρδος της ημέρας είναι πριν από τον ΦΠΑ, το ενοίκιο, το ρεύμα και τον λογιστή, που πληρώνονται στο τέλος του μήνα.
          </p>
        </div>
      )}
    </div>
  );
}

function DayResult({ played }: { played: MarketPlayedRow }) {
  const move = MOVE_INFO[played.move as MarketMove];
  const revenue = Number(played.revenue);
  const materials = Number(played.materials);
  const wages = Number(played.wages);
  const moveCost = Number(played.move_cost);
  const profit = revenue - materials - wages - moveCost;
  const share = Number(played.share) * 100;
  const lost = Number(played.lost_units);

  return (
    <div className="mt-4 space-y-3">
      <p className="rounded-xl bg-white px-4 py-3 text-sm">
        <span className="font-black">Σήμερα: </span>
        {move ? move.title : String(played.move)} · τιμή <Coin /> {Number(played.price)}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile label="Αγοραστές στην αγορά" value={fmt(Number(played.market_buyers))} />
        <Tile label="Ήρθαν σε σένα" value={`${fmt(Number(played.buyers))} (${share.toLocaleString("el-GR", { maximumFractionDigits: 0 })}%)`} />
        <Tile label="Κομμάτια που πούλησες" value={fmt(Number(played.units))} />
        <Tile label="Πιστοί πελάτες" value={`${fmt(Number(played.customers))}`} hint={`+${Number(played.new_customers)} / −${Number(played.left_customers)}`} />
      </div>
      {lost > 0 && (
        <p className="rounded-xl bg-[#FFF4D6] px-4 py-2 text-sm font-bold">
          <Glyph e="⚠️" /> Ήθελαν {fmt(lost)} κομμάτια ακόμη, αλλά η ομάδα σου δεν πρόλαβε. Με περισσότερα άτομα ή εξοπλισμό θα πουλούσες περισσότερα.
        </p>
      )}
      <div className="rounded-xl bg-white px-4 py-3 text-sm">
        <Row label="Έσοδα" value={revenue} />
        <Row label="Υλικά" value={-materials} />
        <Row label="Μισθοί και ΕΦΚΑ" value={-wages} />
        {moveCost > 0 && <Row label="Κόστος κίνησης" value={-moveCost} />}
        <div className="mt-1 border-t pt-1">
          <Row label="Κέρδος της ημέρας" value={profit} strong />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Οι αγοραστές της αγοράς είναι συγκεκριμένοι. Όσους κερδίζεις εσύ τους χάνουν οι άλλοι. Ισχύει και το αντίστροφο.
      </p>
      <p className="text-center text-xs font-bold text-muted-foreground">Έλα αύριο για την επόμενη κίνηση.</p>
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl bg-white p-3">
      <p className="text-xs font-bold text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-lg font-black">{value}</p>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={`flex justify-between py-0.5 ${strong ? "font-black" : ""}`}>
      <span>{label}</span>
      <span className={value < 0 ? "text-red-600" : strong ? "text-green-700" : ""}>
        {value < 0 ? "−" : ""}<Coin /> {fmt(Math.abs(value))}
      </span>
    </div>
  );
}
