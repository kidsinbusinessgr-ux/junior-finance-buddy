import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isFoundingMember, PRICES } from "@/lib/plans-2027";
import { freeLaunchActive } from "@/lib/launch";

// Parent dashboard: free until 30/6/2027, then the 2027–28 prices. Parents
// whose account was made by 30/6/2027 are founding members; the card invites
// them to pre-register (no card) and says when they already have.
export function FoundingMemberCard({ createdAt, userId }: { createdAt: string | null; userId: string }) {
  const [preregistered, setPreregistered] = useState<boolean | null>(null);

  useEffect(() => {
    supabase
      .from("jfb_preregistrations" as never)
      .select("id")
      .eq("user_id" as never, userId as never)
      .eq("kind" as never, "family" as never)
      .limit(1)
      .then(({ data, error }) => setPreregistered(error ? false : (data ?? []).length > 0));
  }, [userId]);

  if (!freeLaunchActive()) return null;
  const founding = isFoundingMember(createdAt);

  return (
    <section className="mb-6 rounded-2xl bg-white p-5 shadow-sm ring-2 ring-[oklch(0.85_0.1_292)]">
      <p className="text-xs font-black uppercase tracking-widest text-[oklch(0.57_0.23_292)]">Σχολική χρονιά 2027–28</p>
      <h2 className="mt-1 text-lg font-bold text-[oklch(0.3_0.08_250)]">
        {founding ? "🏅 Είσαι ιδρυτικό μέλος" : "Τιμές 2027–28"}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[oklch(0.45_0.04_250)]">
        Η εφαρμογή είναι δωρεάν μέχρι 30 Ιουνίου 2027. Από την 1η Ιουλίου 2027 ανοίγουν οι εγγραφές για τη νέα χρονιά.
        {founding && (
          <>
            {" "}Ως ιδρυτικό μέλος έχεις <b>{PRICES.one.foundingYear} € τον χρόνο</b> αντί {PRICES.one.year} € για ένα παιδί,
            ή <b>{PRICES.family.foundingYear} €</b> αντί {PRICES.family.year} € για οικογένεια, με κλειδωμένη τιμή για 2 χρόνια.
          </>
        )}
      </p>
      {preregistered ? (
        <p className="mt-3 rounded-xl bg-[oklch(0.95_0.06_150)] px-4 py-2.5 text-sm font-bold text-[oklch(0.35_0.1_150)]">
          ✅ Έχεις κάνει προεγγραφή. Τον Ιούλιο θα σου στείλουμε email με τον σύνδεσμο πληρωμής.
        </p>
      ) : preregistered === false ? (
        <Link to="/preregister" className="mt-3 inline-block rounded-xl bg-[oklch(0.57_0.23_292)] px-4 py-2.5 text-sm font-bold text-white">
          Κράτησε την τιμή με προεγγραφή, χωρίς κάρτα →
        </Link>
      ) : null}
    </section>
  );
}
