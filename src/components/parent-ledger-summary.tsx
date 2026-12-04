import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { emojiFor, euroCents } from "@/components/money-ledger";

// The parent's read-only view of a child's money book: only the month's
// totals, never the entries one by one. Teachers never get it (the RPC refuses).

type Summary = {
  income: number;
  spent: number;
  needs: number;
  wants: number;
  entries: number;
  topCategory: string | null;
};

type Kid = { id: string; name: string; avatar: string | null };

const monthStart = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};

function KidSummary({ kid }: { kid: Kid }) {
  const [s, setS] = useState<Summary | null | "hidden">(null);

  useEffect(() => {
    supabase
      .rpc("jfb_parent_ledger_summary" as never, { p_child_id: kid.id, p_month: monthStart() } as never)
      .then(({ data, error }) => setS(error || !data ? "hidden" : (data as unknown as Summary)));
  }, [kid.id]);

  if (s === null || s === "hidden") return null;

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="font-semibold text-[oklch(0.3_0.08_250)]">
        {kid.avatar} {kid.name}
      </p>
      {s.entries === 0 ? (
        <p className="mt-1 text-sm text-[oklch(0.5_0.04_250)]">Δεν έχει γράψει ακόμα τίποτα αυτόν τον μήνα.</p>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
            <div>
              <p className="text-[oklch(0.5_0.04_250)]">Έσοδα</p>
              <p className="font-black text-[oklch(0.35_0.12_150)]">{euroCents(s.income)}</p>
            </div>
            <div>
              <p className="text-[oklch(0.5_0.04_250)]">Έξοδα</p>
              <p className="font-black text-[oklch(0.45_0.16_25)]">{euroCents(s.spent)}</p>
            </div>
            <div>
              <p className="text-[oklch(0.5_0.04_250)]">Έμειναν</p>
              <p className="font-black text-[oklch(0.4_0.18_292)]">{euroCents(s.income - s.spent)}</p>
            </div>
          </div>
          {s.spent > 0 && (
            <p className="mt-2 text-sm text-[oklch(0.5_0.04_250)]">
              ✅ Ανάγκες {euroCents(s.needs)} · ✨ Επιθυμίες {euroCents(s.wants)}
              {s.topCategory && (
                <>
                  {" "}
                  · Τα περισσότερα σε {emojiFor(s.topCategory)} «{s.topCategory}»
                </>
              )}
            </p>
          )}
          <p className="mt-1 text-xs text-[oklch(0.6_0.03_250)]">{s.entries} εγγραφές αυτόν τον μήνα</p>
        </>
      )}
    </div>
  );
}

export function ParentLedgerSummary({ kids }: { kids: Kid[] }) {
  if (kids.length === 0) return null;
  return (
    <section className="mb-6">
      <h2 className="text-lg font-semibold text-[oklch(0.35_0.08_250)]">📒 Τα χρήματα του μήνα</h2>
      <p className="mb-3 mt-1 text-sm text-[oklch(0.5_0.04_250)]">
        Το παιδί γράφει μόνο του τα αληθινά του έσοδα και έξοδα σε ευρώ. Εσείς βλέπετε μόνο τα σύνολα, όχι τις εγγραφές μία μία, για να
        μάθει να διαχειρίζεται τα χρήματά του με εμπιστοσύνη.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {kids.map((k) => (
          <KidSummary key={k.id} kid={k} />
        ))}
      </div>
    </section>
  );
}
