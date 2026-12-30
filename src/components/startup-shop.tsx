import { Coin, Glyph } from "@/components/glyph";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  buyFromStartup,
  getShoppingToday,
  rateStartupPurchase,
  SHOPPING_BASKET,
  SHOPPING_MAX_PIECES,
  type ShopItem,
  type ShoppingView,
} from "@/lib/startups.functions";
import { SECTOR_INFO, type Sector } from "@/lib/startup-market";

// «Τα ψώνια της ημέρας»: every student is also a buyer. The basket is a daily
// allowance for shopping, separate from the student's savings.

const fmt = (n: number) => n.toLocaleString("el-GR", { maximumFractionDigits: 2 });

const MOVE_BADGE: Record<string, string> = {
  ad: "Διαφημίζεται σήμερα",
  offer: "Προσφορά −20%",
  bundle: "Πακέτο: φθηνότερα τα κομμάτια",
};

const BUY_ERRORS: Record<string, string> = {
  no_basket: "Δε φτάνουν τα KidsCoins του καλαθιού σου.",
  limit: `Μπορείς να πάρεις έως ${SHOPPING_MAX_PIECES} κομμάτια την ημέρα από κάθε εταιρεία.`,
  sold_out: "Εξαντλήθηκε για σήμερα. Η ομάδα της εταιρείας δεν προλαβαίνει να φτιάξει άλλα.",
  own: "Δεν μπορείς να αγοράσεις από τη δική σου εταιρεία.",
  closed: "Η εταιρεία έκλεισε.",
};

export function ShoppingBasket() {
  const [shop, setShop] = useState<ShoppingView | null>(null);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ id: string; text: string; good: boolean } | null>(null);

  const load = () =>
    getShoppingToday()
      .then((res) => {
        if (res.ok) setShop(res.shop);
        else setHidden(true);
      })
      .catch(() => setHidden(true));

  useEffect(() => {
    load();
  }, []);

  if (hidden || !shop) return null;

  const buy = async (item: ShopItem, units: number) => {
    setBusy(item.id);
    setNote(null);
    const res = await buyFromStartup({ data: { startupId: item.id, units } });
    if (res.ok) {
      setNote({
        id: item.id,
        good: true,
        text: `Αγόρασες ${units} ${units === 1 ? "κομμάτι" : "κομμάτια"} και πλήρωσες ${res.paid} KidsCoins.${res.newCustomer ? " Μπήκες στους πιστούς πελάτες της!" : ""} Πες τη γνώμη σου παρακάτω.`,
      });
      await load();
    } else {
      setNote({ id: item.id, good: false, text: BUY_ERRORS[res.reason] ?? "Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά." });
    }
    setBusy(null);
  };

  const rate = async (item: ShopItem, rating: 1 | -1) => {
    setBusy(item.id);
    await rateStartupPurchase({ data: { startupId: item.id, rating } });
    await load();
    setBusy(null);
  };

  const spent = SHOPPING_BASKET - shop.basketLeft;

  return (
    <section className="mb-10 rounded-3xl border-2 border-[#FFD166] bg-[#FFF8EC] p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-widest text-[#4A3388]">Τα ψώνια της ημέρας</p>
          <h2 className="mt-1 text-2xl font-black">Είσαι και πελάτης!</h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Κάθε ημέρα έχεις ένα καλάθι με <Coin /> {SHOPPING_BASKET} για να ψωνίσεις από τις εταιρείες των άλλων μαθητών. Δεν
            πειράζει τις οικονομίες σου. Ό,τι δεν ξοδέψεις χάνεται στο τέλος της ημέρας. Σύγκρινε τιμές, προσφορές και
            γνώμες, όπως ένας πραγματικός πελάτης.
          </p>
        </div>
        <div className="rounded-2xl bg-white px-5 py-3 text-center">
          <p className="text-xs font-bold text-muted-foreground">Στο καλάθι σου</p>
          <p className="text-3xl font-black"><Coin /> {shop.basketLeft}</p>
          <div className="mt-1 h-2 w-28 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-[#FFD166]" style={{ width: `${(spent / SHOPPING_BASKET) * 100}%` }} />
          </div>
        </div>
      </div>

      {shop.items.length === 0 ? (
        <p className="mt-5 text-sm text-muted-foreground">Δεν υπάρχουν ακόμη εταιρείες άλλων μαθητών για να ψωνίσεις.</p>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {shop.items.map((item) => {
            const cheaper = item.unitPrice < item.price;
            const one = Math.max(Math.round(item.unitPrice), 1);
            const canBuy = (units: number) =>
              busy === null &&
              item.mine + units <= SHOPPING_MAX_PIECES &&
              item.piecesLeft >= units &&
              Math.max(Math.round(item.unitPrice * units), 1) <= shop.basketLeft;
            const sector = SECTOR_INFO[item.sector as Sector];
            return (
              <li key={item.id} className="rounded-2xl border bg-white p-4">
                <div className="flex items-center gap-3">
                  {item.logoUrl ? (
                    <img src={item.logoUrl} alt="" className="h-11 w-11 rounded-xl object-cover" />
                  ) : (
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-2xl">{item.emoji}</span>
                  )}
                  <div className="min-w-0 flex-1">
                    <Link to="/startups/$id" params={{ id: item.id }} className="block truncate font-black hover:underline">
                      {item.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {sector ? sector.name : ""}
                      {item.likes + item.dislikes > 0 && ` · ${item.likes} · ${item.dislikes}`}
                    </p>
                  </div>
                  <div className="text-right">
                    {cheaper && <p className="text-xs text-muted-foreground line-through"><Coin /> {item.price}</p>}
                    <p className="text-lg font-black"><Coin /> {fmt(item.unitPrice)}</p>
                    <p className="text-[10px] text-muted-foreground">το κομμάτι</p>
                  </div>
                </div>

                {item.move && MOVE_BADGE[item.move] && (
                  <p className="mt-2 inline-block rounded-full bg-[#E3F7F4] px-3 py-0.5 text-xs font-bold text-[#0F6E64]">
                    {MOVE_BADGE[item.move]}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => buy(item, 1)}
                    disabled={!canBuy(1)}
                    className="rounded-full bg-[#FFD166] px-4 py-1.5 text-sm font-black text-[#1F1240] disabled:opacity-40"
                  >
                    Αγόρασε 1 · <Coin /> {one}
                  </button>
                  <button
                    onClick={() => buy(item, 2)}
                    disabled={!canBuy(2)}
                    className="rounded-full border-2 border-[#FFD166] px-4 py-1.5 text-sm font-black text-[#1F1240] disabled:opacity-40"
                  >
                    2 · <Coin /> {Math.max(Math.round(item.unitPrice * 2), 1)}
                  </button>
                  <span className="text-xs text-muted-foreground">
                    {item.piecesLeft === 0 ? "Εξαντλήθηκε" : `Έμειναν ${fmt(item.piecesLeft)}`}
                  </span>
                </div>

                {item.mine > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-2 text-xs">
                    <span className="font-bold">Πήρες σήμερα {item.mine}.</span>
                    {item.myRating === null ? (
                      <>
                        <span className="text-muted-foreground">Σου άρεσε;</span>
                        <button onClick={() => rate(item, 1)} disabled={busy !== null} className="rounded-full border px-2 py-0.5">
                          <Glyph e="👍" />
                        </button>
                        <button onClick={() => rate(item, -1)} disabled={busy !== null} className="rounded-full border px-2 py-0.5">
                          <Glyph e="👎" />
                        </button>
                      </>
                    ) : (
                      <span className="text-muted-foreground">
                        Η γνώμη σου: {item.myRating === 1 ? <Glyph e="👍" /> : <Glyph e="👎" />}. Μετράει στη φήμη της εταιρείας.
                      </span>
                    )}
                  </div>
                )}

                {note?.id === item.id && (
                  <p className={`mt-2 text-xs font-bold ${note.good ? "text-[#0F6E64]" : "text-destructive"}`}>{note.text}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {shop.shelf.length > 0 && (
        <div className="mt-5">
          <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Το ράφι σου</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {shop.shelf.map((s, i) => (
              <span key={i} className="rounded-full bg-white px-3 py-1 text-xs">
                {s.emoji} {s.name} ×{s.units} · <Coin /> {s.paid} · {s.day.slice(8, 10)}/{s.day.slice(5, 7)}
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        Ό,τι πληρώνεις γίνεται έσοδο για την εταιρεία. Της κοστίζει όμως υλικά για κάθε κομμάτι. Η γνώμη σου ανεβάζει ή
        κατεβάζει τη φήμη της.
      </p>
    </section>
  );
}
