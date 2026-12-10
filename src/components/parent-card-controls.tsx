import { useCallback, useEffect, useState } from "react";
import { CreditCard, Lock, ShoppingBag, Trash2, Unlock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { JFBReward, ParentChild } from "@/hooks/useJFB";
import { KibCard } from "@/components/kib-card";
import { MonthlyStatement } from "@/components/monthly-statement";
import { CardStatement } from "@/components/card-statement";
import { formatEur, parseEur, useCardEur, weekSpentCents } from "@/lib/euro";

// Parent side of the virtual card. Junior: the card holds real pocket money in
// euros, which the parent loads; the child pays from the parent's list of real
// things with real prices, and the parent buys what was paid for. KidsCoins
// stay separate (lessons, chores, investing).

// Ready ideas with everyday prices: one tap adds them to the list.
const ITEM_IDEAS: { emoji: string; name: string; cents: number }[] = [
  { emoji: "🧃", name: "Χυμός", cents: 100 },
  { emoji: "🥐", name: "Κρουασάν στο σχολείο", cents: 120 },
  { emoji: "🍫", name: "Σοκολάτα", cents: 150 },
  { emoji: "🍦", name: "Παγωτό", cents: 200 },
  { emoji: "📒", name: "Μπλοκ ζωγραφικής", cents: 300 },
  { emoji: "✏️", name: "Μαρκαδόροι", cents: 400 },
  { emoji: "🎬", name: "Σινεμά", cents: 600 },
  { emoji: "🎁", name: "Δώρο για φίλο ή φίλη", cents: 800 },
  { emoji: "📚", name: "Βιβλίο", cents: 1000 },
  { emoji: "👕", name: "T-shirt", cents: 1200 },
  { emoji: "⚽", name: "Μπάλα", cents: 1500 },
  { emoji: "🧩", name: "Επιτραπέζιο παιχνίδι", cents: 2000 },
];

// Junior (about 7-11): the parent keeps the card's controls and the Shop.
// Teen (about 12+): the child manages the card alone; the parent sees progress.
function StageSwitch({ child, onChanged }: { child: ParentChild; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const set = async (stage: "junior" | "teen") => {
    if (stage === child.stage || busy) return;
    setBusy(true);
    setErr(false);
    const { error } = await supabase.rpc("jfb_set_child_stage" as never, { p_child_id: child.id, p_stage: stage } as never);
    setBusy(false);
    if (error) return setErr(true);
    onChanged();
  };
  return (
    <div className="mb-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-[oklch(0.95_0.02_250)] p-1">
        {(
          [
            ["junior", "🧒 Junior", "περίπου 7–11"],
            ["teen", "🧑 Teen", "περίπου 12+"],
          ] as const
        ).map(([id, label, hint]) => (
          <button
            key={id}
            disabled={busy}
            onClick={() => set(id)}
            className={`rounded-lg py-2 text-sm font-bold disabled:opacity-60 ${child.stage === id ? "bg-white text-[oklch(0.3_0.08_250)] shadow-sm" : "text-[oklch(0.5_0.04_250)]"}`}
          >
            {label} <span className="block text-[11px] font-normal">{hint}</span>
          </button>
        ))}
      </div>
      {err && <p className="mt-1 text-xs font-bold text-red-600">Δεν άλλαξε. Δοκίμασε ξανά.</p>}
    </div>
  );
}

function TeenCard({ child }: { child: ParentChild }) {
  return (
    <div className="grid gap-5 sm:grid-cols-[220px_1fr]">
      <KibCard color={child.card_color} pattern={child.card_pattern} name={child.name} coins={child.coins} level={child.level} compact />
      <div className="space-y-2 text-sm text-[oklch(0.4_0.06_250)]">
        <p className="font-bold text-[oklch(0.3_0.08_250)]">Ο λογαριασμός είναι Teen: την κάρτα τη διαχειρίζεται μόνο το παιδί.</p>
        <p>
          Πληρώνει μετοχές και startups με τα στοιχεία της κάρτας, όπως οι μεγάλοι online, και κρατά το δικό του βιβλίο εσόδων και εξόδων με
          αληθινά ευρώ. Το βιβλίο αυτό είναι προσωπικό και δεν εμφανίζεται στον πίνακά σου.
        </p>
        <p>
          Εσύ βλέπεις την πρόοδο: επίπεδο {child.level}, {child.xp} XP, 🔥 {child.current_streak} ημέρες στη σειρά. Μιλήστε μαζί για τα χρήματα,
          χωρίς έλεγχο. Αυτό χτίζει εμπιστοσύνη.
        </p>
      </div>
    </div>
  );
}

const inputCls = "w-full rounded-xl border border-[oklch(0.85_0.04_250)] p-2.5 text-[oklch(0.3_0.08_250)]";
const btnCls = "rounded-xl bg-[oklch(0.55_0.18_250)] px-4 text-sm font-bold text-white disabled:opacity-50";
const labelCls = "mb-1 block text-sm font-semibold text-[oklch(0.35_0.08_250)]";

function ChildCard({ child, onChanged }: { child: ParentChild; onChanged: () => void }) {
  const [topup, setTopup] = useState("");
  const [note, setNote] = useState("");
  const [limit, setLimit] = useState<string>(child.card_weekly_limit_cents ? String(child.card_weekly_limit_cents / 100).replace(".", ",") : "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showStatement, setShowStatement] = useState(false);
  const { rows, reload } = useCardEur(child.id);

  useEffect(() => { reload(); }, [reload, child.card_eur_cents]);

  const done = (ok: boolean, text: string) => {
    setBusy(false);
    setMsg({ ok, text });
    if (ok) onChanged();
  };

  const toggleLock = async () => {
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.rpc("jfb_parent_card_settings", {
      p_child_id: child.id,
      p_locked: !child.card_parent_locked,
      p_weekly_limit: child.card_weekly_limit,
    });
    done(!error, error ? "Δεν αποθηκεύτηκε. Δοκίμασε ξανά." : "Αποθηκεύτηκε.");
  };

  const load = async () => {
    const cents = parseEur(topup);
    if (!cents) return setMsg({ ok: false, text: "Γράψε ποσό σε ευρώ, π.χ. 10 ή 7,50." });
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.rpc("jfb_parent_card_topup" as never, { p_child_id: child.id, p_cents: cents, p_note: note } as never);
    if (!error) { setTopup(""); setNote(""); }
    done(!error, error ? "Η φόρτωση δεν έγινε. Δοκίμασε ξανά." : `Φορτώθηκαν ${formatEur(cents)} στην κάρτα.`);
  };

  const saveLimit = async () => {
    const cents = limit.trim() === "" ? null : parseEur(limit);
    if (limit.trim() !== "" && !cents) return setMsg({ ok: false, text: "Γράψε όριο σε ευρώ ή άφησέ το κενό." });
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.rpc("jfb_parent_card_limit_eur" as never, { p_child_id: child.id, p_cents: cents } as never);
    done(!error, error ? "Δεν αποθηκεύτηκε. Δοκίμασε ξανά." : "Το όριο αποθηκεύτηκε.");
  };

  const markBought = async (id: string) => {
    const { error } = await supabase.rpc("jfb_parent_mark_bought" as never, { p_payment_id: id, p_bought: true } as never);
    if (error) return setMsg({ ok: false, text: "Δεν αποθηκεύτηκε. Δοκίμασε ξανά." });
    reload();
  };

  if (child.stage === "teen") {
    return (
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <StageSwitch child={child} onChanged={onChanged} />
        <TeenCard child={child} />
      </div>
    );
  }

  const spent = weekSpentCents(rows);
  const toBuy = (rows ?? []).filter((r) => r.kind === "payment" && r.status === "to_buy").reverse();

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <StageSwitch child={child} onChanged={onChanged} />
      <div className="grid gap-5 sm:grid-cols-[220px_1fr]">
        <div>
          <KibCard color={child.card_color} pattern={child.card_pattern} name={child.name} coins={child.coins} euroCents={child.card_eur_cents} level={child.level} compact />
          <p className="mt-2 text-center text-xs text-[oklch(0.5_0.04_250)]">KidsCoins: 🪙 {child.coins} (χωριστά από την κάρτα)</p>
        </div>
        <div className="space-y-4">
          <button
            disabled={busy}
            onClick={toggleLock}
            className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition-colors disabled:opacity-50 ${child.card_parent_locked ? "border-red-300 bg-red-50 text-red-700" : "border-[oklch(0.85_0.04_250)] text-[oklch(0.3_0.08_250)] hover:bg-[oklch(0.97_0.01_250)]"}`}
          >
            <span className="flex items-center gap-2">
              {child.card_parent_locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4 text-[oklch(0.55_0.17_173)]" />}
              {child.card_parent_locked ? "Κλειδωμένη από εσένα" : "Η κάρτα είναι ενεργή"}
            </span>
            <span className="font-bold">{child.card_parent_locked ? "Ξεκλείδωσε" : "Κλείδωσε"}</span>
          </button>
          {child.card_locked && !child.card_parent_locked && (
            <p className="text-xs text-[oklch(0.5_0.04_250)]">Το παιδί έχει κλειδώσει μόνο του την κάρτα του.</p>
          )}

          <div>
            <label className={labelCls}>💶 Φόρτωσε χαρτζιλίκι (€)</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input inputMode="decimal" value={topup} onChange={(e) => setTopup(e.target.value)} placeholder="π.χ. 20" className={`${inputCls} sm:w-28`} aria-label="Ποσό σε ευρώ" />
              <input value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} placeholder="Σημείωση, π.χ. Χαρτζιλίκι Δεκεμβρίου" className={inputCls} />
              <button disabled={busy} onClick={load} className={`${btnCls} py-2.5`}>Φόρτωσε</button>
            </div>
            <p className="mt-1 text-xs text-[oklch(0.5_0.04_250)]">
              Βάλε στην κάρτα το πραγματικό χαρτζιλίκι του παιδιού. Από αυτό πληρώνει όσα έχεις στη λίστα του Καταστήματος.
            </p>
          </div>

          <div>
            <label className={labelCls}>Όριο ανά εβδομάδα (€)</label>
            <div className="flex gap-2">
              <input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="Χωρίς όριο" className={inputCls} />
              <button disabled={busy} onClick={saveLimit} className={btnCls}>Αποθήκευση</button>
            </div>
            <p className="mt-1 text-xs text-[oklch(0.5_0.04_250)]">
              Τις τελευταίες 7 ημέρες: {rows ? formatEur(spent) : "…"}
              {child.card_weekly_limit_cents ? ` από ${formatEur(child.card_weekly_limit_cents)}` : ""}. Άφησέ το κενό για να μην υπάρχει όριο.
            </p>
          </div>
          {msg && <p className={`text-xs font-bold ${msg.ok ? "text-[oklch(0.45_0.12_173)]" : "text-red-600"}`}>{msg.text}</p>}
        </div>
      </div>

      <div className="mt-5 rounded-xl bg-[oklch(0.98_0.02_80)] p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-[oklch(0.35_0.08_250)]">
          <ShoppingBag className="h-4 w-4" /> Να αγοράσεις
        </p>
        {toBuy.length === 0 ? (
          <p className="mt-1 text-sm text-[oklch(0.55_0.04_250)]">Δεν περιμένει καμία αγορά.</p>
        ) : (
          <ul className="mt-2 divide-y divide-[oklch(0.92_0.02_250)]">
            {toBuy.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="text-[oklch(0.3_0.08_250)]">
                  {p.emoji} {p.description} · <b>{formatEur(-p.amount_cents)}</b>
                  <span className="ml-1 text-xs text-[oklch(0.55_0.04_250)]">
                    ({new Date(p.created_at).toLocaleDateString("el-GR", { day: "numeric", month: "short" })})
                  </span>
                </span>
                <button onClick={() => markBought(p.id)} className="shrink-0 rounded-full bg-[oklch(0.94_0.06_173)] px-3 py-1 text-xs font-bold text-[oklch(0.35_0.1_173)]">
                  ✓ Το αγόρασα
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-[oklch(0.5_0.04_250)]">Το παιδί πλήρωσε ήδη με την κάρτα του. Πάτα «Το αγόρασα» όταν του το πάρεις.</p>
      </div>

      <button
        onClick={() => setShowStatement((v) => !v)}
        className="mt-4 w-full rounded-xl border border-[oklch(0.85_0.04_250)] py-2.5 text-sm font-bold text-[oklch(0.4_0.08_250)] hover:bg-[oklch(0.97_0.01_250)]"
      >
        {showStatement ? "Κλείσε τη μηνιαία κίνηση" : "Δες τη μηνιαία κίνηση"}
      </button>
      {showStatement && (
        <div className="mt-3 space-y-3">
          <CardStatement childId={child.id} balanceCents={child.card_eur_cents} name={child.name} forParent onChanged={reload} />
          <MonthlyStatement childId={child.id} coins={child.coins} name={child.name} forParent />
        </div>
      )}
    </div>
  );
}

export function ParentCardControls({ children, onChanged }: { children: ParentChild[]; onChanged: () => void }) {
  if (children.length === 0) return null;
  return (
    <section className="mb-6">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold text-[oklch(0.35_0.08_250)]">
        <CreditCard className="h-5 w-5" /> Η κάρτα του παιδιού
      </h2>
      <p className="mb-3 text-sm text-[oklch(0.5_0.04_250)]">
        Στο Junior η κάρτα έχει το πραγματικό χαρτζιλίκι του παιδιού σε ευρώ. Εσύ το φορτώνεις, το παιδί πληρώνει από τη λίστα του Καταστήματος
        και εσύ αγοράζεις ό,τι πλήρωσε. Τα KidsCoins μένουν χωριστά. Στο Teen την κάρτα τη διαχειρίζεται μόνο του.
      </p>
      <div className="flex flex-col gap-3">
        {children.map((c) => (
          <ChildCard key={c.id} child={c} onChanged={onChanged} />
        ))}
      </div>
    </section>
  );
}

// The Shop's list: real things with real prices (jfb_rewards.price_cents).
// Older rewards in KidsCoins (no price in euros) are not shown any more.
export function ParentRewards({ parentId }: { parentId: string }) {
  const [items, setItems] = useState<JFBReward[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("jfb_rewards")
      .select("*")
      .eq("parent_id", parentId)
      .eq("active", true)
      .not("price_cents", "is", null)
      .order("price_cents");
    setItems(data ?? []);
  }, [parentId]);

  useEffect(() => { load(); }, [load]);

  const insert = async (itemName: string, cents: number, emoji: string) => {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase
      .from("jfb_rewards")
      .insert({ parent_id: parentId, name: itemName.trim().slice(0, 60), cost: 0, price_cents: Math.min(cents, 100000), emoji });
    setBusy(false);
    if (err) {
      setError("Δεν προστέθηκε. Δοκίμασε ξανά.");
      return false;
    }
    load();
    return true;
  };

  const add = async () => {
    const cents = parseEur(price);
    if (!name.trim() || !cents) {
      setError("Γράψε τι είναι και πόσο κοστίζει σε ευρώ, π.χ. 2,50.");
      return;
    }
    if (await insert(name, cents, "🛍️")) { setName(""); setPrice(""); }
  };

  const taken = new Set(items.map((r) => r.name.trim().toLowerCase()));
  const ideas = ITEM_IDEAS.filter((i) => !taken.has(i.name.toLowerCase()));

  // Hidden, not deleted, so past payments keep their item.
  const remove = async (id: string) => {
    await supabase.from("jfb_rewards").update({ active: false }).eq("id", id);
    load();
  };

  return (
    <section className="mb-6 rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold text-[oklch(0.35_0.08_250)]">
        <ShoppingBag className="h-5 w-5" /> Τι μπορεί να αγοράσει με την κάρτα
      </h2>
      <p className="mb-4 text-sm text-[oklch(0.5_0.04_250)]">
        Γράψε πράγματα που αγοράζει στην πραγματικότητα, με την πραγματική τους τιμή. Το παιδί πληρώνει από το χαρτζιλίκι της κάρτας του και
        εσύ του τα αγοράζεις. Έτσι μαθαίνει πόσο κοστίζουν και να διαλέγει.
      </p>
      {items.length === 0 ? (
        <p className="mb-4 text-sm text-[oklch(0.55_0.04_250)]">Η λίστα είναι άδεια.</p>
      ) : (
        <ul className="mb-4 divide-y divide-[oklch(0.92_0.02_250)]">
          {items.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-2">
              <span className="text-[oklch(0.3_0.08_250)]">{r.emoji ?? "🛍️"} {r.name}</span>
              <span className="flex items-center gap-3">
                <span className="text-sm font-bold text-[oklch(0.4_0.08_250)]">{formatEur(r.price_cents ?? 0)}</span>
                <button onClick={() => remove(r.id)} aria-label={`Αφαίρεση: ${r.name}`} className="rounded-lg p-1.5 text-[oklch(0.55_0.15_25)] hover:bg-red-50">
                  <Trash2 className="h-4 w-4" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input type="text" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Τι είναι, π.χ. Παγωτό" className={inputCls} />
        <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="€, π.χ. 2" className={`${inputCls} sm:w-28`} aria-label="Τιμή σε ευρώ" />
        <button disabled={busy} onClick={add} className={`${btnCls} py-2.5`}>Προσθήκη</button>
      </div>
      {error && <p className="mt-2 text-sm font-bold text-red-600">{error}</p>}

      {ideas.length > 0 && (
        <div className="mt-5 border-t border-[oklch(0.92_0.02_250)] pt-4">
          <p className="text-sm font-semibold text-[oklch(0.35_0.08_250)]">💡 Έτοιμες ιδέες: πάτα μία για να μπει στη λίστα</p>
          <p className="mt-0.5 text-xs text-[oklch(0.5_0.04_250)]">
            Οι τιμές είναι ενδεικτικές. Για άλλη τιμή, γράψε το πράγμα στη φόρμα από πάνω. Βάλε μικρές και μεγάλες τιμές, ώστε το παιδί να μάθει
            να μαζεύει για κάτι μεγαλύτερο.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {ideas.map((i) => (
              <button
                key={i.name}
                disabled={busy}
                onClick={() => insert(i.name, i.cents, i.emoji)}
                className="rounded-full border border-[oklch(0.85_0.04_250)] bg-[oklch(0.98_0.01_250)] px-3 py-1.5 text-sm text-[oklch(0.3_0.08_250)] hover:border-[oklch(0.55_0.18_250)] hover:bg-[oklch(0.95_0.03_250)] disabled:opacity-50"
              >
                {i.emoji} {i.name} · <span className="font-bold">{formatEur(i.cents)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
