import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { DELETE_WORD, deleteMyAccount } from "@/lib/account.functions";

// At the end of the parent's page: deleting the account for good, with the
// children's accounts. The parent types ΔΙΑΓΡΑΦΗ to confirm.

// kids: the children to name in the warning; undefined when not known
// (the re-consent box), then the warning speaks of them in general.
export function DeleteAccount({ kids, bare }: { kids?: { id: string; name: string; avatar?: string | null }[]; bare?: boolean }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (word.trim() !== DELETE_WORD) return;
    setBusy(true);
    setError("");
    try {
      const res = await deleteMyAccount({ data: { confirm: DELETE_WORD } });
      if (!res.ok) {
        setError(
          res.reason === "has_students"
            ? "Έχεις ακόμα μαθητές σε τάξεις. Διάγραψέ τους πρώτα από τη σελίδα «Οι τάξεις μου» και μετά διάγραψε τον λογαριασμό σου."
            : res.reason === "child"
              ? "Τον λογαριασμό ενός παιδιού τον διαγράφει ο γονιός ή ο εκπαιδευτικός του."
              : res.reason === "login"
                ? "Συνδέσου ξανά και δοκίμασε πάλι."
                : "Δεν έγινε η διαγραφή. Δοκίμασε ξανά.",
        );
        setBusy(false);
        return;
      }
      await supabase.auth.signOut();
      if (bare) window.location.href = "/";
      else navigate({ to: "/" });
    } catch {
      setError("Δεν έγινε η διαγραφή. Δοκίμασε ξανά.");
      setBusy(false);
    }
  }

  return (
    <section className={bare ? "" : "mt-10 rounded-2xl border border-red-200 bg-white p-5"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-red-700">Διαγραφή λογαριασμού</h2>
          <p className="text-sm text-[oklch(0.5_0.04_250)]">Σβήνει οριστικά τον λογαριασμό σου και τους λογαριασμούς των παιδιών σου.</p>
        </div>
        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-full border border-red-300 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50"
        >
          {open ? "Κλείσε" : "Θέλω να διαγράψω τον λογαριασμό μου"}
        </button>
      </div>

      {open && (
        <div className="mt-4 space-y-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800">
          <p className="font-bold">Θα διαγραφούν οριστικά:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>ο λογαριασμός σου, με τις δουλειές, τις ανταμοιβές και το χαρτζιλίκι που έχεις ορίσει,</li>
            {kids === undefined ? (
              <li>οι λογαριασμοί των παιδιών σου, αν έχεις: πρόοδος στα μαθήματα, KidsCoins, στόχοι, επενδύσεις, startups και οι εικόνες τους.</li>
            ) : kids.length > 0 ? (
              <li>
                οι λογαριασμοί των παιδιών σου ({kids.map((k) => `${k.avatar ?? ""} ${k.name}`.trim()).join(", ")}): πρόοδος στα μαθήματα, KidsCoins,
                στόχοι, επενδύσεις, startups και οι εικόνες τους.
              </li>
            ) : (
              <li>δεν έχεις συνδέσει παιδιά, οπότε δε σβήνεται άλλος λογαριασμός.</li>
            )}
          </ul>
          <p>
            Η διαγραφή <b>δεν αναιρείται</b>. Αν έχεις πληρώσει συνδρομή, τα στοιχεία της πληρωμής τα κρατά ο πάροχος πληρωμών (Stripe), όπως ορίζει ο
            νόμος για τα παραστατικά.
          </p>
          <label className="block">
            <span className="font-bold">Γράψε «{DELETE_WORD}» για να επιβεβαιώσεις:</span>
            <input
              value={word}
              onChange={(e) => setWord(e.target.value.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase())}
              placeholder={DELETE_WORD}
              className="mt-2 w-full rounded-xl border border-red-300 bg-white p-3 text-base text-gray-900 outline-none focus:ring-2 focus:ring-red-300"
            />
          </label>
          {error && <p className="font-bold">{error}</p>}
          <button
            disabled={busy || word.trim() !== DELETE_WORD}
            onClick={remove}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 py-3 font-bold text-white hover:bg-red-700 disabled:opacity-50"
          >
            <Trash2 size={16} /> {busy ? "Διαγραφή…" : "Διάγραψε οριστικά τον λογαριασμό μου"}
          </button>
        </div>
      )}
    </section>
  );
}
