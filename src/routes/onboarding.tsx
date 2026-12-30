import { Coin, Glyph } from "@/components/glyph";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { createParentProfile, addFirstChild } from "@/hooks/useJFB";
import { TeacherOnboarding } from "@/components/teacher-onboarding";

export const Route = createFileRoute("/onboarding")({
  component: Onboarding,
});

const AVATARS = [
  "🦁","🐯","🐻","🐼","🦊","🐶","🐱","🐸",
  "🐙","🦋","🌸","🌺","🌻","🍀","🎯","⚡",
  "🌈","🦄","🐬","🦅","🐲","🌙","⭐","🎨",
];

function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [parentName, setParentName] = useState("");
  const [parentId, setParentId] = useState<string | null>(null);

  const [childName, setChildName] = useState("");
  const [childAvatar, setChildAvatar] = useState("🦁");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // Teachers (signed up from the «Σχολείο» tab) make a class instead of adding a child.
  const [isTeacher, setIsTeacher] = useState(false);
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setIsTeacher(user?.user_metadata?.role === "teacher"));
  }, []);

  async function handleStep1() {
    if (!parentName.trim()) return;
    setLoading(true);
    setError("");
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Δε βρέθηκε χρήστης");
      const profile = await createParentProfile(user.id, parentName.trim());
      setParentId(profile.id);
      setStep(2);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Σφάλμα");
    } finally {
      setLoading(false);
    }
  }

  async function handleStep2() {
    if (!childName.trim() || !parentId) return;
    setLoading(true);
    setError("");
    try {
      await addFirstChild(parentId, childName.trim(), childAvatar);
      setStep(3);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Σφάλμα");
    } finally {
      setLoading(false);
    }
  }

  if (isTeacher) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#EFE7FF] px-6">
        <TeacherOnboarding />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#EFE7FF] px-6">
      <div className="mb-8 flex gap-3">
        {[1, 2, 3].map((s) => (
          <div
            key={s}
            className={`h-2.5 w-2.5 rounded-full transition-all ${
              step >= s
                ? "bg-[#7B3FF2] scale-125"
                : "bg-[#D9CCFF]"
            }`}
          />
        ))}
      </div>

      {step === 1 && (
        <div className="w-full max-w-sm">
          <h1 className="mb-2 text-center text-3xl font-bold text-[#1F1240]">
            Καλώς ήρθες! 
          </h1>
          <p className="mb-8 text-center text-[#7B3FF2]">
            Ας φτιάξουμε τον λογαριασμό σου.
          </p>
          <label className="mb-1 block text-sm font-medium text-[#5B21D6]">
            Το όνομά σου (γονιός)
          </label>
          <input
            type="text"
            value={parentName}
            onChange={(e) => setParentName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleStep1()}
            placeholder="π.χ. Μαρία"
            className="mb-4 w-full rounded-2xl border border-[#D9CCFF] p-4 text-lg text-[#1F1240] outline-none focus:border-[#7B3FF2]"
          />
          {error && <p className="mb-3 text-sm text-red-500">{error}</p>}
          <button
            disabled={!parentName.trim() || loading}
            onClick={handleStep1}
            className="w-full rounded-2xl bg-[#7B3FF2] py-4 text-lg font-bold text-white disabled:opacity-50"
          >
            {loading ? "…" : "Συνέχεια →"}
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="w-full max-w-sm">
          <h1 className="mb-2 text-center text-3xl font-bold text-[#1F1240]">
            Πρόσθεσε παιδί 
          </h1>
          <p className="mb-6 text-center text-[#7B3FF2]">
            Μπορείς να προσθέσεις και άλλα αργότερα.
          </p>
          <label className="mb-1 block text-sm font-medium text-[#5B21D6]">
            Όνομα παιδιού
          </label>
          <input
            type="text"
            value={childName}
            onChange={(e) => setChildName(e.target.value)}
            placeholder="π.χ. Νίκος"
            className="mb-5 w-full rounded-2xl border border-[#D9CCFF] p-4 text-lg text-[#1F1240] outline-none focus:border-[#7B3FF2]"
          />
          <label className="mb-2 block text-sm font-medium text-[#5B21D6]">
            Διάλεξε εικονίδιο
          </label>
          <div className="mb-6 grid grid-cols-8 gap-2">
            {AVATARS.map((a) => (
              <button
                key={a}
                onClick={() => setChildAvatar(a)}
                className={`rounded-xl p-1.5 text-2xl transition ${
                  childAvatar === a
                    ? "bg-[#7B3FF2] ring-2 ring-[#5B21D6]"
                    : "bg-[#EFE7FF] hover:bg-[#D9CCFF]"
                }`}
              >
                {a}
              </button>
            ))}
          </div>
          <div className="mb-4 flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <span className="text-4xl">{childAvatar}</span>
            <div>
              <p className="font-semibold text-[#1F1240]">
                {childName || "…"}
              </p>
              <p className="text-sm text-[#7B3FF2]">
                <Coin /> 0 · Level 1
              </p>
            </div>
          </div>
          {error && <p className="mb-3 text-sm text-red-500">{error}</p>}
          <button
            disabled={!childName.trim() || loading}
            onClick={handleStep2}
            className="w-full rounded-2xl bg-[#7B3FF2] py-4 text-lg font-bold text-white disabled:opacity-50"
          >
            {loading ? "…" : "Δημιουργία →"}
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="w-full max-w-sm text-center">
          <div className="mb-6 text-7xl"><Glyph e="🎉" /></div>
          <h1 className="mb-3 text-3xl font-bold text-[#1F1240]">
            Όλα έτοιμα!
          </h1>
          <p className="mb-8 text-[#7B3FF2]">
            Ο λογαριασμός σου και το παιδί σου δημιουργήθηκαν επιτυχώς.
          </p>
          <button
            onClick={() => navigate({ to: "/parent-dashboard" })}
            className="w-full rounded-2xl bg-[#7B3FF2] py-4 text-lg font-bold text-white"
          >
            Πάμε στον πίνακα →
          </button>
        </div>
      )}
    </div>
  );
}
