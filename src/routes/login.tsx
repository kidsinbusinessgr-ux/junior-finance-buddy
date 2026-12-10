import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { claimPendingInvite } from "@/hooks/useJFB";
import { studentEmail } from "@/lib/classes.functions";
import logo from "@/assets/logo-kidsinbusiness_1.png";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Σύνδεση – Kids in Business" },
      { name: "description", content: "Συνδέσου στον λογαριασμό σου στο Kids in Business." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    // Students of a class sign in with their username (no email).
    const id = email.trim();
    const loginEmail = id.includes("@") ? id : studentEmail(id);
    const { error: authError } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
    if (authError) {
      setError("Λάθος email, όνομα χρήστη ή κωδικός πρόσβασης. Δοκίμασε ξανά.");
      setLoading(false);
      return;
    }

    // Check which profile type this user has
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    // A child who signed up with an invite code gets linked on first login.
    await claimPendingInvite();

    const { data: child } = await supabase
      .from("jfb_children")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (child) {
      navigate({ to: "/child-dashboard" });
      return;
    }

    const { data: parent } = await supabase
      .from("jfb_parents")
      .select("id, role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (parent) {
      navigate({ to: parent.role === "teacher" ? "/teacher" : "/parent-dashboard" });
      return;
    }

    // No profile yet → onboarding
    navigate({ to: "/onboarding" });
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-5"
      style={{ background: "oklch(0.98 0.01 292)" }}
    >
      <div className="w-full max-w-sm">
        {/* Back to home */}
        <div className="mb-4">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-400 hover:text-gray-700 transition-colors">
            <ArrowLeft size={15} /> Αρχική
          </Link>
        </div>

        {/* Logo */}
        <div className="text-center mb-8">
          <img
            src={logo}
            alt="Kids in Business"
            className="mx-auto mb-3 h-16 w-auto"
          />
          <h1 className="text-2xl font-black text-gray-800">Kids in Business</h1>
          <p className="text-gray-400 text-sm font-semibold">Χρηματοοικονομική παιδεία για νέους 12–17</p>
        </div>

        {/* Form */}
        <div className="bg-white rounded-3xl p-6 ring-1 ring-border shadow-sm">
          <h2 className="font-black text-gray-800 text-xl mb-5">Σύνδεση</h2>

          {error && (
            <div className="bg-red-50 text-red-600 text-sm font-semibold rounded-xl px-4 py-3 mb-4">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-sm font-bold text-gray-600 block mb-1">Email ή όνομα χρήστη</label>
              <input
                type="text"
                inputMode="email"
                autoCapitalize="none"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com ή maria.k"
                required
                className="w-full rounded-xl px-4 py-3 border border-gray-200 font-semibold text-gray-800 focus:outline-none focus:ring-2"
              />
            </div>
            <div>
              <label className="text-sm font-bold text-gray-600 block mb-1">Κωδικός πρόσβασης</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full rounded-xl px-4 py-3 border border-gray-200 font-semibold text-gray-800 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl font-black text-white disabled:opacity-60 transition-all hover:-translate-y-0.5 active:scale-95 mt-2"
              style={{ background: "oklch(0.57 0.23 292)" }}
            >
              {loading ? "Σύνδεση…" : "Σύνδεση →"}
            </button>
          </form>

          <p className="text-center text-sm mt-4">
            <Link to="/forgot-password" className="text-gray-400 font-semibold hover:underline">
              Ξέχασες τον κωδικό;
            </Link>
          </p>

          <p className="text-center text-sm text-gray-400 font-semibold mt-3">
            Δεν έχεις λογαριασμό;{" "}
            <Link to="/signup" className="font-black" style={{ color: "oklch(0.57 0.23 292)" }}>
              Εγγραφή
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

