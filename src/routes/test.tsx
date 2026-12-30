import { Glyph } from "@/components/glyph";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BrightlyNav } from "@/components/brightly-nav";
import { Button } from "@/components/ui/button";
import {
  CONFIDENCE_LABELS,
  CONFIDENCE_QUESTION,
  DONT_KNOW,
  QUESTIONS_PER_AXIS,
  TEST_AXES,
  TEST_MINUTES,
  TEST_QUESTIONS,
  TEST_TOTAL,
} from "@/lib/knowledge-test";
import { getTestStatus, submitTest, type SubmitTestResult, type TestStatus } from "@/lib/knowledge-test.functions";

// The knowledge test before and after the lessons (src/lib/knowledge-test.ts).

export const Route = createFileRoute("/test")({
  head: () => ({ meta: [{ title: "Τεστ γνώσεων – Kids in Business" }] }),
  component: TestPage,
});

type Kind = "pre" | "post";

function TestPage() {
  const [status, setStatus] = useState<TestStatus | null>(null);
  const [error, setError] = useState(false);

  const load = () =>
    getTestStatus()
      .then(setStatus)
      .catch(() => setError(true));
  useEffect(() => {
    load();
  }, []);

  return (
    <main className="min-h-screen bg-background">
      <section className="bg-[#160B2E] px-6 pb-14 pt-5 text-primary-foreground lg:px-16">
        <div className="mx-auto max-w-[1440px]">
          <BrightlyNav active="learn" />
          <div className="mx-auto max-w-3xl pt-12 text-center">
            <p className="text-sm font-black uppercase tracking-[0.17em] text-[#B79BFF]"><Glyph e="🧪" /> {TEST_TOTAL} ερωτήσεις · περίπου {TEST_MINUTES} λεπτά</p>
            <h1 className="mt-3 text-4xl font-black sm:text-5xl">Τεστ γνώσεων</h1>
            <p className="mt-3 text-lg text-[#D9CCFF]">Ένα τεστ πριν από τα μαθήματα και το ίδιο τεστ μετά. Έτσι βλέπεις πόσα έμαθες.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        {error && <p className="text-center text-destructive">Παρουσιάστηκε πρόβλημα. Ανανέωσε τη σελίδα.</p>}
        {!status && !error && <p className="py-16 text-center text-muted-foreground">Φορτώνει…</p>}
        {status && !status.ok && <NotChild reason={status.reason} />}
        {status?.ok && <TestFlow status={status} onDone={load} />}
      </section>
    </main>
  );
}

function NotChild({ reason }: { reason: "login" | "not_child" | "waiting_consent" }) {
  const text =
    reason === "waiting_consent"
      ? "Το τεστ ανοίγει μόλις συμφωνήσει ο γονιός σου."
      : reason === "login"
        ? "Συνδέσου για να κάνεις το τεστ."
        : "Το τεστ είναι για τα παιδιά. Τα αποτελέσματα των μαθητών τα βλέπεις στον πίνακα εκπαιδευτικού.";
  return (
    <div className="rounded-3xl border bg-card p-8 text-center">
      <p className="text-lg font-black">{text}</p>
      <Link to="/learn">
        <Button className="mt-6 rounded-full">Στα μαθήματα →</Button>
      </Link>
    </div>
  );
}

function TestFlow({ status, onDone }: { status: Extract<TestStatus, { ok: true }>; onDone: () => void }) {
  const [started, setStarted] = useState(false);
  const [result, setResult] = useState<Extract<SubmitTestResult, { ok: true }> | null>(null);
  const kind: Kind | null = !status.pre ? "pre" : !status.post && status.postOpen ? "post" : null;

  if (result) return <ResultView result={result} />;

  if (status.pre && status.post) {
    return (
      <div className="rounded-3xl border bg-card p-8 text-center">
        <p className="text-5xl"><Glyph e="🏆" /></p>
        <p className="mt-3 text-xl font-black">Έκανες και τα δύο τεστ!</p>
        <Scores pre={status.pre.score} post={status.post.score} />
        <AxisScores pre={status.pre.axes} post={status.post.axes} />
        <Link to="/learn">
          <Button className="mt-6 rounded-full">Στα μαθήματα →</Button>
        </Link>
      </div>
    );
  }

  if (!kind) {
    const left = Math.max(0, status.postAfterLessons - status.lessonsDone);
    return (
      <div className="rounded-3xl border bg-card p-8 text-center">
        <p className="text-5xl"><Glyph e="✅" /></p>
        <p className="mt-3 text-xl font-black">
          Το πρώτο τεστ έγινε: {status.pre!.score} από {TEST_TOTAL}.
        </p>
        <p className="mt-2 text-muted-foreground">
          Το τελικό τεστ ανοίγει μετά και τα {status.postAfterLessons} μαθήματα ή όταν το ανοίξει ο εκπαιδευτικός σου. Σου{" "}
          {left === 1 ? "μένει 1 μάθημα" : `μένουν ${left} μαθήματα`}.
        </p>
        <Link to="/learn">
          <Button className="mt-6 rounded-full">Συνέχισε τα μαθήματα →</Button>
        </Link>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="rounded-3xl border bg-card p-8 text-center">
        <p className="text-5xl">{kind === "pre" ? <Glyph e="🚀" /> : <Glyph e="🎓" />}</p>
        <p className="mt-3 text-2xl font-black">{kind === "pre" ? "Πριν ξεκινήσεις τα μαθήματα" : "Το τελικό τεστ"}</p>
        <p className="mt-3 text-muted-foreground">
          {kind === "pre"
            ? "Δεν είναι διαγώνισμα και δεν παίρνεις βαθμό. Απάντησε ό,τι ξέρεις. Αν δεν ξέρεις κάτι, διάλεξε «Δεν ξέρω ακόμη». Μετά τα μαθήματα θα κάνεις το ίδιο τεστ, για να δεις πόσα έμαθες."
            : `Οι ίδιες ${TEST_TOTAL} ερωτήσεις με την πρώτη φορά. Στο τέλος θα δεις πόσα έμαθες και ποιες είναι οι σωστές απαντήσεις.`}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">Μπορείς να το κάνεις μόνο μία φορά.</p>
        <Button className="mt-6 rounded-full px-8" onClick={() => setStarted(true)}>
          Ξεκίνα →
        </Button>
      </div>
    );
  }

  return (
    <Questions
      kind={kind}
      onSubmitted={(r) => {
        setResult(r);
        onDone();
      }}
    />
  );
}

function Questions({ kind, onSubmitted }: { kind: Kind; onSubmitted: (r: Extract<SubmitTestResult, { ok: true }>) => void }) {
  // Step 0 is the self-rating, then one step per question.
  const [step, setStep] = useState(0);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>(() => TEST_QUESTIONS.map(() => null));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const last = step === TEST_TOTAL;

  const send = async () => {
    if (confidence == null || answers.some((a) => a == null)) return;
    setBusy(true);
    setError("");
    try {
      const res = await submitTest({ data: { kind, answers: answers as number[], confidence } });
      if (res.ok) onSubmitted(res);
      else setError(res.reason === "done" ? "Το τεστ έχει ήδη γίνει." : "Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
    } catch {
      setError("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
    } finally {
      setBusy(false);
    }
  };

  const q = step > 0 ? TEST_QUESTIONS[step - 1]! : null;
  const chosen = q ? answers[step - 1] : confidence;

  return (
    <div className="rounded-3xl border bg-card p-6 sm:p-8">
      <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
        <span>{step === 0 ? "Πριν από τις ερωτήσεις" : `Ερώτηση ${step} από ${TEST_TOTAL}`}</span>
        <span>{kind === "pre" ? "Πρώτο τεστ" : "Τελικό τεστ"}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-[#7B3FF2] transition-all" style={{ width: `${(step / TEST_TOTAL) * 100}%` }} />
      </div>

      <p className="mt-6 text-xl font-black leading-snug">{q ? q.text : CONFIDENCE_QUESTION}</p>

      <div className="mt-5 grid gap-2">
        {q
          ? [...q.options, DONT_KNOW].map((opt, i) => (
              <button
                key={opt}
                onClick={() => setAnswers((a) => a.map((v, j) => (j === step - 1 ? i : v)))}
                className={`rounded-2xl border-2 px-4 py-3 text-left font-bold transition-colors ${
                  chosen === i ? "border-[#7B3FF2] bg-[#EFE7FF]" : "border-border hover:bg-muted/50"
                } ${i === q.options.length ? "text-muted-foreground" : ""}`}
              >
                {opt}
              </button>
            ))
          : CONFIDENCE_LABELS.map((label, i) => (
              <button
                key={label}
                onClick={() => setConfidence(i + 1)}
                className={`rounded-2xl border-2 px-4 py-3 text-left font-bold transition-colors ${
                  chosen === i + 1 ? "border-[#7B3FF2] bg-[#EFE7FF]" : "border-border hover:bg-muted/50"
                }`}
              >
                {label}
              </button>
            ))}
      </div>

      {error && <p className="mt-4 font-bold text-destructive">{error}</p>}

      <div className="mt-6 flex items-center justify-between gap-3">
        <Button variant="ghost" className="rounded-full" disabled={step === 0 || busy} onClick={() => setStep((s) => s - 1)}>
          ← Πίσω
        </Button>
        {last ? (
          <Button className="rounded-full px-8" disabled={chosen == null || busy} onClick={send}>
            {busy ? "Αποθήκευση…" : "Τέλος ✓"}
          </Button>
        ) : (
          <Button className="rounded-full px-8" disabled={chosen == null} onClick={() => setStep((s) => s + 1)}>
            Επόμενη →
          </Button>
        )}
      </div>
    </div>
  );
}

function Scores({ pre, post }: { pre: number; post: number }) {
  const diff = post - pre;
  return (
    <div className="mt-5 grid grid-cols-2 gap-3">
      <div className="rounded-2xl bg-muted/50 p-4">
        <p className="text-xs font-bold text-muted-foreground">Πριν</p>
        <p className="mt-1 text-3xl font-black">
          {pre}/{TEST_TOTAL}
        </p>
      </div>
      <div className="rounded-2xl bg-[#E3F7F4] p-4">
        <p className="text-xs font-bold text-muted-foreground">Μετά</p>
        <p className="mt-1 text-3xl font-black">
          {post}/{TEST_TOTAL}
        </p>
      </div>
      <p className="col-span-2 font-bold">
        {diff > 0 ? `${diff === 1 ? "1 σωστή απάντηση" : `${diff} σωστές απαντήσεις`} περισσότερες από την πρώτη φορά!` : "Μπράβο που έκανες και τα δύο τεστ!"}
      </p>
    </div>
  );
}

// Right answers in each axis, before and after.
function AxisScores({ pre, post }: { pre: number[]; post: number[] }) {
  return (
    <div className="mt-5 text-left">
      <p className="font-black">Τα θέματα του τεστ</p>
      <ul className="mt-2 divide-y">
        {TEST_AXES.map((a, i) => (
          <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="font-bold">{a.label}</span>
            <span className="shrink-0 text-muted-foreground">
              {pre[i]}/{QUESTIONS_PER_AXIS} → <b className="text-foreground">{post[i]}/{QUESTIONS_PER_AXIS}</b>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ResultView({ result }: { result: Extract<SubmitTestResult, { ok: true }> }) {
  if (!result.review) {
    return (
      <div className="rounded-3xl border bg-card p-8 text-center">
        <p className="text-5xl"><Glyph e="🌟" /></p>
        <p className="mt-3 text-2xl font-black">
          Μπράβο! Βρήκες {result.score} από {result.total}.
        </p>
        <p className="mt-3 text-muted-foreground">
          Τις σωστές απαντήσεις θα τις μάθεις στα μαθήματα. Στο τέλος θα κάνεις το ίδιο τεστ και θα δεις πόσα έμαθες.
        </p>
        <Link to="/learn">
          <Button className="mt-6 rounded-full">Πάμε στο πρώτο μάθημα →</Button>
        </Link>
      </div>
    );
  }
  return (
    <div className="rounded-3xl border bg-card p-6 sm:p-8">
      <div className="text-center">
        <p className="text-5xl"><Glyph e="🎓" /></p>
        <p className="mt-3 text-2xl font-black">Το τελικό τεστ έγινε!</p>
        {result.pre && <Scores pre={result.pre.score} post={result.score} />}
        {result.pre && <AxisScores pre={result.pre.axes} post={result.axes} />}
      </div>
      <h2 className="mt-8 text-lg font-black">Οι σωστές απαντήσεις</h2>
      <ol className="mt-3 space-y-3">
        {TEST_QUESTIONS.map((q, i) => {
          const r = result.review![i]!;
          const ok = r.chosen === r.correct;
          return (
            <li key={q.id} className={`rounded-2xl border p-4 ${ok ? "border-[#2DD4BF] bg-[#EFE7FF]" : "bg-muted/40"}`}>
              <p className="font-bold">
                {ok ? <Glyph e="✅" /> : <Glyph e="💡" />} {q.text}
              </p>
              <p className="mt-1 text-sm">
                Σωστή απάντηση: <b>{q.options[r.correct]}</b>
              </p>
              {!ok && (
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Εσύ διάλεξες: {r.chosen === q.options.length ? DONT_KNOW : q.options[r.chosen]}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
