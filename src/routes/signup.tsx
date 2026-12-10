import { PRIVACY_VERSION } from "@/routes/privacy";
import { getSignupSource } from "@/lib/signup-source";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PASSWORD_HINT, authErrorMessage, passwordProblem } from "@/lib/password-rules";
import { Button } from "@/components/ui/button";
import { checkInviteCode, claimInviteCode } from "@/hooks/useJFB";
import logo from "@/assets/logo-kidsinbusiness_1.png";
import { StudentJoin, TeacherSignup } from "@/components/school-signup";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Εγγραφή – Kids in Business" },
      { name: "description", content: "Δημιούργησε λογαριασμό στο Kids in Business και ξεκίνα να χτίζεις οικονομικές δεξιότητες με το παιδί σου." },
      { property: "og:title", content: "Εγγραφή – Kids in Business" },
      { property: "og:description", content: "Δημιούργησε λογαριασμό στο Kids in Business και ξεκίνα να χτίζεις οικονομικές δεξιότητες με το παιδί σου." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SignupPage,
});

function SignupPage() {
  const [tab, setTab] = useState<"parent" | "child" | "school">("parent");
  const [schoolRole, setSchoolRole] = useState<"student" | "teacher">("student");
  const [classCode, setClassCode] = useState("");
  const goToSchool = (code = "") => {
    setClassCode(code);
    setSchoolRole("student");
    setTab("school");
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-5"
      style={{ background: "oklch(0.98 0.01 292)" }}
    >
      <div className="w-full max-w-sm">
        {/* Back */}
        <div className="mb-4">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-400 hover:text-gray-700 transition-colors">
            <ArrowLeft size={15} /> Αρχική
          </Link>
        </div>

        {/* Logo */}
        <div className="text-center mb-6">
          <img src={logo} alt="Kids in Business" className="mx-auto mb-3 h-16 w-auto" />
          <h1 className="text-2xl font-black text-gray-800">Kids in Business</h1>
        </div>

        {/* Tabs */}
        <div className="flex rounded-2xl bg-gray-100 p-1 mb-5">
          <button
            onClick={() => setTab("parent")}
            className={`flex-1 py-2 rounded-xl text-sm font-black transition-all ${
              tab === "parent"
                ? "bg-white shadow text-gray-800"
                : "text-gray-400"
            }`}
          >
            👨‍👩‍👧 Γονιός
          </button>
          <button
            onClick={() => setTab("child")}
            className={`flex-1 py-2 rounded-xl text-sm font-black transition-all ${
              tab === "child"
                ? "bg-white shadow text-gray-800"
                : "text-gray-400"
            }`}
          >
            🎒 Παιδί
          </button>
          <button
            onClick={() => setTab("school")}
            className={`flex-1 py-2 rounded-xl text-sm font-black transition-all ${
              tab === "school"
                ? "bg-white shadow text-gray-800"
                : "text-gray-400"
            }`}
          >
            🏫 Σχολείο
          </button>
        </div>

        {tab === "school" && (
          <div className="mb-4 grid grid-cols-2 gap-2 text-sm font-bold">
            {([["student", "🎒 Είμαι μαθητής"], ["teacher", "👩‍🏫 Είμαι εκπαιδευτικός"]] as const).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setSchoolRole(k)}
                className={`rounded-xl border-2 py-2 ${schoolRole === k ? "border-purple-400 bg-white text-gray-800" : "border-transparent text-gray-400"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {tab === "school" && classCode && schoolRole === "student" && (
          <div className="mb-4 rounded-xl bg-purple-50 px-4 py-3 text-sm font-semibold text-purple-700">
            Ο κωδικός {classCode} είναι κωδικός τάξης, γι' αυτό σε φέραμε στην εγγραφή μαθητή.
          </div>
        )}
        {tab === "parent" ? (
          <ParentSignup />
        ) : tab === "child" ? (
          <ChildSignup onClassCode={goToSchool} />
        ) : schoolRole === "teacher" ? (
          <TeacherSignup />
        ) : (
          <StudentJoin key={classCode} initialCode={classCode} />
        )}

        <p className="text-center text-sm text-gray-400 font-semibold mt-4">
          Έχεις ήδη λογαριασμό;{" "}
          <Link to="/login" className="font-black" style={{ color: "oklch(0.57 0.23 292)" }}>
            Σύνδεση
          </Link>
        </p>
      </div>
    </div>
  );
}

/* ─── Parent signup ─── */
function ParentSignup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState("");
  // Parent/guardian consent (GDPR, children under 15). Saved with the account.
  const [consent, setConsent] = useState(false);

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!consent) { setError("Για να συνεχίσεις, επιβεβαίωσε ότι είσαι γονιός ή κηδεμόνας και ότι συμφωνείς με την Πολιτική Απορρήτου."); return; }
    { const problem = passwordProblem(password); if (problem) { setError(problem); return; } }
    if (password !== confirm) { setError("Οι κωδικοί δεν ταιριάζουν."); return; }
    setLoading(true);
    const { error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/onboarding`,
        data: {
          role: "parent",
          privacy_consent_at: new Date().toISOString(),
          privacy_version: PRIVACY_VERSION,
          // e.g. "book" when the parent arrived from app.kidsinbusiness.gr
          signup_source: getSignupSource() ?? "direct",
        },
      },
    });
    if (authError) { setError(authErrorMessage(authError)); setLoading(false); return; }
    setConfirmationEmail(email);
    setLoading(false);
  }

  if (confirmationEmail) {
    return (
      <section className="w-full rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-border">
        <CheckCircle2 className="mx-auto h-16 w-16 text-accent" />
        <h1 className="mt-6 text-2xl font-black">Έλεγξε το email σου!</h1>
        <p className="mt-4 leading-relaxed text-muted-foreground text-sm">
          Στείλαμε email επιβεβαίωσης στο{" "}
          <span className="font-bold text-foreground">{confirmationEmail}</span>.
        </p>
        <Button asChild className="mt-7 w-full"><Link to="/">Αρχική</Link></Button>
      </section>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-6 ring-1 ring-border shadow-sm">
      <div className="grid grid-cols-3 gap-2 mb-5">
        {[{ icon: "📚", label: "12 μαθήματα" }, { icon: "🪙", label: "Εικονικό πορτοφόλι" }, { icon: "📈", label: "Επενδύσεις" }].map((b) => (
          <div key={b.label} className="bg-gray-50 rounded-2xl p-3 text-center">
            <p className="text-xl">{b.icon}</p>
            <p className="text-xs font-black text-gray-600 mt-1">{b.label}</p>
          </div>
        ))}
      </div>
      <h2 className="font-black text-gray-800 text-xl mb-5">Λογαριασμός γονιού</h2>
      {error && <div className="bg-red-50 text-red-600 text-sm font-semibold rounded-xl px-4 py-3 mb-4">{error}</div>}
      <form onSubmit={handleSignup} className="space-y-4">
        <div>
          <label className="text-sm font-bold text-gray-600 block mb-1">Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required className="w-full rounded-xl px-4 py-3 border border-gray-200 font-semibold text-gray-800 focus:outline-none" />
        </div>
        <div>
          <label className="text-sm font-bold text-gray-600 block mb-1">Κωδικός πρόσβασης</label>
          <div className="relative">
            <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Τουλάχιστον 8 χαρακτήρες" title={PASSWORD_HINT} required className="w-full rounded-xl px-4 py-3 pr-12 border border-gray-200 font-semibold text-gray-800 focus:outline-none" />
            <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <p className="mt-1.5 text-xs font-semibold text-gray-400">{PASSWORD_HINT}</p>
        </div>
        <div>
          <label className="text-sm font-bold text-gray-600 block mb-1">Επιβεβαίωση κωδικού</label>
          <div className="relative">
            <input type={showConfirm ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" required className="w-full rounded-xl px-4 py-3 pr-12 border border-gray-200 font-semibold text-gray-800 focus:outline-none" />
            <button type="button" onClick={() => setShowConfirm((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
              {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        <label htmlFor="parent-consent" className="flex items-start gap-3 rounded-xl bg-gray-50 p-3 text-sm text-gray-700">
          <input
            id="parent-consent"
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[oklch(0.57_0.23_292)]"
          />
          <span>
            Είμαι γονιός ή κηδεμόνας και συμφωνώ με τους{" "}
            <Link to="/terms" target="_blank" className="font-bold underline">Όρους Χρήσης</Link> και την{" "}
            <Link to="/privacy" target="_blank" className="font-bold underline">Πολιτική Απορρήτου</Link>{" "}
            για τη χρήση της εφαρμογής από το παιδί μου.
          </span>
        </label>
        <button type="submit" disabled={loading || !consent} className="w-full py-3 rounded-xl font-black text-white disabled:opacity-60 transition-all hover:-translate-y-0.5 active:scale-95" style={{ background: "oklch(0.57 0.23 292)" }}>
          {loading ? "Δημιουργία…" : "Ξεκίνα δωρεάν →"}
        </button>
      </form>
    </div>
  );
}

/* ─── Child signup via invite code ─── */
function ChildSignup({ onClassCode }: { onClassCode: (code: string) => void }) {
  const navigate = useNavigate();
  const [step, setStep] = useState<"code" | "password" | "done">("code");
  const [inviteCode, setInviteCode] = useState("");
  const [childName, setChildName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleCodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    // Checked by a database function, since a logged-out child can't read the table.
    const typed = inviteCode.trim().toUpperCase();
    const name = await checkInviteCode(typed);
    if (!name) {
      // A school class code typed here by mistake: take the student to the class signup.
      const { data: cls } = await supabase.rpc("jfb_check_class_code" as never, { p_code: typed } as never);
      if (((cls ?? []) as unknown[]).length > 0) {
        setLoading(false);
        onClassCode(typed);
        return;
      }
      setError("Ο κωδικός δε βρέθηκε ή έχει ήδη χρησιμοποιηθεί. Ρώτα τον γονιό σου.");
      setLoading(false);
      return;
    }
    setChildName(name);
    setStep("password");
    setLoading(false);
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    { const problem = passwordProblem(password); if (problem) { setError(problem); return; } }
    if (password !== confirm) { setError("Οι κωδικοί δεν ταιριάζουν."); return; }
    if (!email.includes("@")) { setError("Γράψε ένα σωστό email."); return; }
    setLoading(true);

    const code = inviteCode.trim().toUpperCase();
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/child-dashboard`,
        // Kept so the account can be linked after email confirmation (claimPendingInvite).
        data: { invite_code: code, privacy_version: PRIVACY_VERSION },
      },
    });

    if (authError || !authData.user) {
      setError(authError ? authErrorMessage(authError) : "Ο λογαριασμός δε δημιουργήθηκε. Δοκίμασε ξανά.");
      setLoading(false);
      return;
    }

    // If email confirmation is off we're already signed in: link right away.
    if (authData.session) {
      try {
        await claimInviteCode(code);
        navigate({ to: "/child-dashboard" });
        return;
      } catch (err) {
        setError("Σφάλμα σύνδεσης λογαριασμού: " + (err as Error).message);
        setLoading(false);
        return;
      }
    }

    // Otherwise it's linked on the first login after confirming the email.
    setStep("done");
    setLoading(false);
  }

  if (step === "done") {
    return (
      <div className="bg-white rounded-3xl p-8 text-center ring-1 ring-border shadow-sm">
        <p className="text-5xl mb-4">🎉</p>
        <h2 className="text-2xl font-black text-gray-800">Καλώς ήρθες, {childName}!</h2>
        <p className="text-sm text-gray-500 mt-3 mb-6">
          Επιβεβαίωσε το email σου και μετά συνδέσου.
        </p>
        <Button className="w-full" onClick={() => navigate({ to: "/login" })}>
          Σύνδεση →
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-6 ring-1 ring-border shadow-sm">
      {step === "code" ? (
        <>
          <h2 className="font-black text-gray-800 text-xl mb-2">Μπαίνεις με κωδικό από τον γονιό σου;</h2>
          <p className="text-sm text-gray-400 mb-2">
            Ζήτα από τον γονιό σου τον <span className="font-bold text-purple-600">κωδικό πρόσκλησης</span> (6 γράμματα) που βλέπει στον πίνακά του.
          </p>
          <p className="text-sm text-gray-400 mb-5">
            Έχεις κωδικό τάξης από το σχολείο;{" "}
            <button type="button" onClick={() => onClassCode("")} className="font-bold text-purple-600 underline">
              Πήγαινε στο Σχολείο
            </button>
            .
          </p>
          {error && <div className="bg-red-50 text-red-600 text-sm font-semibold rounded-xl px-4 py-3 mb-4">{error}</div>}
          <form onSubmit={handleCodeSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-bold text-gray-600 block mb-1">Κωδικός πρόσκλησης</label>
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="π.χ. KIB7X3"
                maxLength={6}
                required
                className="w-full rounded-xl px-4 py-3 border border-gray-200 font-mono font-black text-xl text-center tracking-widest text-purple-700 uppercase focus:outline-none focus:ring-2 focus:ring-purple-300"
              />
            </div>
            <button type="submit" disabled={loading || inviteCode.length < 6} className="w-full py-3 rounded-xl font-black text-white disabled:opacity-60 transition-all hover:-translate-y-0.5 active:scale-95" style={{ background: "oklch(0.57 0.23 292)" }}>
              {loading ? "Αναζήτηση…" : "Συνέχεια →"}
            </button>
          </form>
        </>
      ) : (
        <>
          <h2 className="font-black text-gray-800 text-xl mb-1">Γεια σου, {childName}! 👋</h2>
          <p className="text-sm text-gray-400 mb-5">Διάλεξε email και κωδικό πρόσβασης για να συνδέεσαι με τον δικό σου λογαριασμό.</p>
          {error && <div className="bg-red-50 text-red-600 text-sm font-semibold rounded-xl px-4 py-3 mb-4">{error}</div>}
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-bold text-gray-600 block mb-1">Το email σου</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required className="w-full rounded-xl px-4 py-3 border border-gray-200 font-semibold text-gray-800 focus:outline-none" />
            </div>
            <div>
              <label className="text-sm font-bold text-gray-600 block mb-1">Κωδικός πρόσβασης</label>
              <div className="relative">
                <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Τουλάχιστον 8 χαρακτήρες" title={PASSWORD_HINT} required className="w-full rounded-xl px-4 py-3 pr-12 border border-gray-200 font-semibold text-gray-800 focus:outline-none" />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <p className="mt-1.5 text-xs font-semibold text-gray-400">{PASSWORD_HINT}</p>
            </div>
            <div>
              <label className="text-sm font-bold text-gray-600 block mb-1">Επιβεβαίωση</label>
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" required className="w-full rounded-xl px-4 py-3 border border-gray-200 font-semibold text-gray-800 focus:outline-none" />
            </div>
            <button type="submit" disabled={loading} className="w-full py-3 rounded-xl font-black text-white disabled:opacity-60 transition-all hover:-translate-y-0.5 active:scale-95" style={{ background: "oklch(0.57 0.23 292)" }}>
              {loading ? "Δημιουργία…" : "Δημιούργησε λογαριασμό 🚀"}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
