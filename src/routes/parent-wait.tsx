import { Glyph } from "@/components/glyph";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

// A school student whose parent has not agreed yet (parent_consent =
// 'pending') sees only this page. useChild sends them here.
export const Route = createFileRoute("/parent-wait")({
  head: () => ({ meta: [{ title: "Περιμένουμε τον γονιό σου – Kids in Business" }] }),
  validateSearch: (s: Record<string, unknown>) => ({ sent: s["sent"] === "0" ? "0" : "1" }),
  component: ParentWaitPage,
});

function ParentWaitPage() {
  const navigate = useNavigate();
  const { sent } = Route.useSearch();
  const [checking, setChecking] = useState(false);
  const [still, setStill] = useState(false);

  const check = async () => {
    setChecking(true);
    setStill(false);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return navigate({ to: "/login" });
    const { data } = await supabase.from("jfb_children").select("parent_consent" as never).eq("user_id", auth.user.id).maybeSingle();
    setChecking(false);
    const status = (data as { parent_consent: string } | null)?.parent_consent;
    if (status && status !== "pending") return navigate({ to: "/child-dashboard" });
    setStill(true);
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <p className="text-6xl"><Glyph e="👋" /></p>
      <h1 className="text-3xl font-black sm:text-4xl">Περιμένουμε τον γονιό σου</h1>
      <div className="max-w-md space-y-3 text-muted-foreground">
        {sent === "1" ? (
          <p>Στείλαμε email στον γονιό σου. Μόλις πατήσει «Συμφωνώ», μπορείς να ξεκινήσεις!</p>
        ) : (
          <p>Το email στον γονιό σου δεν έφυγε ακόμη. Ζήτα από τον εκπαιδευτικό σου να το ξαναστείλει από τον πίνακά του.</p>
        )}
        <p className="text-sm">
          Πες στον γονιό σου να κοιτάξει τα εισερχόμενα email, ακόμη και τα «Ανεπιθύμητα». Αν δεν απαντήσει μέσα σε 14 ημέρες, ο λογαριασμός σβήνεται και
          μπορείς να ξαναμπείς με τον κωδικό τάξης.
        </p>
      </div>
      {still && <p className="text-sm font-bold text-[#4A3388]">Ακόμη περιμένουμε. Δοκίμασε ξανά λίγο αργότερα.</p>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button onClick={check} disabled={checking} className="h-12 rounded-full px-8 font-black" style={{ background: "#7B3FF2" }}>
          {checking ? "Έλεγχος…" : "Συμφώνησε; Έλεγξε ξανά"}
        </Button>
        <Button
          variant="outline"
          className="h-12 rounded-full px-8 font-black"
          onClick={async () => {
            await supabase.auth.signOut();
            navigate({ to: "/login" });
          }}
        >
          Αποσύνδεση
        </Button>
      </div>
    </main>
  );
}
