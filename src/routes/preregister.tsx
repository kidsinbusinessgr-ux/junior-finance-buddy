import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BrightlyNav } from "@/components/brightly-nav";
import { supabase } from "@/integrations/supabase/client";
import { getSignupSource } from "@/lib/signup-source";
import { FOUNDING_SCHOOL_SPOTS, PRICES } from "@/lib/plans-2027";

// Pre-registration for 2027–28: no card and no payment. Families keep the
// founding-member price; schools ask for the founding-school offer. In July
// 2027 each address gets an email with the payment link.

export const Route = createFileRoute("/preregister")({
  head: () => ({
    meta: [
      { title: "Προεγγραφή 2027–28 – Kids in Business" },
      { name: "description", content: "Κράτησε την τιμή ιδρυτικού μέλους για τη σχολική χρονιά 2027–28. Χωρίς κάρτα και χωρίς χρέωση τώρα." },
    ],
  }),
  component: PreregisterPage,
});

type Kind = "family" | "school";
const input = "w-full rounded-xl border border-[oklch(0.88_0.03_292)] bg-white px-4 py-3 text-sm outline-none focus:border-[oklch(0.57_0.23_292)]";
const purple = "oklch(0.57 0.23 292)";

function PreregisterPage() {
  const [kind, setKind] = useState<Kind>("family");
  const [plan, setPlan] = useState("one");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [school, setSchool] = useState("");
  const [students, setStudents] = useState("");
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [spots, setSpots] = useState<number | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("type") === "school") {
      setKind("school");
      setPlan("secondary");
    }
    supabase.auth.getUser().then(({ data }) => {
      setUserId(data.user?.id ?? null);
      if (data.user?.email) setEmail(data.user.email);
    });
    supabase.rpc("jfb_founding_school_spots_left" as never).then(({ data, error: e }) => {
      if (!e && typeof data === "number") setSpots(data);
    });
  }, []);

  function choose(k: Kind) {
    setKind(k);
    setPlan(k === "family" ? "one" : "secondary");
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const mail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return setError("Γράψτε ένα σωστό email.");
    const count = Number(students);
    if (kind === "school") {
      if (school.trim().length < 2) return setError("Γράψτε το όνομα του σχολείου.");
      if (!Number.isInteger(count) || count < 1 || count > 5000) return setError("Γράψτε περίπου πόσοι μαθητές θα συμμετέχουν.");
    }
    if (!consent) return setError("Χρειάζεται η συμφωνία σας για να σας στείλουμε email τον Ιούλιο.");

    setBusy(true);
    // No .select(): visitors who are not signed in cannot read the table back.
    const { error: dbError } = await supabase.from("jfb_preregistrations" as never).insert({
      kind,
      plan,
      email: mail,
      name: name.trim() || null,
      school_name: kind === "school" ? school.trim() : null,
      students: kind === "school" ? count : null,
      note: note.trim() || null,
      user_id: userId,
      source: getSignupSource(),
      consent_contact: true,
    } as never);
    setBusy(false);
    if (dbError && dbError.code !== "23505") {
      console.error("preregistration failed", dbError.message);
      return setError("Κάτι δεν πήγε καλά. Δοκιμάστε ξανά σε λίγο.");
    }
    // 23505: the same email has already pre-registered, which is fine.
    setDone(true);
  }

  const option = (active: boolean) =>
    `flex-1 rounded-xl border-2 p-4 text-left transition-all ${active ? "border-[oklch(0.57_0.23_292)] bg-[oklch(0.97_0.02_292)]" : "border-[oklch(0.92_0.02_292)] bg-white"}`;

  return (
    <main className="min-h-screen bg-background">
      <section className="bg-[oklch(0.57_0.23_292)] px-6 pb-16 pt-5 text-primary-foreground lg:px-16">
        <div className="mx-auto max-w-[1440px]">
          <BrightlyNav active="pricing" />
          <div className="mx-auto max-w-2xl pt-14 text-center">
            <p className="text-sm font-black uppercase tracking-[0.17em] text-[oklch(0.86_0.1_292)]">Σχολική χρονιά 2027–28</p>
            <h1 className="mt-4 text-4xl font-black leading-tight sm:text-5xl">Προεγγραφή</h1>
            <p className="mt-5 text-lg leading-relaxed text-[oklch(0.96_0.02_292)]">
              Η εφαρμογή είναι δωρεάν μέχρι 30 Ιουνίου 2027. Οι εγγραφές για τη νέα χρονιά ανοίγουν την 1η Ιουλίου 2027.
              Με την προεγγραφή κρατάτε θέση και τιμή. Δε χρειάζεται κάρτα και δε χρεώνεται τίποτα τώρα.
            </p>
          </div>
        </div>
      </section>

      <section className="px-6 py-14">
        <div className="mx-auto max-w-xl">
          {done ? (
            <div className="rounded-2xl bg-card p-8 text-center ring-1 ring-border">
              <p className="text-4xl">🎉</p>
              <h2 className="mt-3 text-2xl font-black">Η προεγγραφή σας καταχωρίστηκε!</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {kind === "family"
                  ? "Τον Ιούλιο 2027 θα σας στείλουμε email με τον σύνδεσμο πληρωμής και την τιμή ιδρυτικού μέλους. Μέχρι τότε όλα μένουν δωρεάν."
                  : "Θα επικοινωνήσουμε μαζί σας για μια σύντομη γνωριμία και για την προσφορά των σχολείων-ιδρυτών."}
              </p>
              <Link to="/" className="mt-6 inline-block rounded-xl px-6 py-3 text-sm font-black text-white" style={{ background: purple }}>
                Επιστροφή στην αρχική
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-5 rounded-2xl bg-card p-6 ring-1 ring-border sm:p-8">
              <div className="flex gap-3">
                <button type="button" onClick={() => choose("family")} className={option(kind === "family")}>
                  <p className="text-2xl">👨‍👩‍👧</p>
                  <p className="mt-1 font-black">Οικογένεια</p>
                </button>
                <button type="button" onClick={() => choose("school")} className={option(kind === "school")}>
                  <p className="text-2xl">🏫</p>
                  <p className="mt-1 font-black">Σχολείο</p>
                </button>
              </div>

              {kind === "family" ? (
                <div className="flex flex-col gap-3">
                  <p className="text-sm font-black">Τι σας ενδιαφέρει;</p>
                  {(["one", "family"] as const).map((p) => (
                    <label key={p} className={`${option(plan === p)} cursor-pointer`}>
                      <input type="radio" name="plan" className="sr-only" checked={plan === p} onChange={() => setPlan(p)} />
                      <p className="font-black">{p === "one" ? "Ένα παιδί" : "Οικογένεια (αδέρφια)"}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Ιδρυτικό μέλος: <b className="text-foreground">€{PRICES[p].foundingYear} τον χρόνο</b> αντί €{PRICES[p].year},
                        κλειδωμένη τιμή για 2 χρόνια. Ή €{PRICES[p].month} τον μήνα.
                      </p>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <p className="text-sm font-black">Τι σχολείο είναι;</p>
                  {(["primary", "secondary"] as const).map((p) => (
                    <label key={p} className={`${option(plan === p)} cursor-pointer`}>
                      <input type="radio" name="plan" className="sr-only" checked={plan === p} onChange={() => setPlan(p)} />
                      <p className="font-black">{p === "primary" ? "Δημοτικό" : "Γυμνάσιο ή Λύκειο"}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {p === "primary"
                          ? `Το βιβλίο Kids in Business για παιδιά 7–12 ετών: €${PRICES.school.primary} ανά μαθητή τον χρόνο.`
                          : `Η εφαρμογή Buddy για μαθητές 12–17 ετών: €${PRICES.school.secondary} ανά μαθητή τον χρόνο.`}
                      </p>
                    </label>
                  ))}
                  <p className="rounded-xl bg-[oklch(0.97_0.05_91)] p-4 text-sm leading-relaxed">
                    🏅 <b>Σχολεία-ιδρυτές:</b> τα πρώτα {FOUNDING_SCHOOL_SPOTS} σχολεία που θα υπογράψουν μέχρι 30 Ιουνίου 2027 έχουν
                    έκπτωση {PRICES.school.foundingDiscount}% για το 2027–28 και κλειδωμένη τιμή για 2 χρόνια.
                    {spots !== null && <> Απομένουν <b>{spots} από {FOUNDING_SCHOOL_SPOTS}</b> θέσεις.</>}
                  </p>
                  <input value={school} onChange={(e) => setSchool(e.target.value)} maxLength={150} placeholder="Όνομα σχολείου" className={input} />
                  <input value={students} onChange={(e) => setStudents(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="Περίπου πόσοι μαθητές;" className={input} />
                </div>
              )}

              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100}
                placeholder={kind === "school" ? "Όνομα υπεύθυνου (προαιρετικό)" : "Το όνομά σας (προαιρετικό)"} className={input} />
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" maxLength={200} placeholder="Email" className={input} />
              {kind === "school" && (
                <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3}
                  placeholder="Κάτι που θέλετε να μας πείτε; (προαιρετικό)" className={input} />
              )}

              <label className="flex items-start gap-3 text-sm leading-relaxed">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4" />
                <span>
                  Συμφωνώ να κρατηθεί το email μου για αυτή την προεγγραφή και να μου σταλεί email για τις εγγραφές του 2027–28.
                  Δείτε την <Link to="/privacy" target="_blank" className="font-bold underline">Πολιτική Απορρήτου</Link>.
                </span>
              </label>

              {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

              <button type="submit" disabled={busy} className="rounded-xl py-3.5 text-sm font-black text-white transition-all hover:-translate-y-0.5 disabled:opacity-60" style={{ background: purple }}>
                {busy ? "Αποστολή…" : "Κάνε προεγγραφή"}
              </button>
              <p className="text-center text-xs text-muted-foreground">Χωρίς κάρτα · Καμία χρέωση τώρα · Μπορείτε να μην εγγραφείτε τελικά</p>
              <p className="text-center text-xs text-muted-foreground">
                <Link to="/about" className="font-bold underline">Ποιοι είμαστε και τι κάνουμε με τα δεδομένα</Link>
              </p>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
