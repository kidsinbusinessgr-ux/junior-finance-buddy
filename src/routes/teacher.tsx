import { Glyph } from "@/components/glyph";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, KeyRound, Plus, Trash2, Users } from "lucide-react";
import { BrightlyNav } from "@/components/brightly-nav";
import { Button } from "@/components/ui/button";
import { BusinessGuide } from "@/components/business-guide";
import { supabase } from "@/integrations/supabase/client";
import { PASSWORD_HINT, passwordProblem } from "@/lib/password-rules";
import { deleteClassStudent, resetStudentPassword } from "@/lib/classes.functions";
import { resendConsent } from "@/lib/consent.functions";
import { readPlan } from "@/lib/startup-plan";
import { CreateStudents } from "@/components/teacher-create-students";
import { POST_TEST_AFTER_LESSONS, QUESTIONS_PER_AXIS, TEST_AXES, TEST_TOTAL, TEST_VERSION, scoreAxes } from "@/lib/knowledge-test";
import { TOTAL_LESSONS } from "@/lib/lessons";
import { freeLaunchActive } from "@/lib/launch";
import { FOUNDING_SCHOOL_SPOTS, PRICES } from "@/lib/plans-2027";

// The teacher's dashboard: their classes with the code for students, and how
// each student is doing (XP, lessons, startup business plan, goals).

export const Route = createFileRoute("/teacher")({
  head: () => ({ meta: [{ title: "Οι τάξεις μου – Kids in Business" }] }),
  component: TeacherPage,
});


type Teacher = { id: string; name: string; role: string; school: string | null };
type Klass = { id: string; name: string; code: string; created_at: string; stage: string; post_test_open: boolean };
type TestScores = { pre?: number; post?: number };
// Right answers in each axis of the test, in the order of TEST_AXES.
type AxisScores = { pre?: number[]; post?: number[] };
type Student = {
  id: string;
  name: string;
  avatar: string | null;
  xp: number;
  level: number;
  class_id: string | null;
  username: string | null;
  parent_consent: string;
};
type StartupRow = { id: string; name: string; emoji: string; child_id: string | null; image_url: string | null; plan: unknown };

function PlanChips({ s }: { s: StartupRow }) {
  const p = readPlan(s.plan);
  const steps: [string, boolean, string][] = [
    ["🎨", Boolean(s.image_url), "Σχέδιο"],
    ["🧮", Boolean(p.costing), "Κοστολόγηση"],
    ["📣", Boolean(p.ad), "Διαφήμιση"],
    ["🗓️", Boolean(p.action?.days.some((d) => d.text.trim())), "Σχέδιο δράσης"],
  ];
  return (
    <span className="ml-1 inline-flex gap-0.5">
      {steps.map(([e, ok, label]) => (
        <span key={label} title={`${label}: ${ok ? "έτοιμο" : "όχι ακόμη"}`} className={ok ? "" : "opacity-25 grayscale"}>
          {e}
        </span>
      ))}
    </span>
  );
}

function ResetPassword({ student, onDone }: { student: Student; onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const problem = passwordProblem(pw);
    if (problem) return setMsg({ ok: false, text: problem });
    setBusy(true);
    try {
      const res = await resetStudentPassword({ data: { childId: student.id, password: pw } });
      setMsg(res.ok ? { ok: true, text: `Έτοιμο. Δώσε στον μαθητή τον νέο κωδικό.` } : { ok: false, text: res.detail ?? "Δεν άλλαξε ο κωδικός. Δοκίμασε ξανά." });
      if (res.ok) setPw("");
    } catch {
      setMsg({ ok: false, text: "Δεν άλλαξε ο κωδικός. Δοκίμασε ξανά." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-2 rounded-xl bg-muted/50 p-3 text-sm">
      <p className="font-bold">Νέος κωδικός για {student.name} (@{student.username})</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="Νέος κωδικός"
          className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2"
        />
        <Button size="sm" className="rounded-full" disabled={busy || !pw} onClick={save}>
          Αποθήκευση
        </Button>
        <Button size="sm" variant="ghost" className="rounded-full" onClick={onDone}>
          Κλείσιμο
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{PASSWORD_HINT}</p>
      {msg && <p className={`mt-2 font-bold ${msg.ok ? "text-[#0F8A7E]" : "text-destructive"}`}>{msg.text}</p>}
    </div>
  );
}

// A student waits until their parent agrees by email (src/lib/consent.functions.ts).
// The teacher can send the email again, also to a corrected address.
const RESEND_ERRORS: Record<string, string> = {
  not_configured: "Η αποστολή email δεν έχει ρυθμιστεί ακόμη. Ενημέρωσε την ομάδα του Kids in Business.",
  too_many: "Στάλθηκαν ήδη 5 email. Γράψε μας στο info@kidsinbusiness.gr.",
  too_soon: "Μόλις στάλθηκε. Δοκίμασε ξανά σε 2 λεπτά.",
};

// Deleting a student for good, after the teacher confirms with the name.
function DeleteStudent({ student, onDone, onDeleted }: { student: Student; onDone: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function remove() {
    setBusy(true);
    setError("");
    try {
      const res = await deleteClassStudent({ data: { childId: student.id } });
      if (res.ok) {
        onDeleted();
        return;
      }
      setError(res.reason === "login" ? "Συνδέσου ξανά και δοκίμασε πάλι." : "Δεν έγινε η διαγραφή. Δοκίμασε ξανά.");
    } catch {
      setError("Δεν έγινε η διαγραφή. Δοκίμασε ξανά.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-3 rounded-2xl border-2 border-red-200 bg-red-50 p-4 text-sm">
      <p className="font-black text-red-700">Να διαγραφεί οριστικά ο λογαριασμός του μαθητή «{student.name}»;</p>
      <p className="mt-1 text-red-700">
        Θα σβηστούν ο λογαριασμός, η πρόοδος στα μαθήματα, τα KidsCoins και οι startups του. Η διαγραφή δεν αναιρείται. Χρησιμοποίησέ τη, για
        παράδειγμα, όταν ένας γονιός ανακαλέσει τη συναίνεσή του.
      </p>
      {error && <p className="mt-2 font-bold text-red-700">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={remove} className="rounded-full bg-red-600 font-bold text-white hover:bg-red-700">
          <Trash2 size={14} /> {busy ? "Διαγραφή…" : "Ναι, διάγραψέ τον"}
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={onDone} className="rounded-full">
          Ακύρωση
        </Button>
      </div>
    </div>
  );
}

function ResendConsent({ student, onDone }: { student: Student; onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const e = email.trim().toLowerCase();
    if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return setMsg({ ok: false, text: "Το email δε φαίνεται σωστό." });
    setBusy(true);
    try {
      const res = await resendConsent({ data: { childId: student.id, parentEmail: e || undefined } });
      setMsg(res.ok ? { ok: true, text: "Το email στάλθηκε ξανά στον γονιό." } : { ok: false, text: RESEND_ERRORS[res.reason] ?? "Δε στάλθηκε. Δοκίμασε ξανά." });
      if (res.ok) setEmail("");
    } catch {
      setMsg({ ok: false, text: "Δε στάλθηκε. Δοκίμασε ξανά." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-2 rounded-xl bg-[#FFF8EC] p-3 text-sm">
      <p className="font-bold">Ο γονιός του μαθητή {student.name} δεν έχει συμφωνήσει ακόμη</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Στείλε ξανά το email. Αν ο μαθητής έγραψε λάθος διεύθυνση, γράψε τη σωστή. Αλλιώς άφησέ το κενό. Χωρίς απάντηση, ο λογαριασμός
        σβήνεται μετά από 14 ημέρες.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Νέο email γονιού (προαιρετικό)"
          className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2"
        />
        <Button size="sm" className="rounded-full" disabled={busy} onClick={send}>
          Στείλε ξανά
        </Button>
        <Button size="sm" variant="ghost" className="rounded-full" onClick={onDone}>
          Κλείσιμο
        </Button>
      </div>
      {msg && <p className={`mt-2 font-bold ${msg.ok ? "text-[#0F8A7E]" : "text-destructive"}`}>{msg.text}</p>}
    </div>
  );
}

function TeacherPage() {
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [notTeacher, setNotTeacher] = useState(false);
  const [classes, setClasses] = useState<Klass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [lessons, setLessons] = useState<Record<string, number>>({});
  const [startups, setStartups] = useState<Record<string, StartupRow>>({});
  const [goals, setGoals] = useState<Record<string, { active: number; done: number }>>({});
  const [tests, setTests] = useState<Record<string, TestScores>>({});
  const [testAxes, setTestAxes] = useState<Record<string, AxisScores>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [newClass, setNewClass] = useState("");
  const [adding, setAdding] = useState(false);
  const [copied, setCopied] = useState(false);
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [consentFor, setConsentFor] = useState<string | null>(null);
  const [deleteFor, setDeleteFor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data: t } = await supabase.from("jfb_parents").select("id, name, role, school").eq("user_id", user.id).maybeSingle();
    if (!t || t.role !== "teacher") {
      setNotTeacher(true);
      setLoading(false);
      return;
    }
    setTeacher(t);
    const [{ data: cls }, { data: kids }] = await Promise.all([
      supabase.from("jfb_classes").select("id, name, code, created_at, stage, post_test_open" as never).eq("teacher_id", t.id).order("created_at"),
      supabase.from("jfb_children").select("id, name, avatar, xp, level, class_id, username, parent_consent" as never).eq("parent_id", t.id).order("name"),
    ]);
    const classList = (cls ?? []) as unknown as Klass[];
    setClasses(classList);
    setSelected((s) => s ?? classList[0]?.id ?? null);
    const list = (kids ?? []) as unknown as Student[];
    setStudents(list);
    const ids = list.map((k) => k.id);
    if (ids.length) {
      const [{ data: lp }, { data: st }, { data: gl }, { data: kt }] = await Promise.all([
        supabase.from("jfb_lesson_progress").select("child_id, lesson_id").in("child_id", ids),
        supabase.from("startups").select("id, name, emoji, child_id, image_url, plan").in("child_id" as never, ids as never),
        supabase.from("jfb_savings_goals").select("child_id, completed").in("child_id", ids),
        supabase.from("jfb_knowledge_tests" as never).select("child_id, kind, answers, score")
          .eq("version" as never, TEST_VERSION as never)
          .in("child_id" as never, ids as never),
      ]);
      const ts: Record<string, TestScores> = {};
      const ax: Record<string, AxisScores> = {};
      for (const r of (kt ?? []) as unknown as { child_id: string; kind: "pre" | "post"; answers: number[]; score: number }[]) {
        (ts[r.child_id] ??= {})[r.kind] = r.score;
        (ax[r.child_id] ??= {})[r.kind] = scoreAxes(r.answers);
      }
      setTests(ts);
      setTestAxes(ax);
      const lessonCount: Record<string, Set<string>> = {};
      for (const r of (lp ?? []) as { child_id: string; lesson_id: string }[]) (lessonCount[r.child_id] ??= new Set()).add(r.lesson_id);
      setLessons(Object.fromEntries(Object.entries(lessonCount).map(([k, v]) => [k, v.size])));
      const byChild: Record<string, StartupRow> = {};
      for (const s of (st ?? []) as StartupRow[]) if (s.child_id && !byChild[s.child_id]) byChild[s.child_id] = s;
      setStartups(byChild);
      const g: Record<string, { active: number; done: number }> = {};
      for (const r of (gl ?? []) as { child_id: string; completed: boolean | null }[]) {
        g[r.child_id] ??= { active: 0, done: 0 };
        if (r.completed) g[r.child_id].done++;
        else g[r.child_id].active++;
      }
      setGoals(g);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const klass = classes.find((c) => c.id === selected) ?? null;
  const inClass = useMemo(() => students.filter((s) => s.class_id === selected), [students, selected]);
  const stats = useMemo(() => {
    const n = inClass.length;
    const lessonsDone = inClass.reduce((s, k) => s + (lessons[k.id] ?? 0), 0);
    return {
      n,
      avgXp: n ? Math.round(inClass.reduce((s, k) => s + k.xp, 0) / n) : 0,
      lessonsPct: n ? Math.round((lessonsDone / (n * TOTAL_LESSONS)) * 100) : 0,
      startups: inClass.filter((k) => startups[k.id]).length,
      costed: inClass.filter((k) => startups[k.id] && readPlan(startups[k.id].plan).costing).length,
    };
  }, [inClass, lessons, startups]);

  // Before and after the lessons: averages only over students with both tests.
  const testStats = useMemo(() => {
    const pre = inClass.filter((k) => tests[k.id]?.pre != null).length;
    const pairs = inClass.map((k) => tests[k.id]).filter((t): t is Required<TestScores> => t?.pre != null && t?.post != null);
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    return {
      pre,
      post: pairs.length,
      avgPre: Math.round((avg(pairs.map((t) => t.pre)) / TEST_TOTAL) * 100),
      avgPost: Math.round((avg(pairs.map((t) => t.post)) / TEST_TOTAL) * 100),
      improved: pairs.filter((t) => t.post > t.pre).length,
      axes: TEST_AXES.map((a, i) => {
        const both = inClass.map((k) => testAxes[k.id]).filter((t): t is Required<AxisScores> => t?.pre != null && t?.post != null);
        const pct = (kind: "pre" | "post") => Math.round((avg(both.map((t) => t[kind][i]!)) / QUESTIONS_PER_AXIS) * 100);
        return { id: a.id, label: a.label, pre: pct("pre"), post: pct("post") };
      }),
    };
  }, [inClass, tests, testAxes]);

  const [testBusy, setTestBusy] = useState(false);
  const togglePostTest = async () => {
    if (!klass || testBusy) return;
    setTestBusy(true);
    const open = !klass.post_test_open;
    const { error } = await supabase.from("jfb_classes").update({ post_test_open: open } as never).eq("id", klass.id);
    setTestBusy(false);
    if (!error) setClasses((cs) => cs.map((c) => (c.id === klass.id ? { ...c, post_test_open: open } : c)));
  };

  const addClass = async () => {
    if (!teacher || !newClass.trim()) return;
    setAdding(true);
    const { data } = await supabase.from("jfb_classes").insert({ teacher_id: teacher.id, name: newClass.trim() }).select("id, name, code, created_at, stage, post_test_open" as never).single();
    setAdding(false);
    if (data) {
      const created = data as unknown as Klass;
      setClasses((c) => [...c, created]);
      setSelected(created.id);
      setNewClass("");
    }
  };

  const [stageBusy, setStageBusy] = useState(false);
  const setClassStage = async (stage: "junior" | "teen") => {
    if (!klass || klass.stage === stage || stageBusy) return;
    setStageBusy(true);
    const { error } = await supabase.rpc("jfb_set_class_stage" as never, { p_class_id: klass.id, p_stage: stage } as never);
    setStageBusy(false);
    if (!error) setClasses((cs) => cs.map((c) => (c.id === klass.id ? { ...c, stage } : c)));
  };

  const copyCode = async () => {
    if (!klass) return;
    try {
      await navigator.clipboard.writeText(klass.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* the code is on screen anyway */
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <section className="bg-[#160B2E] px-6 pb-14 pt-5 text-primary-foreground lg:px-16">
        <div className="mx-auto max-w-[1440px]">
          <BrightlyNav />
          <div className="mx-auto max-w-5xl pt-12">
            <p className="text-sm font-black uppercase tracking-widest text-[#B79BFF]">Πίνακας εκπαιδευτικού</p>
            <h1 className="mt-2 text-4xl font-black sm:text-5xl">Οι τάξεις μου</h1>
            {teacher && (
              <p className="mt-2 text-lg text-[#D9CCFF]">
                {teacher.name}
                {teacher.school ? ` · ${teacher.school}` : ""}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {loading && <p className="py-16 text-center text-muted-foreground">Φορτώνει…</p>}

        {notTeacher && (
          <div className="py-16 text-center">
            <p className="text-xl font-black">Αυτή η σελίδα είναι για εκπαιδευτικούς.</p>
            <Link to="/parent-dashboard">
              <Button className="mt-6 rounded-full">Πίνακας γονιού →</Button>
            </Link>
          </div>
        )}

        {teacher && !loading && (
          <>
            {/* Class tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {classes.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setSelected(c.id);
                    setResetFor(null);
                  }}
                  className={`rounded-full border-2 px-4 py-2 text-sm font-black ${selected === c.id ? "border-[#0F8A7E] bg-[#E3F7F4]" : "border-border"}`}
                >
                  {c.name}
                </button>
              ))}
              <div className="flex items-center gap-2">
                <input
                  value={newClass}
                  onChange={(e) => setNewClass(e.target.value)}
                  maxLength={60}
                  placeholder="Νέα τάξη…"
                  className="w-40 rounded-full border bg-background px-4 py-2 text-sm"
                  onKeyDown={(e) => e.key === "Enter" && addClass()}
                />
                <Button size="sm" variant="outline" className="rounded-full" disabled={adding || !newClass.trim()} onClick={addClass}>
                  <Plus size={16} /> Προσθήκη
                </Button>
              </div>
            </div>

            {!klass && <p className="mt-10 text-center text-muted-foreground">Φτιάξε την πρώτη σου τάξη για να πάρεις κωδικό για τους μαθητές.</p>}

            {klass && (
              <>
                {/* Code for students */}
                <div className="mt-6 grid gap-4 rounded-3xl border bg-card p-6 sm:grid-cols-[auto_1fr] sm:items-center">
                  <div className="text-center">
                    <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Κωδικός τάξης</p>
                    <p className="mt-1 font-mono text-4xl font-black tracking-[0.25em] text-[#7B3FF2]">{klass.code}</p>
                    <Button size="sm" variant="ghost" className="mt-1 rounded-full" onClick={copyCode}>
                      <Copy size={14} /> {copied ? "Αντιγράφηκε!" : "Αντιγραφή"}
                    </Button>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <p className="font-black text-foreground">Τι είναι ο κωδικός τάξης;</p>
                    <p className="mt-0.5">
                      Το «κλειδί» της τάξης σου. Όποιος μαθητής τον γράψει στην εγγραφή μπαίνει σε αυτή την τάξη και τον βλέπεις εδώ, στη λίστα. Να τον
                      δίνεις μόνο στους μαθητές σου και να μην τον δημοσιεύεις.
                    </p>
                    <p className="mt-3 font-black text-foreground">Πώς μπαίνουν οι μαθητές</p>
                    <ol className="mt-1 list-decimal space-y-0.5 pl-5">
                      <li>buddy.kidsinbusiness.gr → Εγγραφή → Σχολείο → «Είμαι μαθητής».</li>
                      <li>Γράφουν τον κωδικό τάξης {klass.code}.</li>
                      <li>Διαλέγουν όνομα, όνομα χρήστη και κωδικό. Δε χρειάζονται email.</li>
                      <li>Την επόμενη φορά συνδέονται με το όνομα χρήστη τους.</li>
                    </ol>
                    <p className="mt-2">Ή φτιάξε εσύ τους λογαριασμούς, πιο κάτω, χωρίς email γονιού.</p>
                  </div>
                </div>

                {/* Junior or Teen */}
                <div className="mt-6 rounded-3xl border bg-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-black">Επίπεδο τάξης</p>
                      <p className="text-sm text-muted-foreground">
                        {klass.stage === "teen"
                          ? "Teen: μαθήματα και επιλογές για εφήβους."
                          : "Junior: μαθήματα και επιλογές για μικρότερα παιδιά."}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
                      {(
                        [
                          ["junior", "Junior"],
                          ["teen", "Teen"],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          disabled={stageBusy}
                          onClick={() => setClassStage(id)}
                          className={`rounded-full px-4 py-1.5 text-sm font-black disabled:opacity-60 ${klass.stage === id ? "bg-card shadow-sm" : "text-muted-foreground"}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">Ισχύει για όλους τους μαθητές της τάξης, και για όσους μπουν αργότερα.</p>
                </div>

                <CreateStudents klass={klass} school={teacher.school} onCreated={load} />

                {/* Stats */}
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ["Μαθητές", String(stats.n)],
                    ["Μέσο XP", String(stats.avgXp)],
                    ["Μαθήματα", `${stats.lessonsPct}%`],
                    ["Startups", `${stats.startups} · ${stats.costed} με κοστολόγηση`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-2xl bg-muted/50 p-4 text-center">
                      <p className="text-xs font-bold text-muted-foreground">{k}</p>
                      <p className="mt-1 text-xl font-black">{v}</p>
                    </div>
                  ))}
                </div>

                {/* Knowledge test before and after */}
                <div className="mt-6 rounded-3xl border bg-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-[220px] flex-1">
                      <p className="font-black">Τεστ γνώσεων πριν και μετά</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Οι μαθητές κάνουν ένα τεστ {TEST_TOTAL} ερωτήσεων πριν από τα μαθήματα, από τη σελίδα «Μαθήματα». Το ίδιο τεστ ανοίγει στο τέλος,
                        όταν το ανοίξεις εσύ ή όταν ένας μαθητής ολοκληρώσει και τα {POST_TEST_AFTER_LESSONS} μαθήματα.
                      </p>
                    </div>
                    <Button size="sm" variant={klass.post_test_open ? "outline" : "default"} className="rounded-full" disabled={testBusy} onClick={togglePostTest}>
                      {klass.post_test_open ? "Κλείσε το τελικό τεστ" : "Άνοιξε το τελικό τεστ"}
                    </Button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      ["Πρώτο τεστ", `${testStats.pre}/${stats.n}`],
                      ["Τελικό τεστ", `${testStats.post}/${stats.n}`],
                      ["Μέσος όρος", testStats.post ? `${testStats.avgPre}% → ${testStats.avgPost}%` : "—"],
                      ["Βελτιώθηκαν", testStats.post ? `${testStats.improved} από ${testStats.post}` : "—"],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-2xl bg-muted/50 p-3 text-center">
                        <p className="text-xs font-bold text-muted-foreground">{k}</p>
                        <p className="mt-1 text-lg font-black">{v}</p>
                      </div>
                    ))}
                  </div>
                  {testStats.post > 0 && (
                    <ul className="mt-4 grid gap-x-6 sm:grid-cols-2">
                      {testStats.axes.map((a) => (
                        <li key={a.id} className="flex items-center justify-between gap-3 border-b py-2 text-sm">
                          <span className="font-bold">{a.label}</span>
                          <span className="shrink-0 text-muted-foreground">
                            {a.pre}% → <b className="text-foreground">{a.post}%</b>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {testStats.post > 0 && (
                    <p className="mt-2 text-xs text-muted-foreground">Ο μέσος όρος μετρά μόνο τους μαθητές που έκαναν και τα δύο τεστ.</p>
                  )}
                  {freeLaunchActive() && !klass.post_test_open && (
                    <p className="mt-3 rounded-2xl bg-[#FFF8EC] p-3 text-sm">
                      Η δοκιμαστική περίοδος τελειώνει στις 30 Ιουνίου 2027. Άνοιξε το τελικό τεστ πριν από τότε, για να δεις τι έμαθαν οι μαθητές σου.
                    </p>
                  )}
                </div>

                <ClassLicenceNote classId={klass.id} />

                {freeLaunchActive() && (
                  <div className="mt-6 rounded-3xl border bg-card p-5">
                    <p className="font-black">Κλείσε θέση για το 2027–28</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Από την 1η Ιουλίου 2027 η εφαρμογή για γυμνάσια και λύκεια κοστίζει {PRICES.school.secondary} € ανά μαθητή τον χρόνο.
                      Τα πρώτα {FOUNDING_SCHOOL_SPOTS} σχολεία που θα υπογράψουν μέχρι 30 Ιουνίου 2027 έχουν έκπτωση {PRICES.school.foundingDiscount}% και κλειδωμένη τιμή για 2 χρόνια.
                    </p>
                    <a href="/preregister?type=school" className="mt-3 inline-block rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">
                      Προεγγραφή σχολείου, χωρίς δέσμευση →
                    </a>
                  </div>
                )}

                {/* Students */}
                <div className="mt-6 rounded-3xl border bg-card p-4 sm:p-6">
                  <h2 className="flex items-center gap-2 text-lg font-black">
                    <Users size={18} /> Μαθητές
                  </h2>
                  {inClass.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      Δεν έχει μπει ακόμη κανείς. Δώσε στους μαθητές τον κωδικό {klass.code}.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y">
                      {inClass.map((k) => {
                        const st = startups[k.id];
                        const g = goals[k.id];
                        return (
                          <li key={k.id} className="py-3">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                              <span className="flex min-w-[180px] flex-1 items-center gap-2">
                                <span className="text-2xl">{k.avatar ?? <Glyph e="🧒" />}</span>
                                <span>
                                  <span className="block font-black">{k.name}</span>
                                  {k.username && <span className="block text-xs text-muted-foreground">@{k.username}</span>}
                                </span>
                              </span>
                              {k.parent_consent === "pending" && (
                                <button
                                  onClick={() => setConsentFor(consentFor === k.id ? null : k.id)}
                                  className="rounded-full bg-[#FFF4D6] px-3 py-1 text-xs font-bold text-[#4A3388]"
                                >
                                  <Glyph e="⏳" /> Περιμένει γονιό
                                </button>
                              )}
                              {k.parent_consent === "school" && (
                                <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold text-muted-foreground" title="Συναίνεση γονέα που φυλάσσει το σχολείο">
                                  Συναίνεση σχολείου
                                </span>
                              )}
                              <span className="text-sm">
                                <b>{k.xp}</b> XP · επίπεδο {k.level}
                              </span>
                              <span className="text-sm">
                                <Glyph e="📚" /> {lessons[k.id] ?? 0}/{TOTAL_LESSONS}
                              </span>
                              <span className="text-sm" title="Τεστ γνώσεων: πριν → μετά">
                                <Glyph e="🧪" /> {tests[k.id]?.pre != null ? `${tests[k.id]!.pre} → ${tests[k.id]?.post ?? "…"}` : "—"}
                              </span>
                              <span className="text-sm"><Glyph e="🎯" /> {g ? `${g.done} ✓ · ${g.active} ενεργοί` : "—"}</span>
                              <span className="min-w-[160px] text-sm">
                                {st ? (
                                  <Link to="/startups/$id" params={{ id: st.id }} className="font-bold underline">
                                    {st.emoji} {st.name}
                                  </Link>
                                ) : (
                                  <span className="text-muted-foreground">Χωρίς startup</span>
                                )}
                                {st && <PlanChips s={st} />}
                              </span>
                              {k.username && (
                                <Button size="sm" variant="ghost" className="rounded-full" onClick={() => setResetFor(resetFor === k.id ? null : k.id)}>
                                  <KeyRound size={14} /> Κωδικός
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                className="rounded-full text-red-600 hover:text-red-700"
                                aria-label={`Διαγραφή του μαθητή ${k.name}`}
                                onClick={() => setDeleteFor(deleteFor === k.id ? null : k.id)}
                              >
                                <Trash2 size={14} />
                              </Button>
                            </div>
                            {resetFor === k.id && <ResetPassword student={k} onDone={() => setResetFor(null)} />}
                            {consentFor === k.id && <ResendConsent student={k} onDone={() => setConsentFor(null)} />}
                            {deleteFor === k.id && (
                              <DeleteStudent
                                student={k}
                                onDone={() => setDeleteFor(null)}
                                onDeleted={() => {
                                  setDeleteFor(null);
                                  setStudents((list) => list.filter((s) => s.id !== k.id));
                                }}
                              />
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </>
            )}

            <BusinessGuide />
          </>
        )}
      </section>
    </main>
  );
}

// The class's school licence (set by Kids in Business on /admin): while valid,
// every student of the class has every lesson open, at school and at home.
function ClassLicenceNote({ classId }: { classId: string }) {
  const [until, setUntil] = useState<string | null>(null);
  useEffect(() => {
    setUntil(null);
    supabase
      .from("jfb_class_licences" as never)
      .select("valid_until")
      .eq("class_id" as never, classId as never)
      .maybeSingle()
      .then(({ data }) => setUntil((data as { valid_until: string } | null)?.valid_until ?? null));
  }, [classId]);
  if (!until || until < new Date().toISOString().slice(0, 10)) return null;
  const date = new Date(`${until}T12:00:00`).toLocaleDateString("el-GR", { day: "numeric", month: "long", year: "numeric" });
  return (
    <p className="mt-6 rounded-3xl bg-[#E3F7F4] p-4 text-sm font-bold text-[#0F6E64]">
      Η τάξη έχει άδεια σχολείου μέχρι {date}. Οι μαθητές της βλέπουν όλα τα μαθήματα, και στο σπίτι.
    </p>
  );
}
