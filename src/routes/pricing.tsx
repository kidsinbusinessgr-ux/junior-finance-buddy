import { freeLaunchActive, freeLaunchUntil } from "@/lib/launch";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { BrightlyNav } from "@/components/brightly-nav";
import { supabase } from "@/integrations/supabase/client";
import { PRICES } from "@/lib/plans-2027";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Τι περιλαμβάνει – Kids in Business" },
      { name: "description", content: "Τι περιλαμβάνει η εφαρμογή Kids in Business Finance Buddy. Δωρεάν στη δοκιμαστική περίοδο." },
      { property: "og:title", content: "Τι περιλαμβάνει – Kids in Business" },
      { property: "og:description", content: "Τι περιλαμβάνει η εφαρμογή Kids in Business Finance Buddy. Δωρεάν στη δοκιμαστική περίοδο." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PricingPage,
});

// Prices for 2027–28 (src/lib/plans-2027.ts). `href` is the Stripe payment
// link; it stays null until the company's own Stripe account exists, and the
// button leads to the pre-registration instead. Never put the old personal
// links back: nothing is charged before the company exists.
const PLANS: {
  key: "one" | "family";
  badge: string | null;
  name: string;
  description: string;
  features: string[];
  href: string | null;
  highlight: boolean;
}[] = [
  {
    key: "one",
    badge: "Το πιο συμφέρον: ετήσιο",
    name: "Ένα παιδί",
    description: "Για έναν μαθητή γυμνασίου ή λυκείου που θέλει να μάθει να διαχειρίζεται χρήματα και να σκέφτεται σαν επιχειρηματίας.",
    features: [
      "1 παιδί",
      "Όλα τα μαθήματα (12)",
      "Εικονικό πορτοφόλι KidsCoins και βιβλίο εσόδων και εξόδων",
      "Αποταμιευτικοί στόχοι",
      "Investment simulation",
      "Εποπτεία και πίνακας γονιού",
      "Πιστοποιητικό ολοκλήρωσης",
    ],
    href: null,
    highlight: true,
  },
  {
    key: "family",
    badge: null,
    name: "Οικογένεια",
    description: "Για οικογένειες με αδέρφια: ένα πακέτο για όλους.",
    features: [
      "Μέχρι 4 παιδιά",
      "Όλα όσα έχει το πακέτο για ένα παιδί",
      "Αναφορές προόδου ανά παιδί",
      "Σύγκριση επιδόσεων μεταξύ παιδιών",
      "Προτεραιότητα στην υποστήριξη",
    ],
    href: null,
    highlight: false,
  },
];

function PricingPage() {
  // Tag the Stripe payment with the user's id so payment-success can verify it belongs to them.
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);
  const free = freeLaunchActive();
  const checkoutHref = (href: string) =>
    userId ? `${href}?client_reference_id=${encodeURIComponent(userId)}` : href;

  return (
    <main className="min-h-screen overflow-hidden bg-background">
      {/* Hero */}
      <section className="bg-[oklch(0.57_0.23_292)] px-6 pb-24 pt-5 text-primary-foreground lg:px-16">
        <div className="mx-auto max-w-[1440px]">
          <BrightlyNav active="pricing" />
          <div className="mx-auto max-w-2xl pb-3 pt-20 text-center">
            <p className="text-sm font-black uppercase tracking-[0.17em] text-[oklch(0.86_0.1_292)]">{free ? "Δοκιμαστική περίοδος" : "Πακέτα & τιμές"}</p>
            <h1 className="mt-5 text-5xl font-black leading-tight sm:text-6xl">Μια πιο έξυπνη αρχή.</h1>
            <p className="mt-6 text-xl leading-relaxed text-[oklch(0.96_0.02_292)]">
              {free
                ? `🎉 Τώρα όλα είναι δωρεάν ${freeLaunchUntil()}. Δε χρειάζεται κάρτα ούτε συνδρομή.`
                : "14 μέρες δωρεάν δοκιμή, χωρίς κάρτα. Ακύρωση οποιαδήποτε στιγμή."}
            </p>
          </div>
        </div>
      </section>

      {/* Pricing cards */}
      <section className="px-6 py-20 lg:px-16">
        <div className="mx-auto max-w-4xl">
          {/* Prices for 2027–28. During the free period they are announced, and the button leads to the pre-registration. */}
          <p className="mb-6 text-center text-sm font-black uppercase tracking-widest text-muted-foreground">
            {free ? "Από 1 Ιουλίου 2027 · Σχολική χρονιά 2027–28" : "Σχολική χρονιά 2027–28"}
          </p>
          <div className="mb-8 grid gap-6 sm:grid-cols-2">
            {PLANS.map((plan) => (
              <article
                key={plan.key}
                className={`relative flex flex-col rounded-2xl p-8 shadow-sm ${
                  plan.highlight
                    ? "bg-[oklch(0.57_0.23_292)] text-primary-foreground ring-2 ring-[oklch(0.57_0.23_292)]"
                    : "bg-card ring-1 ring-border"
                }`}
              >
                {plan.badge && (
                  <span className="mb-4 inline-block w-fit rounded-full bg-white/20 px-3 py-1 text-xs font-black uppercase tracking-wide">
                    {plan.badge}
                  </span>
                )}

                <p className={`text-sm font-black uppercase tracking-widest ${plan.highlight ? "text-[oklch(0.86_0.1_292)]" : "text-muted-foreground"}`}>
                  {plan.name}
                </p>

                <div className="mt-3 flex items-end gap-1">
                  <span className="text-5xl font-black">€{PRICES[plan.key].year}</span>
                  <span className={`mb-1.5 text-sm font-semibold ${plan.highlight ? "text-[oklch(0.86_0.1_292)]" : "text-muted-foreground"}`}>/χρόνο</span>
                </div>
                <p className={`mt-1 text-sm font-semibold ${plan.highlight ? "text-[oklch(0.93_0.04_292)]" : "text-muted-foreground"}`}>
                  ή €{PRICES[plan.key].month} τον μήνα
                </p>
                <p className={`mt-3 rounded-lg px-3 py-2 text-sm font-bold ${plan.highlight ? "bg-white/15" : "bg-[oklch(0.97_0.05_91)]"}`}>
                  🏅 Ιδρυτικό μέλος: €{PRICES[plan.key].foundingYear} τον χρόνο, κλειδωμένη τιμή για 2 χρόνια
                </p>

                <p className={`mt-3 text-sm leading-relaxed ${plan.highlight ? "text-[oklch(0.93_0.04_292)]" : "text-muted-foreground"}`}>
                  {plan.description}
                </p>

                <ul className="mt-6 flex flex-col gap-3">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm font-semibold">
                      <Check
                        size={16}
                        className={`mt-0.5 shrink-0 ${plan.highlight ? "text-white" : "text-[oklch(0.57_0.23_292)]"}`}
                      />
                      {f}
                    </li>
                  ))}
                </ul>

                {!plan.href ? (
                  <Link
                    to="/preregister"
                    className={`mt-8 block rounded-xl py-3.5 text-center text-sm font-black transition-all hover:-translate-y-0.5 active:scale-95 ${
                      plan.highlight
                        ? "bg-white text-[oklch(0.57_0.23_292)]"
                        : "bg-[oklch(0.57_0.23_292)] text-white"
                    }`}
                  >
                    Κάνε προεγγραφή →
                  </Link>
                ) : (
                  <a
                    href={checkoutHref(plan.href)}
                    className={`mt-8 block rounded-xl py-3.5 text-center text-sm font-black transition-all hover:-translate-y-0.5 active:scale-95 ${
                      plan.highlight
                        ? "bg-white text-[oklch(0.57_0.23_292)]"
                        : "bg-[oklch(0.57_0.23_292)] text-white"
                    }`}
                  >
                    Εγγραφή →
                  </a>
                )}

                <p className={`mt-3 text-center text-xs font-semibold ${plan.highlight ? "text-[oklch(0.86_0.1_292)]" : "text-muted-foreground"}`}>
                  {free ? "Χωρίς κάρτα · Καμία χρέωση τώρα" : "Ακύρωση οποιαδήποτε στιγμή"}
                </p>
              </article>
            ))}
          </div>

          <p className="mb-6 text-center text-sm text-muted-foreground">
            Τιμή ιδρυτικού μέλους έχουν όσοι κάνουν λογαριασμό ή προεγγραφή μέχρι 30 Ιουνίου 2027.
          </p>

          {/* Schools */}
          <div className="mb-16 rounded-2xl bg-card p-8 ring-1 ring-border">
            <h2 className="text-center text-2xl font-black">🏫 Για σχολεία</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-[oklch(0.97_0.02_292)] p-5">
                <p className="font-black">Γυμνάσιο ή Λύκειο</p>
                <p className="mt-1 text-sm text-muted-foreground">Η εφαρμογή Buddy για μαθητές 12–17 ετών, με πίνακα εκπαιδευτικού και τεστ πριν και μετά.</p>
                <p className="mt-3 text-2xl font-black">€{PRICES.school.secondary} <span className="text-sm font-semibold text-muted-foreground">ανά μαθητή τον χρόνο</span></p>
              </div>
              <div className="rounded-xl bg-[oklch(0.97_0.02_292)] p-5">
                <p className="font-black">Δημοτικό</p>
                <p className="mt-1 text-sm text-muted-foreground">Το βιβλίο Kids in Business για παιδιά 7–12 ετών, με τις ψηφιακές δραστηριότητές του.</p>
                <p className="mt-3 text-2xl font-black">€{PRICES.school.primary} <span className="text-sm font-semibold text-muted-foreground">ανά μαθητή τον χρόνο</span></p>
              </div>
            </div>
            <p className="mt-5 text-center text-sm leading-relaxed">
              🏅 Τα πρώτα 5 σχολεία που θα υπογράψουν μέχρι 30 Ιουνίου 2027 έχουν έκπτωση {PRICES.school.foundingDiscount}% και κλειδωμένη τιμή για 2 χρόνια.
            </p>
            <div className="mt-5 text-center">
              <a href="/preregister?type=school" className="inline-block rounded-xl px-6 py-3 text-sm font-black text-white" style={{ background: "oklch(0.57 0.23 292)" }}>
                Προεγγραφή σχολείου →
              </a>
            </div>
          </div>

          {/* What's included */}
          <div className="rounded-2xl bg-card p-8 ring-1 ring-border">
            <h2 className="text-center text-2xl font-black">{free ? "Τι περιλαμβάνει" : "Συμπεριλαμβάνεται σε κάθε πακέτο"}</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {[
                { icon: "📚", title: "12 μαθήματα", desc: "Σύντομα μαθήματα με κουίζ και δραστηριότητες για κάθε επίπεδο." },
                { icon: "🪙", title: "Virtual Wallet", desc: "Τα παιδιά κερδίζουν, ξοδεύουν και αποταμιεύουν σε ασφαλές περιβάλλον." },
                { icon: "📈", title: "Investment Sim", desc: "Προσομοίωση επενδύσεων χωρίς πραγματικά χρήματα." },
                { icon: "👨‍👩‍👧", title: "Πίνακας γονιού", desc: "Παρακολούθηση προόδου και εποπτεία δραστηριοτήτων." },
                { icon: "🚀", title: "Startups", desc: "Το παιδί φτιάχνει τη δική του εταιρεία και παίρνει αποφάσεις κάθε μέρα." },
                { icon: "🔒", title: "Ασφαλές", desc: "Χωρίς πραγματικές συναλλαγές ή τραπεζικά δεδομένα." },
              ].map((item) => (
                <div key={item.title} className="flex gap-3">
                  <span className="text-2xl">{item.icon}</span>
                  <div>
                    <p className="font-black text-sm">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-[oklch(0.985_0.015_91)] px-6 py-20 lg:px-16">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-center text-3xl font-black">Συχνές ερωτήσεις</h2>
          <div className="mt-10 flex flex-col gap-6">
            {[
              {
                q: "Χρειάζομαι κάρτα για τη δωρεάν δοκιμή;",
                a: "Όχι. Ξεκινάς χωρίς κάρτα, και οι πρώτες 14 μέρες είναι δωρεάν. Κάρτα θα σου ζητήσουμε μόνο αν αποφασίσεις να συνεχίσεις με συνδρομή.",
              },
              {
                q: "Μπορώ να αλλάξω πακέτο μετά την εγγραφή;",
                a: "Φυσικά. Μπορείς να αναβαθμίσεις ή να υποβαθμίσεις το πακέτο σου οποιαδήποτε στιγμή από τις ρυθμίσεις του λογαριασμού σου.",
              },
              {
                q: "Πόσα παιδιά μπορώ να προσθέσω;",
                a: "Με το πακέτο Ατομικό, 1 παιδί. Με το πακέτο Οικογένεια, μέχρι 4 παιδιά, το καθένα με δικό του προφίλ και πίνακα.",
              },
              {
                q: "Υπάρχουν πραγματικά χρήματα στην εφαρμογή;",
                a: "Όχι. Το Kids in Business χρησιμοποιεί ένα εικονικό νόμισμα, τα KidsCoins, για εκπαιδευτικούς σκοπούς. Δεν απαιτείται τραπεζικός λογαριασμός παιδιού.",
              },
            ].filter(({ q }) => !free || q.startsWith("Υπάρχουν")).concat(free ? [
              {
                q: "Κοστίζει κάτι;",
                a: "Όχι μέχρι 30 Ιουνίου 2027. Ως τότε η εφαρμογή είναι δωρεάν για όλους, χωρίς κάρτα και χωρίς συνδρομή. Από την 1η Ιουλίου 2027 ισχύουν οι τιμές της νέας χρονιάς. Όσοι έχουν λογαριασμό ή προεγγραφή ως τις 30 Ιουνίου έχουν τιμή ιδρυτικού μέλους.",
              },
              {
                q: "Πόσα παιδιά μπορώ να προσθέσω;",
                a: "Όσα παιδιά έχεις. Το καθένα έχει δικό του προφίλ, και εσύ βλέπεις την πρόοδό τους από τον λογαριασμό γονιού.",
              },
            ] : []).map(({ q, a }) => (
              <div key={q} className="rounded-xl bg-card p-6 ring-1 ring-border">
                <p className="font-black">{q}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-6 py-20 text-center">
        <div className="mx-auto max-w-xl">
          <h2 className="text-4xl font-black sm:text-5xl">Έτοιμος να ξεκινήσεις;</h2>
          <p className="mt-4 text-lg text-muted-foreground">{free ? `Όλα δωρεάν ${freeLaunchUntil()}.` : "14 μέρες δωρεάν, χωρίς δέσμευση."}</p>
          <Link
            to="/signup"
            className="mt-8 inline-flex h-14 items-center justify-center rounded-full px-10 text-base font-black text-white transition-all hover:-translate-y-0.5 active:scale-95"
            style={{ background: "oklch(0.57 0.23 292)" }}
          >
            Δημιούργησε λογαριασμό →
          </Link>
        </div>
      </section>
    </main>
  );
}

