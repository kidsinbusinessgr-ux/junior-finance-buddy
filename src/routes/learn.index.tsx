import { FREE_LAUNCH, freeLaunchActive, freeLaunchUntil } from "@/lib/launch";
import { isFreeLesson } from "@/lib/plans-2027";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Award, BookOpenCheck, CircleHelp, Lock, Star } from "lucide-react";
import { BrightlyNav } from "@/components/brightly-nav";
import { Button } from "@/components/ui/button";
import { PaidGate } from "@/components/paid-gate";
import { TestBanner } from "@/components/test-banner";
import { useChild, useLessonProgress, useSubscription } from "@/hooks/useJFB";

export const Route = createFileRoute("/learn/")({
  head: () => ({
    meta: [
      { title: "Μάθε – Kids in Business" },
      { name: "description", content: "Χρηματοοικονομική παιδεία και επιχειρηματικότητα για νέους 12–17 ετών: χρήματα, προϋπολογισμός, επιχειρηματική σκέψη, μοντέλο επιχείρησης, marketing, τιμολόγηση και pitch." },
      { property: "og:title", content: "Μάθε – Kids in Business" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: LearnPage,
});

const MODULE_1 = [
  {
    id: 1,
    title: "Γιατί ένα διαμάντι αξίζει περισσότερο από το νερό;",
    desc: "Τι καθορίζει την τιμή των πραγμάτων, γιατί τα χρήματα χάνουν αξία με τον χρόνο και πώς διαφέρει το Bitcoin από το ευρώ.",
    xp: 100,
    duration: "5 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "💰",
  },
  {
    id: 2,
    title: "Ανάγκες και επιθυμίες",
    desc: "Πώς ξεχωρίζεις αυτό που χρειάζεσαι από αυτό που απλώς θέλεις και γιατί έχει σημασία.",
    xp: 150,
    duration: "6 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "🛒",
  },
  {
    id: 3,
    title: "Πώς λειτουργεί η αποταμίευση",
    desc: "Γιατί αξίζει να αποταμιεύεις νωρίς, ο κανόνας του 72 και πρακτικοί τρόποι για να βάζεις χρήματα στην άκρη.",
    xp: 150,
    duration: "6 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "🐷",
  },
  {
    id: 4,
    title: "Ο πρώτος μου προϋπολογισμός",
    desc: "Φτιάξε τον προσωπικό σου προϋπολογισμό και μάθε να ελέγχεις τα χρήματά σου.",
    xp: 200,
    duration: "7 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "📊",
  },
  {
    id: 5,
    title: "Τι είναι επιχείρηση;",
    desc: "Πώς μια ιδέα γίνεται επιχείρηση: τα βασικά που αξίζει να ξέρεις.",
    xp: 200,
    duration: "7 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "🏪",
  },
  {
    id: 6,
    title: "Χρήματα και ευτυχία",
    desc: "Τι λέει η επιστήμη για τα χρήματα και την ευτυχία και πώς να τα χρησιμοποιείς έξυπνα.",
    xp: 250,
    duration: "8 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "😊",
  },
  {
    id: 13,
    title: "Δάνεια και απάτες",
    desc: "Πόσο κοστίζει πραγματικά ένα δάνειο, πώς συγκρίνεις δόσεις και πώς αναγνωρίζεις μια απάτη πριν σε ξεγελάσει.",
    xp: 250,
    duration: "9 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "🛡️",
  },
  {
    id: 14,
    title: "Επενδύσεις: ρίσκο, απόδοση και υπομονή",
    desc: "Τι αγοράζει ένας επενδυτής, πώς κερδίζει ή χάνει και γιατί μοιράζει τα χρήματά του σε διαφορετικές εταιρείες.",
    xp: 250,
    duration: "9 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "📈",
  },
];

const MODULE_2 = [
  {
    id: 7,
    title: "Brainstorming: βρες την ιδέα σου",
    desc: "Τεχνικές για να βρεις ιδέες που λύνουν πραγματικά προβλήματα.",
    xp: 200,
    duration: "7 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "💡",
  },
  {
    id: 8,
    title: "Business Model Canvas",
    desc: "Εννέα κουτιά που εξηγούν κάθε επιχείρηση σε μία σελίδα.",
    xp: 250,
    duration: "8 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "🗺️",
  },
  {
    id: 9,
    title: "Marketing και branding",
    desc: "Πώς χτίζεις ένα brand και βρίσκεις πελάτες στα social media, χωρίς χρήματα για διαφήμιση.",
    xp: 250,
    duration: "8 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "📣",
  },
  {
    id: 10,
    title: "Τιμολόγηση και νεκρό σημείο",
    desc: "Πώς ορίζεις την τιμή, πώς υπολογίζεις το νεκρό σημείο και ποια στρατηγική τιμολόγησης να διαλέξεις.",
    xp: 300,
    duration: "9 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "💹",
  },
  {
    id: 11,
    title: "Pitch: πούλησε την ιδέα σου",
    desc: "Πώς παρουσιάζεις την ιδέα σου σε δύο λεπτά: η δομή, η ιστορία και τι ψάχνουν οι επενδυτές.",
    xp: 300,
    duration: "9 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "🎤",
  },
  {
    id: 12,
    title: "Ποια μορφή εταιρείας;",
    desc: "Ατομική επιχείρηση, ΟΕ, ΕΕ, ΙΚΕ ή ΑΕ: ποια ευθύνη έχει ο ιδρυτής και πόσο φόρο πληρώνει η καθεμία.",
    xp: 250,
    duration: "9 λεπτά",
    unlocked: true,
    completed: false,
    emoji: "⚖️",
  },
];

const allLessons = [...MODULE_1, ...MODULE_2];

function LearnPage() {
  const { isPaid, loading: subLoading } = useSubscription();
  // Finished lessons and earned XP come from the child's saved progress.
  const { child } = useChild();
  const { progress } = useLessonProgress(child?.id);
  const done = new Map(progress.map((p) => [p.lesson_id, p.xp_earned ?? 0]));
  const withProgress = <T extends { id: number }>(list: T[]) =>
    list.map((l) => ({ ...l, completed: done.has(String(l.id)) }));
  const module1 = withProgress(MODULE_1);
  const module2 = withProgress(MODULE_2);
  const totalXP = [...done.values()].reduce((s, xp) => s + xp, 0);
  const totalAvailable = allLessons.length;

  return (
    <main className="min-h-screen bg-background">
      <section className="bg-[#160B2E] px-6 pb-20 pt-5 text-primary-foreground lg:px-16">
        <div className="mx-auto max-w-[1440px]">
          <BrightlyNav active="learn" />
          <div className="mx-auto max-w-3xl pt-20 text-center">
            <p className="text-sm font-black uppercase tracking-[0.17em] text-[#B79BFF]">2 ενότητες · {allLessons.length} μαθήματα</p>
            <h1 className="mt-5 text-5xl font-black leading-tight sm:text-6xl">Μάθε. Σκέψου. Δράσε.</h1>
            <p className="mt-6 text-xl leading-relaxed text-[#D9CCFF]">Χρηματοοικονομική παιδεία και επιχειρηματική σκέψη, με αληθινά παραδείγματα και XP.</p>
            {freeLaunchActive() && (
              <p className="mx-auto mt-5 inline-block rounded-full bg-white/15 px-5 py-2 text-sm font-black">
                🎉 Είσαι από τους πρώτους! Όλα τα μαθήματα είναι ανοιχτά δωρεάν{FREE_LAUNCH.endsOn ? ` ${freeLaunchUntil()}` : ""}.
              </p>
            )}

            {/* Progress bar */}
            <div className="mx-auto mt-8 max-w-sm rounded-xl bg-[#5B21D6] p-5">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="flex items-center gap-2"><Star size={16} className="text-[#FFD166]" /> {totalXP} XP</span>
                <span>{totalAvailable}/{allLessons.length} διαθέσιμα</span>
              </div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-[#5B21D6]">
                <div className="h-full rounded-full bg-[#FFD166] transition-all" style={{ width: `${(totalAvailable / allLessons.length) * 100}%` }} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-6 py-16 lg:px-16">
        <div className="mx-auto max-w-5xl">
          <TestBanner childId={child?.id} />

          {/* Module 1 */}
          <div className="mb-12">
            <div className="mb-6 flex items-center gap-3">
              <span className="rounded-full bg-[#7B3FF2] px-4 py-1 text-xs font-black text-white uppercase tracking-widest">Module 1</span>
              <h2 className="text-2xl font-black">Χρήματα και επιχείρηση</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {module1.map((lesson) => (
                <PaidGate key={lesson.id} isPaid={isFreeLesson(lesson.id) || isPaid} loading={subLoading}>
                <article
                  className={`rounded-xl border p-6 transition-all ${lesson.unlocked ? "bg-card shadow-sm hover:-translate-y-1 hover:shadow-md" : "bg-muted opacity-60"}`}
                >
                  <div className="flex items-start justify-between">
                    <span className="text-4xl">{lesson.emoji}</span>
                    {lesson.unlocked ? (
                      <span className="flex items-center gap-1 rounded-full bg-[#FFD166] px-2 py-1 text-xs font-black text-[oklch(0.35_0.12_35)]">
                        <Star size={10} /> +{lesson.xp} XP
                      </span>
                    ) : (
                      <Lock size={16} className="text-muted-foreground" />
                    )}
                  </div>
                  <h3 className="mt-4 text-xl font-black">{lesson.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{lesson.desc}</p>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><BookOpenCheck size={12} /> {lesson.duration}</span>
                    {lesson.completed && <Award size={16} className="text-[#0F8A7E]" />}
                  </div>
                  {lesson.unlocked && (
                    <Link to="/learn/$lessonId" params={{ lessonId: String(lesson.id) }}>
                      <Button className="mt-4 h-10 w-full rounded-full text-sm">
                        Άνοιξε μάθημα →
                      </Button>
                    </Link>
                  )}
                  {!lesson.unlocked && (
                    <div className="mt-4 flex items-center gap-2 rounded-lg bg-background px-3 py-2 text-xs text-muted-foreground">
                      <CircleHelp size={12} /> Ολοκλήρωσε τα προηγούμενα για να ξεκλειδωθεί
                    </div>
                  )}
                </article>
                </PaidGate>
              ))}
            </div>
          </div>

          {/* Module 2 */}
          <div className="mb-12">
            <div className="mb-6 flex items-center gap-3">
              <span className="rounded-full bg-[#0F8A7E] px-4 py-1 text-xs font-black text-white uppercase tracking-widest">Module 2</span>
              <h2 className="text-2xl font-black">Startup Builder</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {module2.map((lesson) => (
                <PaidGate key={lesson.id} isPaid={isFreeLesson(lesson.id) || isPaid} loading={subLoading}>
                <article
                  className={`rounded-xl border p-6 transition-all ${lesson.unlocked ? "bg-card shadow-sm hover:-translate-y-1 hover:shadow-md" : "bg-muted opacity-60"}`}
                >
                  <div className="flex items-start justify-between">
                    <span className="text-4xl">{lesson.emoji}</span>
                    {lesson.unlocked ? (
                      <span className="flex items-center gap-1 rounded-full bg-[#FFD166] px-2 py-1 text-xs font-black text-[oklch(0.35_0.12_35)]">
                        <Star size={10} /> +{lesson.xp} XP
                      </span>
                    ) : (
                      <Lock size={16} className="text-muted-foreground" />
                    )}
                  </div>
                  <h3 className="mt-4 text-xl font-black">{lesson.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{lesson.desc}</p>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><BookOpenCheck size={12} /> {lesson.duration}</span>
                    {lesson.completed && <Award size={16} className="text-[#0F8A7E]" />}
                  </div>
                  {lesson.unlocked && (
                    <Link to="/learn/$lessonId" params={{ lessonId: String(lesson.id) }}>
                      <Button className="mt-4 h-10 w-full rounded-full text-sm">
                        Άνοιξε μάθημα →
                      </Button>
                    </Link>
                  )}
                  {!lesson.unlocked && (
                    <div className="mt-4 flex items-center gap-2 rounded-lg bg-background px-3 py-2 text-xs text-muted-foreground">
                      <CircleHelp size={12} /> Ολοκλήρωσε τα προηγούμενα για να ξεκλειδωθεί
                    </div>
                  )}
                </article>
                </PaidGate>
              ))}
            </div>
          </div>

          {/* Investment Simulator Feature Card */}
          <Link to="/stocks" className="mt-4 block">
            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1F1240] to-[#1F1240] p-8 text-white shadow-xl transition-all hover:-translate-y-1 hover:shadow-2xl">
              <div className="absolute inset-0 bg-gradient-to-br from-[oklch(0.4_0.2_280/0.3)] to-transparent" />
              <div className="relative">
                <div className="flex items-center gap-3">
                  <span className="text-5xl">📈</span>
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.17em] text-[#A893E0]">Νέο · Διαδραστικό</p>
                    <h2 className="text-2xl font-black sm:text-3xl">Επενδύσεις με αληθινές τιμές</h2>
                  </div>
                </div>
                <p className="mt-4 max-w-xl text-[#EFE7FF] leading-relaxed">
                  Μάθε τι είναι μετοχές, δες <strong>πραγματικές τιμές</strong> από Apple, Netflix, Roblox και άλλες εταιρείες που ξέρεις και χρησιμοποίησε τα εικονικά KidsCoins σου για να εξασκηθείς στο να επενδύεις.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <span className="rounded-full bg-[oklch(1_0_0/0.1)] px-4 py-1.5 text-sm font-bold">📊 Γραφήματα 30 ημερών</span>
                  <span className="rounded-full bg-[oklch(1_0_0/0.1)] px-4 py-1.5 text-sm font-bold">🎮 Εικονικό χαρτοφυλάκιο</span>
                  <span className="rounded-full bg-[oklch(1_0_0/0.1)] px-4 py-1.5 text-sm font-bold">💡 Μαθήματα επενδύσεων</span>
                </div>
                <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#7B3FF2] px-6 py-3 font-black text-white transition-all group-hover:bg-[#7B3FF2]">
                  Ξεκίνα τώρα →
                </div>
              </div>
            </div>
          </Link>

        </div>
      </section>
    </main>
  );
}
