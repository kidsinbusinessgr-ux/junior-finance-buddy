import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { type ConsentInfo, decideConsent, getConsentInfo } from "@/lib/consent.functions";

// The page a parent opens from the consent email (/consent?t=<token>): what
// the app keeps about the child, then «Συμφωνώ» or «Δεν συμφωνώ».
export const Route = createFileRoute("/consent")({
  head: () => ({
    meta: [
      { title: "Συγκατάθεση γονιού – Kids in Business" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({ t: typeof s["t"] === "string" ? s["t"] : "" }),
  component: ConsentPage,
});

const PURPLE = { background: "#7B3FF2" };

function ConsentPage() {
  const { t } = Route.useSearch();
  const [info, setInfo] = useState<ConsentInfo | null>(null);
  const [isParent, setIsParent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"agreed" | "refused" | "error" | null>(null);
  const [confirmRefuse, setConfirmRefuse] = useState(false);

  useEffect(() => {
    if (!t) return setInfo({ ok: false });
    getConsentInfo({ data: { token: t } })
      .then(setInfo)
      .catch(() => setInfo({ ok: false }));
  }, [t]);

  const decide = async (agree: boolean) => {
    setBusy(true);
    try {
      const res = await decideConsent({ data: { token: t, agree, isParent: true } });
      setDone(res.ok ? (res.agreed ? "agreed" : "refused") : "error");
    } catch {
      setDone("error");
    }
    setBusy(false);
  };

  const box = (children: React.ReactNode) => (
    <main className="flex min-h-screen items-center justify-center bg-[#EFE7FF] px-4 py-10">
      <div className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <p className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-[#7B3FF2]">Kids in Business</p>
        {children}
      </div>
    </main>
  );

  if (!info) return box(<p className="text-muted-foreground">Φόρτωση…</p>);

  if (done === "agreed" || (info.ok && info.status === "given")) {
    return box(
      <>
        <h1 className="text-2xl font-black">Ευχαριστούμε! ✅</h1>
        <p className="mt-3 text-muted-foreground">
          Καταγράψαμε τη συγκατάθεσή σας. Το παιδί μπορεί τώρα να μπει στην εφαρμογή με το όνομα χρήστη και τον κωδικό του. Μπορείτε να
          ανακαλέσετε τη συγκατάθεση οποιαδήποτε στιγμή, γράφοντας στο kidsinbusinessgr@gmail.com.
        </p>
      </>,
    );
  }
  if (done === "refused") {
    return box(
      <>
        <h1 className="text-2xl font-black">Ο λογαριασμός διαγράφηκε</h1>
        <p className="mt-3 text-muted-foreground">
          Σεβόμαστε την απόφασή σας. Ο λογαριασμός του παιδιού και όλα τα στοιχεία του διαγράφηκαν. Δε θα λάβετε άλλο email από εμάς.
        </p>
      </>,
    );
  }
  if (done === "error" || !info.ok) {
    return box(
      <>
        <h1 className="text-2xl font-black">Ο σύνδεσμος δεν ισχύει</h1>
        <p className="mt-3 text-muted-foreground">
          Ίσως έληξε, ή ο εκπαιδευτικός έστειλε νεότερο email. Ανοίξτε τον σύνδεσμο από το πιο πρόσφατο email ή γράψτε μας στο
          kidsinbusinessgr@gmail.com.
        </p>
      </>,
    );
  }

  return box(
    <>
      <h1 className="text-2xl font-black sm:text-3xl">Συγκατάθεση γονιού</h1>
      <p className="mt-3 leading-relaxed text-gray-700">
        Το παιδί σας, <b>{info.childName}</b>, θέλει να μπει στην τάξη <b>«{info.className}»</b> (εκπαιδευτικός: {info.teacherName}
        {info.school ? `, ${info.school}` : ""}) στην εφαρμογή <b>Kids in Business Finance Buddy</b>, για μαθήματα οικονομικού αλφαβητισμού.
      </p>

      <div className="mt-5 space-y-2 rounded-2xl bg-[#EFE7FF] p-4 text-sm leading-relaxed text-gray-700">
        <p className="font-bold text-gray-800">Τι κρατάμε για το παιδί</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Το μικρό του όνομα με το αρχικό του επωνύμου, ένα εικονίδιο, όνομα χρήστη και κωδικό (κρυπτογραφημένο).</li>
          <li>Την πρόοδό του στην εφαρμογή: μαθήματα, εικονικά KidsCoins, εικονικές επενδύσεις και τις startups που φτιάχνει.</li>
          <li>Τις απαντήσεις και το σκορ του στο τεστ γνώσεων, πριν και μετά τα μαθήματα.</li>
          <li>Ο εκπαιδευτικός βλέπει την πρόοδο των μαθητών της τάξης του και τα αποτελέσματά τους στο τεστ.</li>
        </ul>
        <p>
          Η εφαρμογή λειτουργεί πιλοτικά. Βγάζουμε στατιστικά για τη χρήση της και για το τεστ και τα δείχνουμε σε άλλους μόνο ως
          συνολικούς αριθμούς, χωρίς ονόματα.
        </p>
        <p>
          Δε ζητάμε διεύθυνση, τηλέφωνο ή φωτογραφίες, δε δείχνουμε διαφημίσεις και δεν πουλάμε δεδομένα. Το email σας το σβήνουμε μόλις
          απαντήσετε.
        </p>
        <p>
          Όλες οι λεπτομέρειες υπάρχουν στην{" "}
          <Link to="/privacy" target="_blank" className="font-bold underline">
            Πολιτική Απορρήτου
          </Link>
          .
        </p>
      </div>

      <label htmlFor="is-parent" className="mt-5 flex items-start gap-3 rounded-xl bg-gray-50 p-3 text-sm text-gray-700">
        <input
          id="is-parent"
          type="checkbox"
          checked={isParent}
          onChange={(e) => setIsParent(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-[#7B3FF2]"
        />
        <span>
          Είμαι γονιός ή κηδεμόνας του παιδιού, διάβασα την Πολιτική Απορρήτου και συμφωνώ να χρησιμοποιεί το παιδί μου την εφαρμογή.
        </span>
      </label>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Button disabled={!isParent || busy} onClick={() => decide(true)} className="h-12 flex-1 rounded-full font-black" style={PURPLE}>
          {busy ? "…" : "Συμφωνώ"}
        </Button>
        {!confirmRefuse ? (
          <Button variant="outline" disabled={busy} onClick={() => setConfirmRefuse(true)} className="h-12 flex-1 rounded-full font-black">
            Δε συμφωνώ
          </Button>
        ) : (
          <Button variant="destructive" disabled={busy} onClick={() => decide(false)} className="h-12 flex-1 rounded-full font-black">
            Ναι, διαγραφή του λογαριασμού
          </Button>
        )}
      </div>
      {confirmRefuse && (
        <p className="mt-2 text-xs text-muted-foreground">Ο λογαριασμός του παιδιού θα διαγραφεί αμέσως, μαζί με όλα τα στοιχεία του.</p>
      )}
    </>,
  );
}
