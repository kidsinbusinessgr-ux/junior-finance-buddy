import { Glyph } from "@/components/glyph";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getAdminStats, type AdminStats, type BetaStats, type BookRegistrationItem, type FeedbackItem, type KnowledgeTestStats, type PreregItem, type PreregStatus, type SchoolStats, type ClassLicenceItem, listClassLicences, setClassLicence, setPreregStatus } from "@/lib/admin.functions";
import { subscribeThisBrowser, type PushState } from "@/lib/push-client";
import { SCHOOL_LICENCE_UNTIL } from "@/lib/plans-2027";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

// Access is checked on the server (ADMIN_EMAILS); the page only shows what it gets back.
function AdminPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [beta, setBeta] = useState<BetaStats | null>(null);
  const [schools, setSchools] = useState<SchoolStats | null>(null);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [bookRecent, setBookRecent] = useState<BookRegistrationItem[]>([]);
  const [tests, setTests] = useState<KnowledgeTestStats | null>(null);
  const [prereg, setPrereg] = useState<PreregItem[] | null>(null);
  const [alertState, setAlertState] = useState<PushState | "working" | null>(null);
  const [denied, setDenied] = useState<"login" | "forbidden" | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [deniedEmail, setDeniedEmail] = useState("");

  useEffect(() => {
    getAdminStats()
      .then((res) => {
        if (res.ok) { setStats(res.stats); setBeta(res.beta); setSchools(res.schools); setFeedback(res.feedback); setBookRecent(res.bookRecent); setTests(res.tests); setPrereg(res.prereg); }
        else if (res.reason === "failed") setFetchError("Σφάλμα φόρτωσης δεδομένων.");
        else { setDenied(res.reason); setDeniedEmail(res.email ?? ""); }
      })
      .catch(() => setFetchError("Σφάλμα φόρτωσης δεδομένων."))
      .finally(() => setLoading(false));
  }, []);

  if (denied) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-xs bg-white rounded-2xl p-8 shadow-sm ring-1 ring-gray-200 text-center">
          <p className="text-3xl mb-2"><Glyph e="🔐" /></p>
          <h1 className="text-xl font-black text-gray-800">Founder Dashboard</h1>
          <p className="text-sm text-gray-500 font-semibold mt-3">
            {denied === "login"
              ? "Συνδέσου με τον λογαριασμό διαχειριστή για να δεις τα στατιστικά."
              : "Αυτός ο λογαριασμός δεν έχει πρόσβαση σε αυτή τη σελίδα."}
          </p>
          {denied === "forbidden" && (
            <>
              {deniedEmail && <p className="mt-2 break-all text-xs font-bold text-gray-400">Λογαριασμός: {deniedEmail}</p>}
              <button
                type="button"
                onClick={async () => { await supabase.auth.signOut(); window.location.href = "/login"; }}
                className="mt-5 inline-block w-full py-3 rounded-xl font-black text-white"
                style={{ background: "#7B3FF2" }}
              >
                Σύνδεση με άλλο λογαριασμό →
              </button>
            </>
          )}
          {denied === "login" && (
            <Link
              to="/login"
              className="mt-5 inline-block w-full py-3 rounded-xl font-black text-white"
              style={{ background: "#7B3FF2" }}
            >
              Σύνδεση →
            </Link>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-1">
            <span className="text-2xl"><Glyph e="📊" /></span>
            <h1 className="text-2xl font-black text-gray-800">Founder Dashboard</h1>
          </div>
          <p className="text-gray-400 font-semibold text-sm ml-9">
            Kids in Business ·{" "}
            {new Date().toLocaleDateString("el-GR", { day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>

        {fetchError && (
          <div className="bg-red-50 text-red-600 text-sm font-semibold rounded-xl px-4 py-3 mb-6">
            {fetchError}
          </div>
        )}

        {loading ? (
          <div className="text-center py-20 text-gray-400 font-semibold animate-pulse">Φόρτωση…</div>
        ) : stats ? (
          <>
            <section className="mb-6">
              <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3 ml-1">
                Χρήστες
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard emoji="👨‍👩‍👧" label="Γονείς" value={stats.totalParents} sub="χωρίς τους εκπαιδευτικούς" />
                <StatCard
                  emoji="🎒"
                  label="Παιδιά / Μαθητές"
                  value={stats.totalChildren}
                  sub={schools ? `${schools.familyChildren} από οικογένειες · ${schools.students} από σχολεία` : "σύνολο"}
                />
                <StatCard
                  emoji="✅"
                  label="Γονείς με παιδί"
                  value={stats.parentsWithChildren}
                  sub={
                    stats.totalParents > 0
                      ? `${Math.round((stats.parentsWithChildren / stats.totalParents) * 100)}% activation`
                      : "—"
                  }
                  highlight
                />
                <StatCard emoji="🆕" label="Νέοι γονείς" value={stats.newParentsThisMonth} sub="αυτόν τον μήνα" />
              </div>
            </section>

            <section className="mb-6">
              <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3 ml-1">
                Ενεργότητα
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard
                  emoji="🔥"
                  label="Ενεργά παιδιά"
                  value={stats.activeChildren7d}
                  sub="τελευταίες 7 ημέρες"
                  highlight
                />
                <StatCard
                  emoji="📅"
                  label="Ενεργά παιδιά"
                  value={stats.activeChildren30d}
                  sub="τελευταίες 30 ημέρες"
                />
                <StatCard
                  emoji="🧹"
                  label="Δουλειές ολοκληρωμένες"
                  value={stats.totalChoresApproved}
                  sub="εγκεκριμένες"
                />
                <StatCard
                  emoji="🪙"
                  label="Νομίσματα"
                  value={stats.totalCoinsGiven}
                  sub="διανεμήθηκαν συνολικά"
                />
              </div>
            </section>

            <section className="mb-6">
              <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3 ml-1">
                Pipeline και αγορά
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <StatCard emoji="📋" label="Waitlist" value={stats.waitlistCount} sub="εγγεγραμμένοι" />
                <StatCard emoji="📖" label="Book Registrations" value={stats.bookRegistrations} sub="παιδιά" />
                <StatCard emoji="🌱" label="Νέα παιδιά" value={stats.newChildrenThisMonth} sub="αυτόν τον μήνα" />
              </div>
            </section>

            {prereg && <Preregistrations items={prereg} />}

            <ClassLicences />

            <BookSignups items={bookRecent} total={stats.bookRegistrations} />

            {schools && <SchoolsSection s={schools} />}

            {tests && <KnowledgeTests t={tests} />}

            {beta && (
              <section className="mb-6">
                <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3 ml-1">
                  Beta
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <StatCard emoji="📖" label="Γονείς από το βιβλίο" value={beta.parentsFromBook} sub="εγγραφές με ?from=book" highlight />
                  <StatCard emoji="✍️" label="Συγκατάθεση γονιού" value={beta.parentsWithConsent} sub="γονείς με αποδοχή απορρήτου" />
                  <StatCard emoji="🚀" label="Startups" value={beta.startups} sub={`${beta.startupsByKids} από παιδιά`} />
                  <StatCard emoji="🧠" label="Αποφάσεις ιδρυτών" value={beta.decisions} sub={`${beta.decisions7d} τις τελευταίες 7 ημέρες`} />
                  <StatCard emoji="🤝" label="Επενδύσεις σε γύρους" value={beta.pledges} sub={`${beta.pledgedCoins} KidsCoins`} />
                  <StatCard emoji="📈" label="Παιδιά με μετοχές" value={beta.stockHolders} sub="έχουν τουλάχιστον μία" />
                  <StatCard emoji="📚" label="Μαθήματα" value={beta.lessonsDone} sub="ολοκληρώσεις" />
                  <StatCard emoji="💬" label="Σχόλια" value={beta.feedbackCount} sub="από το κουμπί «Η γνώμη σου»" />
                </div>
              </section>
            )}

            <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-6 mb-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-black text-gray-700">Τι λένε οι χρήστες</h2>
                <button
                  type="button"
                  disabled={alertState === "working" || alertState === "subscribed"}
                  onClick={async () => {
                    setAlertState("working");
                    setAlertState(await subscribeThisBrowser(undefined, true));
                  }}
                  className="rounded-full bg-purple-50 px-3 py-1.5 text-xs font-black text-purple-700 ring-1 ring-purple-200 disabled:opacity-70"
                >
                  {alertState === "subscribed" ? "Θα ειδοποιείσαι κάθε πρωί"
                    : alertState === "working" ? "…"
                    : "Ειδοποίηση κάθε πρωί για νέα σχόλια"}
                </button>
              </div>
              {alertState === "denied" && (
                <p className="mb-3 text-xs font-semibold text-red-600">Ο browser έχει μπλοκάρει τις ειδοποιήσεις. Επίτρεψέ τες από το λουκέτο δίπλα στη διεύθυνση και ξαναπάτα.</p>
              )}
              {(alertState === "error" || alertState === "unsupported") && (
                <p className="mb-3 text-xs font-semibold text-red-600">Δεν ενεργοποιήθηκε. Δοκίμασε σε Chrome ή Edge.</p>
              )}
              {feedback.length === 0 ? (
                <p className="text-sm text-gray-400 font-semibold">Δεν έχει έρθει ακόμη κανένα σχόλιο.</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {feedback.map((f) => (
                    <li key={f.id} className="py-3">
                      <p className="text-xs font-bold text-gray-400">
                        {f.role === "child" ? "Παιδί" : "Γονιός"} · {f.name} ·{" "}
                        {new Date(f.created_at).toLocaleString("el-GR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        {f.page ? ` · ${f.page}` : ""}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-gray-800">{f.message}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-6 mb-6">
              <h2 className="text-sm font-black text-gray-700 mb-5">Funnel μετατροπής</h2>
              <div className="space-y-4">
                {(() => {
                  const maxVal = Math.max(
                    stats.waitlistCount,
                    stats.totalParents,
                    stats.parentsWithChildren,
                    stats.activeChildren7d,
                    1
                  );
                  return (
                    <>
                      <FunnelRow label="Waitlist" value={stats.waitlistCount} max={maxVal} color="bg-blue-400" />
                      <FunnelRow label="Εγγεγραμμένοι γονείς" value={stats.totalParents} max={maxVal} color="bg-purple-500" />
                      <FunnelRow
                        label="Γονείς που ενεργοποίησαν παιδί"
                        value={stats.parentsWithChildren}
                        max={maxVal}
                        color="bg-green-500"
                      />
                      <FunnelRow
                        label="Ενεργά παιδιά (7 ημέρες)"
                        value={stats.activeChildren7d}
                        max={maxVal}
                        color="bg-yellow-400"
                      />
                    </>
                  );
                })()}
              </div>
            </section>

          </>
        ) : null}
      </div>
    </main>
  );
}

// Students (children with a class code) and teachers, kept apart from families.
// The latest children who entered the book's code (app.kidsinbusiness.gr).
const PLAN_LABEL: Record<string, string> = {
  one: "Ένα παιδί",
  family: "Οικογένεια",
  primary: "Δημοτικό (βιβλίο)",
  secondary: "Γυμνάσιο/Λύκειο (Buddy)",
};
const STATUS_LABEL: Record<string, string> = { new: "νέα", contacted: "σε επαφή", signed: "υπέγραψε", declined: "δεν προχώρησε" };

// 2027–28 pre-registrations: families who keep the founding price, and schools to contact.
function Preregistrations({ items: initial }: { items: PreregItem[] }) {
  const [items, setItems] = useState(initial);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState("");
  async function changeStatus(id: string, status: PreregStatus) {
    setBusyId(id);
    setStatusError("");
    try {
      const res = await setPreregStatus({ data: { id, status } });
      if (res.ok) setItems((all) => all.map((r) => (r.id === id ? { ...r, status } : r)));
      else setStatusError("Η αλλαγή δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
    } catch {
      setStatusError("Η αλλαγή δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
    } finally {
      setBusyId(null);
    }
  }
  const families = items.filter((r) => r.kind === "family");
  const schools = items.filter((r) => r.kind === "school");
  const students = schools.reduce((s, r) => s + (r.students ?? 0), 0);
  const signed = schools.filter((r) => r.status === "signed").length;
  const date = (d: string) => new Date(d).toLocaleDateString("el-GR", { day: "numeric", month: "short", year: "numeric" });
  return (
    <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-6 mb-6">
      <h2 className="text-sm font-black text-gray-700">Προεγγραφές 2027–28</h2>
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard emoji="👨‍👩‍👧" label="Οικογένειες" value={families.length} sub={`${families.filter((r) => r.plan === "family").length} με αδέρφια`} />
        <StatCard emoji="🏫" label="Σχολεία" value={schools.length} sub={`${students} μαθητές περίπου`} />
        <StatCard emoji="✍️" label="Σχολεία-ιδρυτές" value={`${signed} / 5`} sub="υπέγραψαν" />
        <StatCard emoji="🔗" label="Από πού" value={[...new Set(items.map((r) => r.source).filter(Boolean))].join(", ") || "—"} sub="ετικέτες ?from=" />
      </div>
      {schools.length > 0 && (
        <>
          <h3 className="mt-5 mb-1 text-xs font-black uppercase tracking-widest text-gray-400">Σχολεία προς επικοινωνία</h3>
          <ul className="divide-y divide-gray-100">
            {schools.map((r) => (
              <li key={r.id} className="py-2.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-gray-800">{r.school_name} <span className="font-semibold text-gray-400">· {PLAN_LABEL[r.plan] ?? r.plan} · {r.students} μαθητές</span></span>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-500">{STATUS_LABEL[r.status] ?? r.status}</span>
                </div>
                <p className="text-xs font-semibold text-gray-400">{r.name ? `${r.name} · ` : ""}{r.email} · {date(r.created_at)}</p>
                {r.note && <p className="mt-1 text-xs text-gray-600">«{r.note}»</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {([
                    ["contacted", "Σε επαφή"],
                    ["signed", "Υπέγραψε"],
                    ["declined", "Δεν προχώρησε"],
                    ["new", "↺ Νέα"],
                  ] as const).filter(([s]) => s !== r.status).map(([s, label]) => (
                    <button
                      key={s}
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => changeStatus(r.id, s)}
                      className={`rounded-full px-3 py-1 text-xs font-bold disabled:opacity-50 ${s === "signed" ? "bg-green-600 text-white" : "bg-gray-100 text-gray-600"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          {statusError && <p className="mt-2 text-xs font-bold text-red-600">{statusError}</p>}
          {signed > 5 && <p className="mt-2 text-xs font-bold text-amber-600">Υπέγραψαν περισσότερα από 5 σχολεία: η τιμή των σχολείων-ιδρυτών ισχύει για τα πρώτα 5.</p>}
        </>
      )}
      {families.length > 0 && (
        <>
          <h3 className="mt-5 mb-1 text-xs font-black uppercase tracking-widest text-gray-400">Οικογένειες</h3>
          <ul className="divide-y divide-gray-100">
            {families.slice(0, 20).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="font-bold text-gray-800">{PLAN_LABEL[r.plan] ?? r.plan}</span>
                <span className="text-xs font-semibold text-gray-400">{r.email} · {date(r.created_at)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {items.length === 0 && <p className="mt-3 text-sm text-gray-400 font-semibold">Δεν υπάρχει ακόμη καμία προεγγραφή.</p>}
      <p className="mt-3 text-xs text-gray-400">Τα σχολεία που υπέγραψαν μειώνουν τον δημόσιο μετρητή «Απομένουν Χ από 5» στη σελίδα της προεγγραφής.</p>
    </section>
  );
}

// School licence per class: while valid, every student of the class has every lesson open.
function ClassLicences() {
  const [classes, setClasses] = useState<ClassLicenceItem[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    listClassLicences()
      .then((res) => (res.ok ? setClasses(res.classes) : setError("Οι τάξεις δε φορτώθηκαν.")))
      .catch(() => setError("Οι τάξεις δε φορτώθηκαν."));
  }, []);
  async function change(c: ClassLicenceItem, validUntil: string | null) {
    if (!validUntil && !window.confirm(`Να αφαιρεθεί η άδεια της τάξης «${c.name}»; Από την 1/7/2027 οι μαθητές της θα βλέπουν μόνο τα δωρεάν μαθήματα.`)) return;
    setBusyId(c.id);
    setError("");
    try {
      const res = await setClassLicence({ data: { classId: c.id, validUntil } });
      if (res.ok) setClasses((all) => (all ?? []).map((x) => (x.id === c.id ? { ...x, valid_until: validUntil } : x)));
      else setError("Η αλλαγή δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
    } catch {
      setError("Η αλλαγή δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
    } finally {
      setBusyId(null);
    }
  }
  const date = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("el-GR", { day: "numeric", month: "long", year: "numeric" });
  const today = new Date().toISOString().slice(0, 10);
  return (
    <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-6 mb-6">
      <h2 className="text-sm font-black text-gray-700">Άδειες τάξεων</h2>
      <p className="mt-1 text-xs text-gray-400">
        Με άδεια, όλοι οι μαθητές της τάξης βλέπουν όλα τα μαθήματα, και στο σπίτι. Χωρίς άδεια, από την 1/7/2027 βλέπουν μόνο τα δωρεάν μαθήματα (1 και 7).
      </p>
      {classes === null && !error && <p className="mt-3 text-sm text-gray-400">Φόρτωση…</p>}
      {classes && classes.length === 0 && <p className="mt-3 text-sm text-gray-400 font-semibold">Δεν υπάρχει ακόμη καμία τάξη.</p>}
      {classes && classes.length > 0 && (
        <ul className="mt-3 divide-y divide-gray-100">
          {classes.map((c) => {
            const valid = c.valid_until !== null && c.valid_until >= today;
            return (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-bold text-gray-800">{c.name} <span className="font-semibold text-gray-400">· {c.students} μαθητές</span></p>
                  <p className="text-xs font-semibold text-gray-400">{c.teacher}{c.school ? ` · ${c.school}` : ""}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {c.valid_until && (
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${valid ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                      {valid ? `ως ${date(c.valid_until)}` : `έληξε ${date(c.valid_until)}`}
                    </span>
                  )}
                  {c.valid_until !== SCHOOL_LICENCE_UNTIL && (
                    <button type="button" disabled={busyId === c.id} onClick={() => change(c, SCHOOL_LICENCE_UNTIL)}
                      className="rounded-full bg-green-600 px-3 py-1 text-xs font-bold text-white disabled:opacity-50">
                      Άδεια 2027–28
                    </button>
                  )}
                  {c.valid_until && (
                    <button type="button" disabled={busyId === c.id} onClick={() => change(c, null)}
                      className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-600 disabled:opacity-50">
                      Αφαίρεσε
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p className="mt-2 text-xs font-bold text-red-600">{error}</p>}
    </section>
  );
}

function BookSignups({ items, total }: { items: BookRegistrationItem[]; total: number }) {
  const week = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const thisWeek = items.filter((r) => new Date(r.registered_at).getTime() >= week).length;
  return (
    <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-6 mb-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-black text-gray-700">Εγγραφές από το βιβλίο</h2>
        <span className="text-xs font-bold text-gray-400">
          {thisWeek} τις τελευταίες 7 ημέρες · {total} συνολικά
        </span>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-gray-400 font-semibold">Δεν έχει γραφτεί ακόμη κανένα παιδί με τον κωδικό του βιβλίου.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {items.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span className="font-bold text-gray-800">
                {r.child_name}
                {r.child_age ? <span className="font-semibold text-gray-400"> · {r.child_age} ετών</span> : null}
              </span>
              <span className="text-xs font-semibold text-gray-400">
                {r.parent_email} ·{" "}
                {new Date(r.registered_at).toLocaleString("el-GR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
              </span>
            </li>
          ))}
        </ul>
      )}
      {total > items.length && <p className="mt-2 text-xs text-gray-400">Φαίνονται οι {items.length} πιο πρόσφατες.</p>}
    </section>
  );
}

// Evidence for a pilot: the same test before and after the lessons.
function KnowledgeTests({ t }: { t: KnowledgeTestStats }) {
  return (
    <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-6 mb-6">
      <h2 className="text-sm font-black text-gray-700">Τεστ γνώσεων πριν και μετά</h2>
      <p className="mt-1 text-xs text-gray-400">
        Οι μέσοι όροι μετρούν μόνο τα παιδιά που έκαναν και τα δύο τεστ. Τα πρώτα τεστ πριν από κάθε μάθημα είναι τα πιο αξιόπιστα για σύγκριση.
      </p>
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard emoji="📝" label="Πρώτο τεστ" value={t.pre} sub={`${t.preBeforeLessons} πριν από κάθε μάθημα`} />
        <StatCard emoji="🎓" label="Και τα δύο τεστ" value={t.pairs} sub={`${t.improved} βελτιώθηκαν`} highlight />
        <StatCard emoji="📈" label="Σωστές απαντήσεις" value={t.pairs ? `${t.avgPrePct}% → ${t.avgPostPct}%` : "—"} sub="πριν → μετά" />
        <StatCard emoji="💪" label="Αυτοπεποίθηση (1–5)" value={t.pairs ? `${t.avgConfidencePre} → ${t.avgConfidencePost}` : "—"} sub="πριν → μετά" />
      </div>
      {t.pairs > 0 && (
        <table className="mt-5 w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-gray-400">
              <th className="py-1 font-bold">Άξονας</th>
              <th className="py-1 text-right font-bold">Πριν</th>
              <th className="py-1 text-right font-bold">Μετά</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {t.perAxis.map((a) => (
              <tr key={a.id}>
                <td className="py-2 pr-3 font-bold text-gray-700">{a.label}</td>
                <td className="py-2 text-right font-bold text-gray-500">{a.prePct}%</td>
                <td className={`py-2 text-right font-black ${a.postPct > a.prePct ? "text-emerald-600" : "text-gray-700"}`}>{a.postPct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {t.pairs > 0 && (
        <table className="mt-5 w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-gray-400">
              <th className="py-1 font-bold">Ερώτηση</th>
              <th className="py-1 font-bold">Άξονας</th>
              <th className="py-1 text-right font-bold">Πριν</th>
              <th className="py-1 text-right font-bold">Μετά</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {t.perQuestion.map((q) => (
              <tr key={q.id}>
                <td className="py-2 pr-3 text-gray-700">{q.text}</td>
                <td className="py-2 pr-3 text-xs text-gray-400">{q.axis}</td>
                <td className="py-2 text-right font-bold text-gray-500">{q.prePct}%</td>
                <td className={`py-2 text-right font-black ${q.postPct > q.prePct ? "text-emerald-600" : "text-gray-700"}`}>{q.postPct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function SchoolsSection({ s }: { s: SchoolStats }) {
  const pct = (n: number) => (s.students > 0 ? `${Math.round((n / s.students) * 100)}% των μαθητών` : "—");
  return (
    <section className="mb-6">
      <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3 ml-1">Σχολεία</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard emoji="🧑‍🏫" label="Εκπαιδευτικοί" value={s.teachers} sub={`${s.classes} ${s.classes === 1 ? "τάξη" : "τάξεις"}`} />
        <StatCard emoji="🎒" label="Μαθητές" value={s.students} sub={`${s.newThisMonth} νέοι αυτόν τον μήνα`} highlight />
        <StatCard emoji="✅" label="Συναίνεση γονιού" value={s.consentGiven} sub={pct(s.consentGiven)} />
        <StatCard emoji="⏳" label="Περιμένουν γονιό" value={s.consentPending} sub="σβήνονται σε 14 ημέρες" />
        <StatCard emoji="🔥" label="Ενεργοί μαθητές" value={s.active7d} sub={`τελευταίες 7 ημέρες · ${s.active30d} σε 30`} highlight />
        <StatCard emoji="📚" label="Μαθήματα" value={s.lessonsDone} sub="ολοκληρώσεις από μαθητές" />
        <StatCard emoji="🚀" label="Startups" value={s.startups} sub={`${s.decisions} αποφάσεις ιδρυτών`} />
        <StatCard emoji="📈" label="Μαθητές με μετοχές" value={s.stockHolders} sub="έχουν τουλάχιστον μία" />
      </div>

      {s.perClass.length > 0 && (
        <div className="mt-3 overflow-x-auto rounded-2xl bg-white ring-1 ring-gray-200">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs font-black text-gray-400">
                <th className="px-4 py-3">Τάξη</th>
                <th className="px-2 py-3 text-right">Μαθητές</th>
                <th className="px-2 py-3 text-right">Συναίνεση</th>
                <th className="px-2 py-3 text-right"><Glyph e="⏳" /> Αναμονή</th>
                <th className="px-2 py-3 text-right">Ενεργοί 7ημ.</th>
                <th className="px-4 py-3 text-right">Μαθήματα</th>
              </tr>
            </thead>
            <tbody>
              {s.perClass.map((c, i) => (
                <tr key={i} className="border-t border-gray-100">
                  <td className="px-4 py-3">
                    <p className="font-black text-gray-800">{c.name}</p>
                    <p className="text-xs font-semibold text-gray-400">
                      {c.teacher}
                      {c.school ? ` · ${c.school}` : ""}
                    </p>
                  </td>
                  <td className="px-2 py-3 text-right font-black tabular-nums">{c.students}</td>
                  <td className="px-2 py-3 text-right tabular-nums">{c.consent_given}</td>
                  <td className="px-2 py-3 text-right tabular-nums">{c.consent_pending}</td>
                  <td className="px-2 py-3 text-right tabular-nums">{c.active7d}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.lessons}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function StatCard({
  emoji,
  label,
  value,
  sub,
  highlight,
}: {
  emoji: string;
  label: string;
  value: number | string;
  sub: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-4 ring-1 ${
        highlight ? "bg-purple-50 ring-purple-200" : "bg-white ring-gray-200"
      }`}
    >
      <p className="text-xl mb-1"><Glyph e={emoji} /></p>
      <p className={`text-3xl font-black tabular-nums ${highlight ? "text-purple-700" : "text-gray-800"}`}>
        {typeof value === "number" ? value.toLocaleString("el-GR") : value}
      </p>
      <p className="text-xs font-black text-gray-600 mt-0.5">{label}</p>
      <p className="text-xs text-gray-400 font-semibold">{sub}</p>
    </div>
  );
}

function FunnelRow({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
}) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between mb-1.5">
        <span className="text-xs font-bold text-gray-600">{label}</span>
        <span className="text-xs font-black text-gray-800 tabular-nums">
          {value}{" "}
          <span className="text-gray-400 font-semibold">({pct}%)</span>
        </span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${color} transition-all duration-700`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
