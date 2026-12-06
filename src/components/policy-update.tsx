import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { supabase } from "@/lib/supabaseClient";
import { PRIVACY_CHANGES } from "@/lib/privacy-version";
import { DeleteAccount } from "@/components/delete-account";
import { acceptPolicy, getPolicyStatus, type PolicyStatus } from "@/lib/policy.functions";

// When the privacy policy changes (PRIVACY_VERSION), a parent or teacher who
// agreed to an older version sees this box once they sign in, and agrees
// again before using the app. Not shown on the policy pages themselves, so
// they can be read first. A parent who does not agree can sign out and
// delete the account from their page.

const READ_PAGES = ["/privacy", "/privacy-kids", "/terms"];

export function PolicyUpdate() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [status, setStatus] = useState<PolicyStatus>({ needed: false });
  const [agree, setAgree] = useState(false);
  const [inform, setInform] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refuse, setRefuse] = useState(false);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        if (alive) setStatus({ needed: false });
        return;
      }
      try {
        const res = await getPolicyStatus();
        if (alive) setStatus(res);
      } catch {
        // No box if the check fails: it is asked again on the next visit.
      }
    };
    check();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") check();
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  if (!status.needed || READ_PAGES.includes(path)) return null;
  const teacherWithStudents = status.role === "teacher" && status.schoolStudents > 0;
  const ready = agree && (!teacherWithStudents || inform);

  async function accept() {
    if (!status.needed || !ready) return;
    setBusy(true);
    setError("");
    try {
      const res = await acceptPolicy({ data: { version: status.version, informParents: teacherWithStudents ? inform : undefined } });
      if (!res.ok) throw new Error();
      await supabase.auth.refreshSession();
      setStatus({ needed: false });
    } catch {
      setError("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
    }
    setBusy(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="policy-update-title">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 text-gray-900 shadow-xl">
        <p className="text-4xl">🔒</p>
        <h2 id="policy-update-title" className="mt-2 text-2xl font-black">
          Άλλαξε η Πολιτική Απορρήτου
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          {status.accepted ? "Από την τελευταία φορά που συμφωνήσατε, αλλάξαμε τα εξής:" : "Πριν συνεχίσετε, δείτε τι ισχύει από σήμερα:"}
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed">
          {PRIVACY_CHANGES.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <p className="mt-4 text-sm">
          Διαβάστε τα πλήρη κείμενα:{" "}
          <a href="/privacy" target="_blank" rel="noreferrer" className="font-bold text-[oklch(0.45_0.2_292)] underline">
            Πολιτική Απορρήτου
          </a>
          ,{" "}
          <a href="/terms" target="_blank" rel="noreferrer" className="font-bold text-[oklch(0.45_0.2_292)] underline">
            Όροι Χρήσης
          </a>{" "}
          και{" "}
          <a href="/privacy-kids" target="_blank" rel="noreferrer" className="font-bold text-[oklch(0.45_0.2_292)] underline">
            η εκδοχή για τα παιδιά
          </a>
          .
        </p>

        <label className="mt-5 flex items-start gap-3 rounded-2xl bg-[oklch(0.96_0.03_292)] p-4 text-sm">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            {status.role === "teacher"
              ? "Διάβασα και συμφωνώ με τη νέα Πολιτική Απορρήτου και τους Όρους Χρήσης."
              : "Είμαι γονιός ή κηδεμόνας. Διάβασα και συμφωνώ με τη νέα Πολιτική Απορρήτου και τους Όρους Χρήσης, για εμένα και για τα παιδιά μου."}
          </span>
        </label>
        {teacherWithStudents && (
          <label className="mt-3 flex items-start gap-3 rounded-2xl bg-[oklch(0.96_0.03_292)] p-4 text-sm">
            <input type="checkbox" checked={inform} onChange={(e) => setInform(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
            <span>
              Θα ενημερώσω τους γονείς των {status.schoolStudents === 1 ? "μαθητών" : `${status.schoolStudents} μαθητών`} μου για τις αλλαγές.
            </span>
          </label>
        )}

        {error && <p className="mt-3 text-sm font-bold text-red-700">{error}</p>}

        <button
          onClick={accept}
          disabled={!ready || busy}
          className="mt-5 w-full rounded-2xl bg-[oklch(0.57_0.23_292)] py-3 font-bold text-white hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "Αποθήκευση…" : "Συμφωνώ και συνεχίζω"}
        </button>
        <button onClick={() => setRefuse((v) => !v)} className="mt-4 w-full text-center text-sm font-bold text-gray-600 underline">
          Δε συμφωνώ
        </button>
        {refuse && (
          <div className="mt-3 space-y-3 rounded-2xl border border-red-200 p-4 text-sm">
            <p>
              Χωρίς τη συμφωνία σας δεν μπορείτε να συνεχίσετε να χρησιμοποιείτε την εφαρμογή. Μπορείτε να αποσυνδεθείτε και να το σκεφτείτε ή να
              διαγράψετε τον λογαριασμό σας.
            </p>
            <button onClick={signOut} className="w-full rounded-2xl border border-gray-300 py-2.5 font-bold hover:bg-gray-50">
              Αποσύνδεση
            </button>
            <DeleteAccount bare />
          </div>
        )}
      </div>
    </div>
  );
}
