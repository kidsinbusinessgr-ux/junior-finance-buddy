import { Glyph } from "@/components/glyph";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PASSWORD_HINT, authErrorMessage, passwordProblem } from "@/lib/password-rules";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Supabase fires an AUTH_CHANGE event with type PASSWORD_RECOVERY
    // when the user arrives via the reset link. We wait for it.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setReady(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const problem = passwordProblem(password);
    if (problem) {
      setError(problem);
      return;
    }
    if (password !== confirm) {
      setError("Οι κωδικοί δεν ταιριάζουν.");
      return;
    }

    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (updateError) {
      setError(authErrorMessage(updateError));
      return;
    }

    // Sign out and send to login
    await supabase.auth.signOut();
    navigate({ to: "/login" });
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-5"
      style={{ background: "#EFE7FF" }}
    >
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3 shadow-lg"
            style={{ background: "#7B3FF2" }}
          >
            <Glyph e="🏦" />
          </div>
          <h1 className="text-2xl font-black text-gray-800">Kids in Business</h1>
          <p className="text-gray-400 text-sm font-semibold">Χρηματοοικονομική παιδεία για νέους 12–17</p>
        </div>

        <div className="bg-white rounded-3xl p-6 ring-1 ring-border shadow-sm">
          <h2 className="font-black text-gray-800 text-xl mb-2">Νέος κωδικός</h2>

          {!ready ? (
            <p className="text-gray-400 text-sm font-semibold py-4 text-center">
              Επαλήθευση συνδέσμου…
            </p>
          ) : (
            <>
              <p className="text-gray-400 text-sm font-semibold mb-5">
                Διάλεξε έναν νέο κωδικό για τον λογαριασμό σου.
              </p>

              {error && (
                <div className="bg-red-50 text-red-600 text-sm font-semibold rounded-xl px-4 py-3 mb-4">
                  {error}
                </div>
              )}

              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="text-sm font-bold text-gray-600 block mb-1">Νέος κωδικός</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={8}
                    className="w-full rounded-xl px-4 py-3 border border-gray-200 font-semibold text-gray-800 focus:outline-none"
                  />
                  <p className="mt-1.5 text-xs font-semibold text-gray-400">{PASSWORD_HINT}</p>
                </div>
                <div>
                  <label className="text-sm font-bold text-gray-600 block mb-1">Επανάληψη κωδικού</label>
                  <input
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full rounded-xl px-4 py-3 border border-gray-200 font-semibold text-gray-800 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl font-black text-white disabled:opacity-60 transition-all hover:-translate-y-0.5 active:scale-95"
                  style={{ background: "#7B3FF2" }}
                >
                  {loading ? "Αποθήκευση…" : "Αποθήκευση νέου κωδικού →"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
