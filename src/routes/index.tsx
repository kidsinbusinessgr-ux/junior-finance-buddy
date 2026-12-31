import { Glyph } from "@/components/glyph";
import { useState, useEffect } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { BrightlyNav } from "@/components/brightly-nav";
import { supabase } from "@/integrations/supabase/client";
import { FREE_LESSONS, PRICES } from "@/lib/plans-2027";
import { BOOK_BUY_URL, BOOK_APP_URL } from "@/lib/book";
import { freeLaunchActive } from "@/lib/launch";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Kids in Business Buddy – Μάθε για τα χρήματα. Φτιάξε τη δική σου startup." },
      { name: "description", content: "14 μαθήματα, εικονικό πορτοφόλι, επενδύσεις με αληθινές τιμές και η δική σου startup. Για μαθητές 12–17 ετών, χωρίς πραγματικό ρίσκο." },
      { property: "og:title", content: "Kids in Business Buddy – Μάθε για τα χρήματα. Φτιάξε τη δική σου startup." },
      { property: "og:description", content: "14 μαθήματα, εικονικό πορτοφόλι, επενδύσεις με αληθινές τιμές και η δική σου startup. Για μαθητές 12–17 ετών." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// Colours of the homepage: deep purple ground, the app's purple, teal and a warm yellow.
const INK = "#160B2E";

const PANELS = [
  {
    label: "Μάθε",
    kicker: "14 σύντομα μαθήματα",
    title: "Μαθαίνεις παίζοντας, όχι αποστηθίζοντας.",
    text: "Κάθε μάθημα έχει διαφάνειες, κουίζ και ένα εργαστήριο όπου εφαρμόζεις αμέσως αυτό που έμαθες. Κερδίζεις XP και ανεβαίνεις επίπεδο.",
    points: ["Αξία, ανάγκες και επιθυμίες, αποταμίευση", "Προϋπολογισμός με τα δικά σου νούμερα", "Ο Buddy εξηγεί ό,τι δεν κατάλαβες"],
    screen: "Μάθημα 4 · Ο πρώτος μου προϋπολογισμός",
    rows: [["Χαρτζιλίκι", "20 €"], ["Ανάγκες", "8 €"], ["Επιθυμίες", "6 €"], ["Αποταμίευση", "6 €"]],
  },
  {
    label: "Αποταμίευσε",
    kicker: "Στόχοι",
    title: "Βάλε στόχο και δες τον να πλησιάζει.",
    text: "Ορίζεις τι θέλεις να αγοράσεις και πόσο κοστίζει. Η εφαρμογή σού δείχνει πόσα πρέπει να βάζεις στην άκρη και πότε θα τα καταφέρεις.",
    points: ["Στόχοι σε ευρώ, με γραμμή προόδου", "Βιβλίο εσόδων και εξόδων", "Ανάγκη ή επιθυμία; Το μαθαίνεις στην πράξη"],
    screen: "Οι στόχοι μου",
    rows: [["Ακουστικά", "75%"], ["Ποδήλατο", "30%"], ["Δώρο για τη μαμά", "90%"], ["Ταμείο έκτακτης ανάγκης", "50%"]],
  },
  {
    label: "Επένδυσε",
    kicker: "Προσομοίωση",
    title: "Επενδύεις με αληθινές τιμές, χωρίς αληθινό ρίσκο.",
    text: "Διαλέγεις μετοχές εταιρειών που ξέρεις, βλέπεις πώς κινούνται οι τιμές και μαθαίνεις τι σημαίνει διαφοροποίηση. Όλα με εικονικά KidsCoins.",
    points: ["Γνωστές εταιρείες, αληθινές τιμές", "Επενδύεις και στις startups των φίλων σου", "Μαθαίνεις για ρίσκο και υπομονή"],
    screen: "Το χαρτοφυλάκιό μου",
    rows: [["Apple", "+4,2%"], ["Nintendo", "+1,8%"], ["Startup «Φρέσκο»", "+12%"], ["Μετρητά", "320 KC"]],
  },
  {
    label: "Φτιάξε startup",
    kicker: "Startup Builder",
    title: "Από την ιδέα ως το pitch, βήμα βήμα.",
    text: "Βρίσκεις ιδέα, φτιάχνεις Business Model Canvas, λογότυπο και διαφήμιση, υπολογίζεις τιμή και νεκρό σημείο. Στο τέλος παρουσιάζεις την εταιρεία σου.",
    points: ["Brainstorming και Business Model Canvas", "Τιμολόγηση και νεκρό σημείο", "Pitch και μορφή εταιρείας"],
    screen: "Λεμονάδα «Φρέσκο»",
    rows: [["Κόστος ανά ποτήρι", "0,40 €"], ["Τιμή πώλησης", "1,00 €"], ["Πάγια έξοδα", "20 €"], ["Νεκρό σημείο", "34 ποτήρια"]],
  },
] as const;

const LESSONS = [
  "Γιατί ένα διαμάντι αξίζει περισσότερο από το νερό;",
  "Ανάγκες και επιθυμίες",
  "Πώς λειτουργεί η αποταμίευση",
  "Ο πρώτος μου προϋπολογισμός",
  "Τι είναι επιχείρηση;",
  "Χρήματα και ευτυχία",
  "Brainstorming: βρες την ιδέα σου",
  "Business Model Canvas",
  "Marketing και branding",
  "Τιμολόγηση και νεκρό σημείο",
  "Pitch: πούλησε την ιδέα σου",
  "Ποια μορφή εταιρείας;",
  "Δάνεια και απάτες",
  "Επενδύσεις: ρίσκο, απόδοση και υπομονή",
];
// The first module: lessons 1–6, 13 and 14.
const inFirstModule = (id: number) => id <= 6 || id >= 13;

const TRUST = [
  ["Χωρίς διαφημίσεις", "Δεν πουλάμε και δε δίνουμε δεδομένα σε κανέναν."],
  ["Δεδομένα στην ΕΕ", "Η βάση δεδομένων βρίσκεται στην Ιρλανδία."],
  ["Μόνο εικονικά χρήματα", "Κανένα τραπεζικό στοιχείο του παιδιού."],
  ["Ασφαλής βοηθός", "Ο Buddy μιλά μόνο για χρήματα και επιχειρηματικότητα."],
];

const fmt = (x: number) => Math.round(x).toLocaleString("el-GR");

function Index() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [tab, setTab] = useState(0);
  const [weekly, setWeekly] = useState(5);
  const [years, setYears] = useState(5);
  const free = freeLaunchActive();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setIsLoggedIn(!!session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setIsLoggedIn(!!session));
    return () => subscription.unsubscribe();
  }, []);

  const panel = PANELS[tab] ?? PANELS[0];
  const r = 0.04 / 52;
  const n = 52 * years;
  const saved = weekly * n;
  const grown = (weekly * (Math.pow(1 + r, n) - 1)) / r;

  const primaryCta = isLoggedIn
    ? { to: "/learn" as const, label: "Συνέχισε στα μαθήματα" }
    : { to: "/signup" as const, label: "Ξεκίνα δωρεάν" };

  return (
    <main className="overflow-hidden bg-[#FFF8EC] text-[#1B1035]">
      {/* Hero */}
      <section className="px-5 pb-20 pt-5 text-white lg:px-10" style={{ background: INK }}>
        <div className="mx-auto max-w-[1200px]">
          {free && (
            <p className="mx-auto mb-5 max-w-3xl rounded-full bg-[#2A1752] px-5 py-2.5 text-center text-sm text-[#E9DEFF]">
              Δωρεάν μέχρι 30 Ιουνίου 2027 ·{" "}
              <a href="#founding" className="font-bold text-[#FFD166] underline-offset-2 hover:underline">Κράτησε την τιμή ιδρυτικού μέλους</a>
            </p>
          )}
          <BrightlyNav />

          <div className="flex flex-wrap items-center gap-12 pt-14 lg:pt-20">
            <div className="min-w-0 flex-[1_1_460px]">
              <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#B79BFF]">Για μαθητές 12–17 ετών</p>
              <h1 className="mt-4 text-5xl font-black leading-[1.02] tracking-tight sm:text-6xl xl:text-7xl">
                Μάθε για τα χρήματα.
                <br />
                <span className="text-[#B79BFF]">Φτιάξε τη δική σου startup.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#D9CCFF] sm:text-xl">
                14 μαθήματα, εικονικό πορτοφόλι, επενδύσεις με αληθινές τιμές και η δική σου startup. Χωρίς πραγματικό ρίσκο.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link to={primaryCta.to} className="rounded-full bg-[#7B3FF2] px-8 py-4 text-base font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-[#6A2FE0]">
                  {primaryCta.label}
                </Link>
                <a href="#schools" className="rounded-full border border-[#4A3388] px-8 py-4 text-base font-bold text-white transition hover:bg-white/5">
                  Είμαι εκπαιδευτικός
                </a>
              </div>
              <p className="mt-5 text-sm text-[#A893E0]">Χωρίς κάρτα · Χωρίς διαφημίσεις · Με συγκατάθεση γονιού</p>
            </div>

            <PhoneMockup />
          </div>
        </div>
      </section>

      {/* Strengths */}
      <section className="px-5 pb-24 lg:px-10" style={{ background: INK }}>
        <div className="mx-auto grid max-w-[1200px] gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Buddy, full width */}
          <div className="flex flex-wrap items-center gap-6 rounded-3xl border border-[#4A3388] bg-gradient-to-br from-[#5B2FD6] to-[#2A1660] p-6 text-white sm:col-span-2 sm:p-8 lg:col-span-4">
            <div className="min-w-0 flex-[1_1_320px]">
              <p className="text-3xl font-black sm:text-4xl">
                <Glyph e="🤖" /> <span className="text-[#FFD166]">Ο Buddy</span>, ο δικός σου βοηθός
              </p>
              <p className="mt-3 text-base leading-relaxed text-[#E4DAFF] sm:text-lg">
                Ρώτα ό,τι θέλεις για χρήματα και επιχειρηματικότητα. Ο Buddy απαντά με απλά λόγια, όποτε τον χρειαστείς.
              </p>
            </div>
            <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2.5 text-sm sm:text-base" aria-hidden="true">
              <p className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-white px-4 py-2.5 font-semibold text-[#2A1660]">
                Πώς βρίσκω την τιμή του προϊόντος μου;
              </p>
              <p className="max-w-[90%] rounded-2xl rounded-bl-md bg-[#24154A] px-4 py-2.5 text-[#E4DAFF]">
                Ξεκίνα από το κόστος κάθε τεμαχίου και πρόσθεσε το κέρδος που θέλεις. Μετά δες πόσα πρέπει να πουλήσεις για να μη χάνεις.
              </p>
            </div>
          </div>
          {[
            ["📊", "Προϋπολογισμός και νεκρό σημείο", "Φτιάξε τον πρώτο σου προϋπολογισμό, κοστολόγησε το προϊόν σου και δες πόσα πρέπει να πουλήσεις για να μη χάνεις."],
            ["🚀", "Από την ιδέα στο pitch", "Brainstorming, Business Model Canvas, marketing και pitch: χτίζεις βήμα βήμα τη δική σου startup."],
            ["📈", "Επενδύσεις με αληθινές τιμές", "Αγόρασε μετοχές με εικονικά χρήματα και δες πώς κινούνται. Μαθαίνεις χωρίς πραγματικό ρίσκο."],
            ["🎯", "Στόχοι και πορτοφόλι", "Βάλε στόχο σε ευρώ, δες τη γραμμή προόδου να γεμίζει και κράτα το πορτοφόλι σου με KidsCoins."],
          ].map(([icon, title, text]) => (
            <div key={title} className="rounded-3xl border border-[#33205F] bg-[#1F1240] p-6 text-white sm:p-7">
              <p className="text-4xl"><Glyph e={icon} /></p>
              <p className="mt-3 text-xl font-black leading-tight text-[#FFD166]">{title}</p>
              <p className="mt-2 text-sm leading-relaxed text-[#C9B8F5] sm:text-base">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="px-5 py-24 lg:px-10">
        <div className="mx-auto max-w-[1200px]">
          <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#5B21D6]">Μάθε · Αποταμίευσε · Επένδυσε · Φτιάξε</p>
          <h2 className="mt-3 max-w-3xl text-4xl font-black leading-tight sm:text-5xl">Όλα όσα χρειάζεται ένας νέος για τα χρήματα, σε μία εφαρμογή.</h2>
          <div className="mt-9 flex flex-wrap gap-2" role="tablist">
            {PANELS.map((p, i) => (
              <button
                key={p.label}
                type="button"
                role="tab"
                aria-selected={i === tab}
                onClick={() => setTab(i)}
                className={`rounded-full px-5 py-3 text-base transition ${
                  i === tab ? "bg-[#160B2E] font-extrabold text-white" : "border border-[#CBBC9C] font-bold hover:bg-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-10 rounded-[2rem] bg-white p-6 shadow-[0_1px_0_#EADFC8] sm:p-10">
            <div className="min-w-0 flex-[1_1_380px]">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#0F8A7E]">{panel.kicker}</p>
              <h3 className="mt-2.5 text-3xl font-black leading-tight">{panel.title}</h3>
              <p className="mt-4 text-lg leading-relaxed text-[#4B3F66]">{panel.text}</p>
              <ul className="mt-5 flex flex-col gap-2.5">
                {panel.points.map((p) => (
                  <li key={p} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-5 w-5 flex-none text-[#0F8A7E]" strokeWidth={2.5} />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-2.5 rounded-3xl p-6 text-white" style={{ background: INK }}>
              <p className="mb-1 text-sm text-[#A893E0]">{panel.screen}</p>
              {panel.rows.map(([a, b]) => (
                <div key={a} className="flex justify-between gap-3 rounded-2xl bg-[#1F1240] px-4 py-3.5">
                  <span>{a}</span>
                  <span className="font-extrabold text-[#2DD4BF]">{b}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Savings calculator */}
      <section className="bg-[#EFE7FF] px-5 py-24 lg:px-10">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12">
          <div className="min-w-0 flex-[1_1_400px]">
            <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#5B21D6]">Η δύναμη του χρόνου</p>
            <h2 className="mt-3 text-4xl font-black leading-tight sm:text-5xl">Λίγα ευρώ την εβδομάδα κάνουν μεγάλη διαφορά.</h2>
            <p className="mt-4 text-lg leading-relaxed text-[#4B3F66]">
              Δοκίμασε: πόσα θα μάζευες αν άρχιζες από τώρα; Αυτό ακριβώς μαθαίνουν οι μαθητές στο Buddy, με τα δικά τους νούμερα.
            </p>
          </div>
          <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-6 rounded-[2rem] bg-white p-6 sm:p-9">
            <label className="flex flex-col gap-2 font-bold">
              <span>Βάζω στην άκρη κάθε εβδομάδα: <span className="text-2xl font-black text-[#5B21D6]">{weekly} €</span></span>
              <input type="range" min={1} max={20} value={weekly} onChange={(e) => setWeekly(Number(e.target.value))} className="w-full accent-[#7B3FF2]" />
            </label>
            <label className="flex flex-col gap-2 font-bold">
              <span>Για: <span className="text-2xl font-black text-[#5B21D6]">{years} {years === 1 ? "χρόνο" : "χρόνια"}</span></span>
              <input type="range" min={1} max={10} value={years} onChange={(e) => setYears(Number(e.target.value))} className="w-full accent-[#7B3FF2]" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#FFF8EC] p-4">
                <p className="text-sm text-[#4B3F66]">Στον κουμπαρά</p>
                <p className="mt-1.5 text-2xl font-black sm:text-3xl">{fmt(saved)} €</p>
              </div>
              <div className="rounded-2xl p-4 text-white" style={{ background: INK }}>
                <p className="text-sm text-[#A893E0]">Με απόδοση 4% τον χρόνο</p>
                <p className="mt-1.5 text-2xl font-black text-[#2DD4BF] sm:text-3xl">{fmt(grown)} €</p>
              </div>
            </div>
            <p className="text-xs text-[#6B5F86]">Παράδειγμα για εκπαίδευση, όχι υπόσχεση απόδοσης. Στην εφαρμογή όλα τα χρήματα είναι εικονικά.</p>
          </div>
        </div>
      </section>

      {/* Lessons */}
      <section id="lessons" className="px-5 py-24 lg:px-10">
        <div className="mx-auto max-w-[1200px]">
          <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#5B21D6]">Τα 14 μαθήματα</p>
          <h2 className="mt-3 text-4xl font-black leading-tight sm:text-5xl">Από το «τι αξίζει» ως τη δική σου εταιρεία.</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {LESSONS.map((title, i) => (
              <Link
                key={title}
                to="/learn/$lessonId"
                params={{ lessonId: String(i + 1) }}
                className="flex min-h-[150px] flex-col gap-2.5 rounded-3xl bg-white p-5 transition hover:-translate-y-1"
              >
                <p className={`text-sm font-extrabold ${inFirstModule(i + 1) ? "text-[#5B21D6]" : "text-[#0F6E64]"}`}>
                  {inFirstModule(i + 1) ? "Χρήματα και επιχείρηση" : "Startup Builder"} · {i + 1}
                </p>
                <p className="text-lg font-extrabold leading-snug">{title}</p>
                {FREE_LESSONS.includes(i + 1) && <p className="mt-auto text-sm font-bold text-[#0F8A7E]">Δωρεάν για όλους</p>}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Parents and schools */}
      <section id="schools" className="bg-white px-5 py-24 lg:px-10">
        <div className="mx-auto grid max-w-[1200px] gap-5 lg:grid-cols-2">
          <div className="rounded-[2rem] bg-[#E3F7F4] p-7 sm:p-10">
            <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#0F6E64]">Για γονείς</p>
            <h3 className="mt-3 text-3xl font-black leading-tight">Βλέπεις την πρόοδο, χωρίς να κάνεις τον δάσκαλο.</h3>
            <ul className="mt-5 flex flex-col gap-2 text-lg leading-relaxed">
              {["Πίνακας γονιού με μαθήματα, στόχους και startup", "Τα έξοδα του μήνα με μια ματιά", "Εσύ δίνεις τη συγκατάθεση, εσύ διαγράφεις με ένα κλικ"].map((t) => (
                <li key={t} className="flex items-start gap-2.5"><Check className="mt-1 h-5 w-5 flex-none text-[#0F6E64]" />{t}</li>
              ))}
            </ul>
            {!isLoggedIn && (
              <Link to="/signup" className="mt-7 inline-block rounded-full bg-[#0F6E64] px-7 py-4 font-extrabold text-white">
                Φτιάξε λογαριασμό γονιού
              </Link>
            )}
          </div>
          <div className="rounded-[2rem] p-7 text-white sm:p-10" style={{ background: INK }}>
            <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#B79BFF]">Για σχολεία</p>
            <h3 className="mt-3 text-3xl font-black leading-tight">Έτοιμο πρόγραμμα για την τάξη σου.</h3>
            <ul className="mt-5 flex flex-col gap-2 text-lg leading-relaxed text-[#D9CCFF]">
              {["Πίνακας εκπαιδευτικού και κωδικός τάξης", "Τεστ γνώσεων πριν και μετά: βλέπεις τι έμαθαν", "Έντυπο συναίνεσης γονιού, έτοιμο για εκτύπωση"].map((t) => (
                <li key={t} className="flex items-start gap-2.5"><Check className="mt-1 h-5 w-5 flex-none text-[#B79BFF]" />{t}</li>
              ))}
            </ul>
            <p className="mt-6 font-bold text-[#FFD166]">
              {PRICES.school.secondary} € ανά μαθητή τον χρόνο. Τα πρώτα 5 σχολεία έχουν −{PRICES.school.foundingDiscount}% για το 2027–28.
            </p>
            <a href="/preregister?type=school" className="mt-5 inline-block rounded-full bg-white px-7 py-4 font-extrabold" style={{ color: INK }}>
              Προεγγραφή σχολείου
            </a>
          </div>
        </div>

        {/* Το βιβλίο για τα μικρότερα παιδιά (ξεχωριστό από το Buddy) */}
        <div className="mx-auto mt-5 flex max-w-[1200px] flex-wrap items-center gap-6 rounded-[2rem] bg-[#FFF4D6] p-7 sm:p-10">
          <img src="/book-badge.png" alt="Μικροί Επενδυτές, Μεγάλο Μέλλον" className="mx-auto w-36 flex-none sm:w-44" />
          <div className="min-w-0 flex-[1_1_320px]">
            <span className="inline-block rounded-full bg-[#DFF5E1] px-4 py-1.5 text-sm font-black text-[#1E6B2E]">Διαθέσιμο τώρα</span>
            <p className="mt-3 text-sm font-extrabold uppercase tracking-[0.16em] text-[#9A6B00]">Για μικρότερα παιδιά, 7–12 ετών</p>
            <h3 className="mt-2 text-3xl font-black leading-tight">Το βιβλίο «Μικροί Επενδυτές, Μεγάλο Μέλλον»</h3>
            <p className="mt-3 text-lg leading-relaxed text-[#5A4A2A]">
              Κυκλοφόρησε! Για παιδιά του δημοτικού: 16 κεφάλαια σε 4 νησιά, με κουίζ και νομίσματα στο app.kidsinbusiness.gr. Ο κωδικός μέσα στο βιβλίο ξεκλειδώνει όλα τα κεφάλαια.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a href={BOOK_BUY_URL} target="_blank" rel="noopener noreferrer" className="rounded-full px-7 py-4 font-extrabold text-white" style={{ background: INK }}>
                Αγόρασε το βιβλίο
              </a>
              <a href={BOOK_APP_URL} className="rounded-full border-2 px-7 py-[14px] font-extrabold" style={{ borderColor: INK, color: INK }}>
                Δες το βιβλίο online
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Trust */}
      <section id="trust" className="px-5 py-24 lg:px-10">
        <div className="mx-auto max-w-[1200px]">
          <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#5B21D6]">Ασφαλές από τον σχεδιασμό</p>
          <h2 className="mt-3 max-w-3xl text-4xl font-black leading-tight sm:text-5xl">Φτιαγμένο για παιδιά. Με κανόνες που δεν αλλάζουν.</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST.map(([title, text]) => (
              <div key={title} className="rounded-3xl bg-white p-6">
                <p className="text-xl font-extrabold">{title}</p>
                <p className="mt-2 leading-relaxed text-[#4B3F66]">{text}</p>
              </div>
            ))}
          </div>
          <Link to="/about" className="mt-7 inline-block font-extrabold text-[#5B21D6] hover:underline">
            Ποιοι είμαστε και τι κάνουμε με τα δεδομένα →
          </Link>
        </div>
      </section>

      {/* Founding members and final call */}
      <section id="founding" className="px-5 pb-10 pt-24 text-white lg:px-10" style={{ background: INK }}>
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#FFD166]">Ιδρυτικά μέλη</p>
          <h2 className="mt-3.5 text-4xl font-black leading-tight sm:text-6xl">
            {free ? "Δωρεάν μέχρι 30 Ιουνίου 2027." : "Η νέα σχολική χρονιά ξεκινά."}
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-[#D9CCFF] sm:text-xl">
            Όσοι γράφονται μέχρι τότε κρατούν για 2 χρόνια την τιμή ιδρυτικού μέλους: {PRICES.one.foundingYear} € τον χρόνο αντί {PRICES.one.year} € για ένα παιδί,
            {PRICES.family.foundingYear} € αντί {PRICES.family.year} € για οικογένεια.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to={primaryCta.to} className="rounded-full bg-[#7B3FF2] px-8 py-4 font-extrabold text-white hover:bg-[#6A2FE0]">
              {primaryCta.label}
            </Link>
            <Link to="/pricing" className="rounded-full border border-[#4A3388] px-8 py-4 font-bold text-white hover:bg-white/5">
              Δες τις τιμές
            </Link>
          </div>
        </div>
        <footer className="mt-24 text-center text-sm text-[#A893E0]">
          © 2026 Kids in Business ·{" "}
          <Link to="/about" className="font-bold underline">Ποιοι είμαστε</Link> ·{" "}
          <Link to="/privacy" className="font-bold underline">Πολιτική Απορρήτου</Link> ·{" "}
          <Link to="/terms" className="font-bold underline">Όροι Χρήσης</Link>
        </footer>
      </section>
    </main>
  );
}

// The child's home as it looks in the app, with the four things it does around it.
function PhoneMockup() {
  const chip = "absolute w-[132px] rounded-2xl border border-[#4A3388] bg-[#24154A] px-3 py-2.5 text-sm font-bold shadow-lg";
  const sub = "block text-xs font-medium text-[#A893E0]";
  return (
    <div className="relative mx-auto h-[600px] w-full min-w-0 max-w-[620px] flex-[1_1_360px]" aria-hidden="true">
      <div className="absolute left-1/2 top-0 flex h-[590px] w-[290px] -translate-x-1/2 flex-col gap-3 rounded-[44px] border-8 border-[#2E1D5C] bg-[#0D0620] px-4 py-5">
        <p className="text-sm text-[#A893E0]">Καλημέρα, Νίκο</p>
        <div className="rounded-2xl bg-[#7B3FF2] p-4">
          <p className="text-xs text-[#E9DEFF]">Το πορτοφόλι μου</p>
          <p className="mt-1.5 text-3xl font-black">1.240 <span className="text-sm font-bold">KidsCoins</span></p>
          <p className="mt-1 text-xs text-[#E9DEFF]">+120 αυτή την εβδομάδα</p>
        </div>
        <div className="rounded-2xl bg-[#1F1240] p-3.5">
          <p className="text-xs text-[#A893E0]">Επόμενο μάθημα · 4 από 14</p>
          <p className="mb-2.5 mt-1.5 text-[15px] font-extrabold">Ο πρώτος μου προϋπολογισμός</p>
          <div className="h-2 rounded-full bg-[#33205F]"><div className="h-2 w-1/3 rounded-full bg-[#2DD4BF]" /></div>
        </div>
        <div className="rounded-2xl bg-[#1F1240] p-3.5">
          <p className="text-xs text-[#A893E0]">Η startup μου</p>
          <p className="mt-1.5 text-[15px] font-extrabold">Λεμονάδα «Φρέσκο»</p>
          <p className="mt-1 text-xs text-[#2DD4BF]">Νεκρό σημείο: 34 ποτήρια</p>
        </div>
        <div className="rounded-2xl bg-[#1F1240] p-3.5">
          <p className="text-xs text-[#A893E0]">Στόχος αποταμίευσης</p>
          <p className="mb-2.5 mt-1.5 text-[15px] font-extrabold">Ακουστικά · 45 € από 60 €</p>
          <div className="h-2 rounded-full bg-[#33205F]"><div className="h-2 w-3/4 rounded-full bg-[#FFD166]" /></div>
        </div>
      </div>
      <div className={`${chip} left-0 top-16 hidden xl:block`}>14 μαθήματα<span className={sub}>με κουίζ και εργαστήρια</span></div>
      <div className={`${chip} right-0 top-48 hidden xl:block`}>Επενδύσεις<span className={sub}>με αληθινές τιμές μετοχών</span></div>
      <div className={`${chip} left-2 top-[360px] hidden xl:block`}>Ο Buddy απαντά<span className={sub}>σε ό,τι ρωτήσεις για χρήματα</span></div>
      <div className={`${chip} bottom-6 right-4 hidden xl:block`}>0 € ρίσκο<span className={sub}>μόνο εικονικά χρήματα</span></div>
    </div>
  );
}
