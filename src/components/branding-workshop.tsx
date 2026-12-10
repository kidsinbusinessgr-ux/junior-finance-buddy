import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ImagePlus, Printer, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useChild } from "@/hooks/useJFB";
import { useLessonWork } from "@/hooks/useLessonWork";
import { SaveNote, shrinkImage } from "@/components/brainstorm-workshop";
import { StartupDrawing } from "@/components/startup-drawing";
import { renameStartup, saveStartupArt } from "@/lib/startups.functions";
import { AIDA_STEPS, EMPTY_AIDA, aidaFilled, parseAida, type Aida } from "@/lib/aida";

// Lesson 9 (Marketing και branding) workshop, from the Kids in Business
// workbook, in working order: the branding board (6 sticky notes), finding
// the name, the AIDA model (which also fills the startup's ad and pitch), the
// logo on a drawing board, notes on other businesses' ads, and last the ad on
// its own drawing board (it can take the logo) with the advertising plan.
// The logo and the ad can go on the child's startup.
// Everything is kept in the account (jfb_lesson_work) and prints in colour.

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const img = (v: unknown) => (typeof v === "string" && v.startsWith("data:image/") ? v : null);

// ── Branding board: sticky notes ────────────────────────────────────────────
// Six post-its, each with one question, answered in a few words or emoji.
// One picture is optional. Boards made before (8 pictures) keep their
// pictures, shown under the notes.

type Note = { text: string; image: string | null };
type BrandBoard = { answers: string[]; image: string | null; legacy: Note[] };

const STICKIES = [
  { q: "🎨 Τα χρώματά μου", hint: "π.χ. ροζ και μέντα", bg: "#fff3a8" },
  { q: "💬 3 λέξεις για την εταιρεία μου", hint: "π.χ. γλυκιά, χαρούμενη, φρέσκια", bg: "#ffd1dc" },
  { q: "😊 Πώς θέλω να νιώθει ο πελάτης", hint: "π.χ. ότι πήρε ένα δώρο", bg: "#c9f0ff" },
  { q: "🎯 Σε ποιον μιλάω", hint: "π.χ. γονείς με μικρά παιδιά", bg: "#d4f7c5" },
  { q: "🗣️ Αν ήταν άνθρωπος, πώς θα μιλούσε;", hint: "π.χ. αστεία και φιλικά", bg: "#ffe0b8" },
  { q: "⭐ Ένα brand που μου αρέσει και γιατί", hint: "π.χ. LEGO, γιατί είναι παιχνιδιάρικο", bg: "#e6d9ff" },
] as const;
const TILT = [-3, 2, -2, 3, -1, 2];

const parseBoard = (raw: unknown): BrandBoard => {
  const d = (raw ?? {}) as { answers?: unknown[]; image?: unknown; legacy?: unknown[]; notes?: unknown[] };
  const legacySrc = Array.isArray(d.legacy) ? d.legacy : Array.isArray(d.notes) ? d.notes : [];
  const legacy = legacySrc
    .map((n) => ({ text: str((n as Note | null)?.text, 160), image: img((n as Note | null)?.image) }))
    .filter((n) => n.text || n.image);
  return {
    answers: STICKIES.map((_, i) => str(Array.isArray(d.answers) ? d.answers[i] : "", 120)),
    image: img(d.image),
    legacy,
  };
};
const EMPTY_BOARD: BrandBoard = parseBoard({});

function BrandingBoardPart() {
  const { data, setData, signedIn, saved } = useLessonWork<BrandBoard>("brandingboard", EMPTY_BOARD, parseBoard);
  const [err, setErr] = useState<string | null>(null);
  const setAnswer = (i: number, text: string) =>
    setData((d) => ({ ...d, answers: d.answers.map((a, k) => (k === i ? text.slice(0, 120) : a)) }));

  async function addImage(file: File | undefined) {
    if (!file) return;
    setErr(null);
    if (!file.type.startsWith("image/")) return setErr("Διάλεξε ένα αρχείο εικόνας.");
    try {
      const image = await shrinkImage(file);
      setData((d) => ({ ...d, image }));
    } catch {
      setErr("Δεν μπήκε η εικόνα. Δοκίμασε άλλη.");
    }
  }

  return (
    <div className="rounded-3xl bg-[#bfeaea] p-4 sm:p-6">
      <p className="text-center text-2xl font-black text-[#c4607e] sm:text-3xl">📌 Το Branding Board μου</p>
      <p className="mx-auto mt-2 max-w-2xl text-center text-sm text-[#1f3b6e]">
        Πριν δώσεις όνομα και φτιάξεις λογότυπο, σκέψου ποια αίσθηση θέλεις να αφήνει η εταιρεία σου. Γράψε σε κάθε post-it λίγες λέξεις ή βάλε
        emoji. Δεν υπάρχουν λάθος απαντήσεις!
      </p>
      <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {STICKIES.map((s, i) => (
          <div
            key={s.q}
            className="relative min-h-[130px] p-3 pt-4 shadow-md"
            style={{ background: s.bg, transform: `rotate(${TILT[i]}deg)` }}
          >
            <span className="absolute -top-2 left-1/2 h-4 w-12 -translate-x-1/2 bg-white/60 shadow-sm" />
            <p className="text-sm font-black text-[#4a3530]">{s.q}</p>
            <textarea
              value={data.answers[i] ?? ""}
              onChange={(e) => setAnswer(i, e.target.value)}
              placeholder={s.hint}
              rows={3}
              className="mt-2 w-full resize-none bg-transparent text-base leading-snug text-[#1f3b6e] outline-none placeholder:text-[#1f3b6e]/40"
            />
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl bg-white/60 p-3 text-sm text-[#1f3b6e]">
        {data.image ? (
          <div className="relative">
            <img src={data.image} alt="Η εικόνα έμπνευσης" className="h-24 w-24 rounded-lg object-cover" />
            <button
              onClick={() => setData((d) => ({ ...d, image: null }))}
              aria-label="Βγάλε την εικόνα"
              className="no-print absolute -right-2 -top-2 rounded-full bg-white p-1 text-red-600 shadow"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <label className="no-print inline-flex cursor-pointer items-center gap-2 rounded-full border-2 border-dashed border-[#7fbcbc] px-4 py-2 font-bold hover:bg-white">
            <ImagePlus size={18} /> Μία εικόνα έμπνευσης (αν θέλεις)
            <input type="file" accept="image/*" className="hidden" onChange={(e) => addImage(e.target.files?.[0])} />
          </label>
        )}
        <span className="text-xs opacity-80">Προαιρετικό: μια συσκευασία ή ένα χρώμα που σου αρέσει. Χωρίς πρόσωπα.</span>
      </div>

      {data.legacy.some((n) => n.image) && (
        <div className="mt-4">
          <p className="text-xs font-bold text-[#1f3b6e]">Οι εικόνες από τον παλιό σου πίνακα:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {data.legacy
              .filter((n) => n.image)
              .map((n, i) => (
                <img key={i} src={n.image!} alt={n.text || `Εικόνα ${i + 1}`} title={n.text} className="h-16 w-16 rounded-md object-cover" />
              ))}
          </div>
        </div>
      )}

      {err && <p className="mt-2 text-sm font-bold text-red-600">{err}</p>}
      <p className="no-print mt-4 text-sm font-bold text-[#1f3b6e]">👉 Επόμενο βήμα: «🏷️ Βρες το όνομα», με τις λέξεις από τα post-it σου.</p>
      <div className="no-print">
        <SaveNote signedIn={signedIn} saved={saved} />
      </div>
    </div>
  );
}

// ── Find the name ───────────────────────────────────────────────────────────
// Three name ideas from the board's words, three checks for each, one chosen.
// The chosen name can replace the startup's name.

const NAME_CHECKS = ["Το θυμάσαι εύκολα;", "Λέγεται εύκολα;", "Δείχνει τι κάνεις;"] as const;
type NameWork = { names: string[]; checks: boolean[][]; chosen: number | null };
const parseNames = (raw: unknown): NameWork => {
  const d = (raw ?? {}) as Partial<NameWork>;
  return {
    names: [0, 1, 2].map((i) => str(Array.isArray(d.names) ? d.names[i] : "", 40)),
    checks: [0, 1, 2].map((i) => NAME_CHECKS.map((_, k) => Boolean(Array.isArray(d.checks) && Array.isArray(d.checks[i]) && d.checks[i]![k]))),
    chosen: typeof d.chosen === "number" && d.chosen >= 0 && d.chosen < 3 ? d.chosen : null,
  };
};
const EMPTY_NAMES = parseNames({});

type OpenStartup = { id: string; name: string; emoji: string };

function NamePart() {
  const board = useLessonWork<BrandBoard>("brandingboard", EMPTY_BOARD, parseBoard);
  const { data, setData, signedIn, saved } = useLessonWork<NameWork>("brandname", EMPTY_NAMES, parseNames);
  const { child } = useChild();
  const [startups, setStartups] = useState<OpenStartup[]>([]);
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!child) return;
    supabase
      .from("startups")
      .select("id, name, emoji")
      .eq("child_id" as never, child.id as never)
      .is("bankrupt_at" as never, null)
      .order("created_at")
      .then(({ data: rows }) => {
        const list = (rows ?? []) as unknown as OpenStartup[];
        setStartups(list);
        setTarget((t) => t || list[0]?.id || "");
      });
  }, [child]);

  const words = board.data.answers.filter((a) => a.trim());
  const chosenName = data.chosen !== null ? (data.names[data.chosen] ?? "").trim() : "";
  const current = startups.find((s) => s.id === target);

  async function rename() {
    if (!target || chosenName.length < 2) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await renameStartup({ data: { startupId: target, name: chosenName } });
      if (res.ok) {
        setStartups((l) => l.map((s) => (s.id === target ? { ...s, name: chosenName } : s)));
        setMsg({ ok: true, text: `🎉 Η εταιρεία σου λέγεται τώρα «${chosenName}».` });
      } else {
        setMsg({
          ok: false,
          text:
            res.reason === "bad_words"
              ? "Αυτό το όνομα δεν επιτρέπεται. Διάλεξε άλλο."
              : res.reason === "closed"
                ? "Η εταιρεία έχει κλείσει."
                : "Δεν άλλαξε το όνομα. Δοκίμασε ξανά.",
        });
      }
    } catch {
      setMsg({ ok: false, text: "Δεν άλλαξε το όνομα. Δοκίμασε ξανά." });
    }
    setBusy(false);
  }

  return (
    <div className="rounded-3xl bg-[#fff3e0] p-4 sm:p-6">
      <p className="text-center text-2xl font-black text-[#c4631f] sm:text-3xl">🏷️ Βρες το όνομα</p>
      <p className="mx-auto mt-2 max-w-2xl text-center text-sm text-[#4a3530]">
        Ένα καλό όνομα μένει εύκολα στη μνήμη, λέγεται εύκολα και δείχνει κάτι από αυτό που κάνεις. Γράψε 3 ιδέες, έλεγξέ τες και διάλεξε μία.
      </p>

      {words.length > 0 && (
        <div className="mt-4 rounded-2xl bg-white/70 p-3 text-sm">
          <p className="font-bold text-[#4a3530]">Οι λέξεις από το Branding Board σου:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {words.map((w, i) => (
              <span key={i} className="rounded-md px-2 py-1 text-[#1f3b6e] shadow-sm" style={{ background: STICKIES[board.data.answers.indexOf(w)]?.bg ?? "#fff3a8" }}>
                {w}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {data.names.map((n, i) => {
          const score = data.checks[i]!.filter(Boolean).length;
          const isChosen = data.chosen === i;
          return (
            <div key={i} className={`rounded-2xl bg-white p-3 shadow-sm ${isChosen ? "ring-4 ring-[#f08a4b]" : "ring-1 ring-border"}`}>
              <p className="text-xs font-black uppercase tracking-wider text-muted-foreground">Ιδέα {i + 1}</p>
              <input
                value={n}
                onChange={(e) => setData((d) => ({ ...d, names: d.names.map((x, k) => (k === i ? e.target.value.slice(0, 40) : x)) }))}
                placeholder={["π.χ. Γλυκό Κουτί", "π.χ. CupCake Party", "π.χ. Μέντα και ροζ"][i]}
                className="mt-1 w-full border-b-2 border-[#f3c9a8] bg-transparent pb-1 text-lg font-black text-[#4a3530] outline-none placeholder:font-normal placeholder:opacity-40"
              />
              <div className="mt-2 space-y-1">
                {NAME_CHECKS.map((c, k) => (
                  <label key={c} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={data.checks[i]![k]!}
                      onChange={(e) =>
                        setData((d) => ({
                          ...d,
                          checks: d.checks.map((row, r) => (r === i ? row.map((v, q) => (q === k ? e.target.checked : v)) : row)),
                        }))
                      }
                    />
                    {c}
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs font-bold text-muted-foreground">{"⭐".repeat(score) || "—"} {score}/3</p>
              <button
                disabled={n.trim().length < 2}
                onClick={() => setData((d) => ({ ...d, chosen: i }))}
                className={`no-print mt-2 w-full rounded-full px-3 py-2 text-sm font-black disabled:opacity-40 ${isChosen ? "bg-[#f08a4b] text-white" : "bg-[#ffe0c7] text-[#c4631f]"}`}
              >
                {isChosen ? "✅ Αυτό διάλεξα" : "Διαλέγω αυτό"}
              </button>
            </div>
          );
        })}
      </div>

      {chosenName && (
        <div className="no-print mt-5 rounded-2xl bg-[oklch(0.96_0.03_173)] p-4 text-sm">
          <p className="font-black">🚀 Δώσε το όνομα στη startup σου</p>
          {!child ? (
            <p className="mt-1 text-muted-foreground">Το όνομα αλλάζει από τον λογαριασμό του παιδιού.</p>
          ) : startups.length === 0 ? (
            <p className="mt-1 text-muted-foreground">
              Δεν έχεις ακόμη startup. Όταν τη φτιάξεις στο{" "}
              <Link to="/build" className="font-bold underline">
                «Φτιάξε τη startup σου»
              </Link>
              , γράψε το όνομα «{chosenName}».
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {startups.length > 1 && (
                <select value={target} onChange={(e) => setTarget(e.target.value)} className="rounded-full border bg-background px-4 py-2 font-bold">
                  {startups.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.emoji} {s.name}
                    </option>
                  ))}
                </select>
              )}
              {current && current.name === chosenName ? (
                <span className="font-bold text-green-700">✅ Η startup σου έχει ήδη αυτό το όνομα.</span>
              ) : (
                <button
                  onClick={rename}
                  disabled={busy}
                  className="rounded-full bg-[oklch(0.55_0.17_173)] px-5 py-2 font-black text-white disabled:opacity-50"
                >
                  {busy ? "…" : `Άλλαξε το όνομα από «${current?.name ?? ""}» σε «${chosenName}»`}
                </button>
              )}
            </div>
          )}
          {msg && <p className={`mt-2 font-bold ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>}
        </div>
      )}

      <p className="no-print mt-4 text-sm font-bold text-[#4a3530]">👉 Επόμενο βήμα: «🎯 AIDA», το μήνυμα της διαφήμισής σου.</p>
      <div className="no-print">
        <SaveNote signedIn={signedIn} saved={saved} />
      </div>
    </div>
  );
}

// ── Logo and ad: a drawing board each ───────────────────────────────────────

type Pic = { png: string | null };
const parsePic = (raw: unknown): Pic => ({ png: img((raw as Pic | null)?.png) });
const EMPTY_PIC: Pic = { png: null };
// One row in the account holds up to about 900 kB.
const TOO_BIG = "Η ζωγραφιά είναι πολύ μεγάλη για να αποθηκευτεί. Δοκίμασε με λιγότερο γέμισμα.";

type MyStartup = { id: string; name: string; emoji: string; logo_url: string | null; ad_url: string | null };

const ART = {
  logo: {
    title: "🎨 Το λογότυπό μου",
    intro: "Σχεδίασε το σήμα της επιχείρησής σου: λίγα χρώματα, ένα σχήμα ή ένα γράμμα και το όνομα, αν χωράει. Ένα καλό λογότυπο το θυμάσαι με μια ματιά.",
    width: 600,
    height: 600,
    put: "Το λογότυπο θα φαίνεται στη θέση του emoji της startup σου, για όλους.",
    done: "Το λογότυπο μπήκε",
  },
  ad: {
    title: "📣 Η διαφήμισή μου",
    intro: "Φτιάξε μια αφίσα για το προϊόν σου: τι είναι, γιατί να το πάρει κάποιος, πόσο κοστίζει και πού θα το βρει. Χωρίς τηλέφωνα και διευθύνσεις.",
    width: 600,
    height: 800,
    put: "Η διαφήμιση θα φαίνεται στη σελίδα της startup σου, για όλους.",
    done: "Η διαφήμιση μπήκε",
  },
} as const;

// One drawing board: the logo, or the ad (which can take the logo as a stamp).
function ArtPart({ kind }: { kind: "logo" | "ad" }) {
  const art = useLessonWork<Pic>(kind, EMPTY_PIC, parsePic);
  const logo = useLessonWork<Pic>("logo", EMPTY_PIC, parsePic);
  const aida = useLessonWork<Aida>("aida", EMPTY_AIDA, parseAida);
  const a = ART[kind];
  const { child } = useChild();
  const [startups, setStartups] = useState<MyStartup[]>([]);
  const [target, setTarget] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!child) return;
    supabase
      .from("startups")
      .select("id, name, emoji, logo_url, ad_url")
      .eq("child_id" as never, child.id as never)
      .is("bankrupt_at" as never, null)
      .order("created_at")
      .then(({ data }) => {
        const list = (data ?? []) as unknown as MyStartup[];
        setStartups(list);
        setTarget((t) => t || list[0]?.id || "");
      });
  }, [child]);

  const save = async (png: string) => {
    if (png.length > 880000) return TOO_BIG;
    art.setData({ png });
    return null;
  };

  async function putOnStartup() {
    if (!target || !art.data.png) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await saveStartupArt({ data: { startupId: target, kind, png: art.data.png } });
      if (!res.ok) throw new Error(res.reason === "bad_file" ? TOO_BIG : "Δεν μπήκε στη startup. Δοκίμασε ξανά.");
      const name = startups.find((s) => s.id === target)?.name ?? "";
      setMsg({ ok: true, text: `Έτοιμο! ${a.done} στη startup «${name}».` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Δεν μπήκε στη startup. Δοκίμασε ξανά." });
    } finally {
      setBusy(false);
    }
  }

  // The board starts from the saved drawing once, and is not redrawn after
  // each save (its texts are still movable on top).
  const [start, setStart] = useState<{ png: string | null } | null>(null);
  useEffect(() => {
    if (!start && art.ready) setStart({ png: art.data.png });
  }, [start, art.ready, art.data.png]);

  const hasAida = kind === "ad" && aidaFilled(aida.data) > 0;

  return (
    <div className="mx-auto max-w-2xl">
      {hasAida && (
        <div className="no-print mb-4 rounded-2xl bg-[#fde9d9] p-4 text-sm text-[#1f3b6e]">
          <p className="font-black">🎯 Το AIDA σου, για να το βάλεις στην αφίσα</p>
          <ul className="mt-2 space-y-1">
            {AIDA_STEPS.filter((s) => aida.data[s.key].trim()).map((s) => (
              <li key={s.key}>
                <b>
                  {s.letter} · {s.greek}:
                </b>{" "}
                {aida.data[s.key]}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs">Γράψε τα με το εργαλείο κειμένου: το σύνθημα μεγάλο επάνω και τη Δράση κάτω, να φαίνεται.</p>
        </div>
      )}
      {!start ? (
        <p className="py-10 text-center text-muted-foreground">Φορτώνει…</p>
      ) : (
        <StartupDrawing
          imageUrl={start.png}
          width={a.width}
          height={a.height}
          title={a.title}
          intro={a.intro}
          onSavePng={save}
          onSaved={() => undefined}
          onClose={() => undefined}
          showClose={false}
          stamp={kind === "ad" && logo.data.png ? { src: logo.data.png, label: "Βάλε το λογότυπό μου στη διαφήμιση" } : null}
        />
      )}
      <SaveNote signedIn={art.signedIn} saved={art.saved} />
      <p className="mt-1 text-center text-xs text-muted-foreground">Πάτα «💾 Αποθήκευση» κάτω από τον πίνακα για να κρατήσεις τη ζωγραφιά σου.</p>

      <div className="no-print mt-5 rounded-2xl bg-[oklch(0.96_0.03_173)] p-4">
        <p className="font-black">🚀 Βάλ' το στη startup σου</p>
        {!child ? (
          <p className="mt-1 text-sm text-muted-foreground">Μπαίνει σε startup από τον λογαριασμό του παιδιού.</p>
        ) : startups.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">
            Δεν έχεις ακόμη startup. Το σχέδιό σου μένει εδώ.{" "}
            <Link to="/build" className="font-bold underline">
              Φτιάξε τη startup σου
            </Link>{" "}
            και μετά θα το βάλεις με ένα κουμπί.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted-foreground">{a.put}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {startups.length > 1 && (
                <select value={target} onChange={(e) => setTarget(e.target.value)} className="rounded-full border bg-background px-4 py-2 text-sm font-bold">
                  {startups.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.emoji} {s.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                onClick={putOnStartup}
                disabled={busy || !art.data.png || !target}
                className="rounded-full bg-[oklch(0.55_0.17_173)] px-5 py-2.5 text-sm font-black text-white disabled:opacity-50"
              >
                {busy ? "…" : startups.length === 1 ? `Βάλ' το στη «${startups[0].name}»` : "Βάλ' το στη startup"}
              </button>
              {target && (
                <Link to="/startups/$id" params={{ id: target }} className="text-sm font-bold underline">
                  Δες τη startup →
                </Link>
              )}
            </div>
            {!art.data.png && <p className="mt-2 text-xs text-muted-foreground">Πρώτα σχεδίασε και αποθήκευσε.</p>}
            {msg && <p className={`mt-2 text-sm font-bold ${msg.ok ? "text-[oklch(0.45_0.14_160)]" : "text-red-600"}`}>{msg.text}</p>}
          </>
        )}
      </div>
    </div>
  );
}

// ── Advertising plan ────────────────────────────────────────────────────────

type AdPlan = { where: string[]; message: string; buy: string[]; ideas: string };
const WHERE = ["Instagram ή TikTok", "Αφίσα στο σχολείο", "Φυλλάδια", "Από στόμα σε στόμα", "Πάγκος σε bazaar", "Φίλοι και οικογένεια", "Ιστοσελίδα"];
const BUY = ["Από κοντά, στο χέρι", "Με παραγγελία από το κινητό", "Σε πάγκο ή εκδήλωση", "Online"];
const pick = (v: unknown, from: string[]) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && from.includes(x)) : []);
const parseAdPlan = (raw: unknown): AdPlan => {
  const d = (raw ?? {}) as Partial<AdPlan>;
  return { where: pick(d.where, WHERE), message: str(d.message, 200), buy: pick(d.buy, BUY), ideas: str(d.ideas, 1500) };
};
const EMPTY_ADPLAN = parseAdPlan({});

function Chips({ all, chosen, onToggle }: { all: string[]; chosen: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {all.map((v) => (
        <button
          key={v}
          onClick={() => onToggle(v)}
          className={`rounded-full border-2 px-3 py-1.5 text-sm ${chosen.includes(v) ? "border-[#c4607e] bg-[#c4607e] font-bold text-white" : "border-[#c4607e]/40 bg-white text-[#1f3b6e]"}`}
        >
          {v}
        </button>
      ))}
    </div>
  );
}

function AdPlanPart() {
  const { data, setData, signedIn, saved } = useLessonWork<AdPlan>("adplan", EMPTY_ADPLAN, parseAdPlan);
  const toggle = (k: "where" | "buy") => (v: string) =>
    setData((d) => ({ ...d, [k]: d[k].includes(v) ? d[k].filter((x) => x !== v) : [...d[k], v] }));
  return (
    <div className="rounded-3xl bg-[#bfeaea] p-4 sm:p-6">
      <p className="text-center text-3xl font-black text-[#c4607e] sm:text-4xl">Το σχέδιο της διαφήμισης</p>
      <p className="mt-3 text-sm leading-relaxed text-[#1f3b6e]">
        Δεν έχει νόημα να προσφέρεις ένα καταπληκτικό προϊόν ή μια υπηρεσία, αν οι άνθρωποι δεν το γνωρίζουν! Πώς μπορείς να ενημερώσεις το κοινό σου
        για την επιχείρησή σου και πώς μπορούν να αγοράσουν από εσένα; Κατέγραψε τις ιδέες σου εδώ:
      </p>
      <div className="mt-4 space-y-4 rounded-2xl bg-[#f0fafa] p-4">
        <div>
          <p className="font-black text-[#1f3b6e]">📍 Πού θα σε δουν οι πελάτες σου;</p>
          <Chips all={WHERE} chosen={data.where} onToggle={toggle("where")} />
        </div>
        <label className="block">
          <span className="font-black text-[#1f3b6e]">💬 Τι θα τους πεις; Το μήνυμά σου σε μία πρόταση</span>
          <input
            value={data.message}
            onChange={(e) => setData((d) => ({ ...d, message: e.target.value.slice(0, 200) }))}
            placeholder="π.χ. Σπιτικά cupcakes με αληθινό βούτυρο, φρέσκα κάθε Παρασκευή!"
            className="mt-2 w-full rounded-xl border bg-white p-3 outline-none placeholder:opacity-50"
          />
        </label>
        <div>
          <p className="font-black text-[#1f3b6e]">🛍️ Πώς θα αγοράσουν από εσένα;</p>
          <Chips all={BUY} chosen={data.buy} onToggle={toggle("buy")} />
        </div>
        <label className="block">
          <span className="font-black text-[#1f3b6e]">📝 Οι ιδέες μου</span>
          <textarea
            value={data.ideas}
            onChange={(e) => setData((d) => ({ ...d, ideas: e.target.value.slice(0, 1500) }))}
            rows={8}
            placeholder="Γράψε ό,τι σκέφτεσαι: ένα σλόγκαν, μια προσφορά για τους πρώτους πελάτες, ένα βίντεο που θα έκανες…"
            className="mt-2 w-full resize-y rounded-xl border bg-white p-3 outline-none placeholder:opacity-50"
          />
        </label>
      </div>
      <div className="no-print">
        <SaveNote signedIn={signedIn} saved={saved} />
      </div>
    </div>
  );
}

// ── AIDA ────────────────────────────────────────────────────────────────────

const AIDA_COLORS = ["#f2709c", "#f08a1c", "#7c4dff", "#1f9d6b"];

function AidaPart() {
  const { data, setData, signedIn, saved } = useLessonWork<Aida>("aida", EMPTY_AIDA, parseAida);
  const filled = aidaFilled(data);
  return (
    <div className="rounded-3xl bg-[#fde9d9] p-4 sm:p-6">
      <p className="text-center text-3xl font-black text-[#c4607e] sm:text-4xl">Η διαφήμισή μου με AIDA</p>
      <p className="mt-3 text-sm leading-relaxed text-[#1f3b6e]">
        Γράψε τα τέσσερα βήματα για τη δική σου επιχείρηση. Όταν τα συμπληρώσεις, θα τα βρεις έτοιμα στη διαφήμιση της εταιρείας σου, στο
        «Το επιχειρηματικό μου σχέδιο» → «📣 Διαφήμιση».
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {AIDA_STEPS.map((s, i) => (
          <label key={s.key} className="block rounded-2xl bg-white p-4">
            <span className="flex items-center gap-3">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl font-black text-white"
                style={{ background: AIDA_COLORS[i] }}
              >
                {s.letter}
              </span>
              <span>
                <span className="block font-black text-[#1f3b6e]">
                  {s.greek} <span className="font-bold text-muted-foreground">({s.name})</span>
                </span>
                <span className="block text-xs text-[#1f3b6e]/80">{s.hint}</span>
              </span>
            </span>
            <textarea
              value={data[s.key]}
              onChange={(e) => setData((d) => ({ ...d, [s.key]: e.target.value.slice(0, s.max) }))}
              rows={2}
              placeholder={s.example}
              className="mt-3 w-full resize-none rounded-xl border p-3 text-sm outline-none placeholder:opacity-50"
            />
            <span className="block text-right text-xs text-muted-foreground">
              {data[s.key].length}/{s.max}
            </span>
          </label>
        ))}
      </div>

      {filled > 0 && (
        <div className="mt-4 rounded-2xl bg-white p-5 text-center">
          <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Έτσι θα διαβάζεται η διαφήμισή σου</p>
          {data.attention.trim() && <p className="mt-3 text-2xl font-black text-[#1f3b6e]">{data.attention}</p>}
          {(data.interest.trim() || data.desire.trim()) && (
            <p className="mt-2 text-sm text-[#1f3b6e]">{[data.interest.trim(), data.desire.trim()].filter(Boolean).join(" ")}</p>
          )}
          {data.action.trim() && (
            <p className="mx-auto mt-3 inline-block rounded-full bg-[#c4607e] px-5 py-2 text-sm font-black text-white">{data.action}</p>
          )}
          <p className="mt-3 text-sm font-bold text-[#1f3b6e]">
            {filled === 4 ? "✅ Έτοιμο! Και τα τέσσερα βήματα είναι στη θέση τους." : `Συμπλήρωσες ${filled} από 4 βήματα.`}
          </p>
        </div>
      )}
      <p className="no-print mt-4 text-sm font-bold text-[#1f3b6e]">👉 Επόμενο βήμα: «🎨 Λογότυπο», με το όνομα και τα χρώματά σου.</p>
      <div className="no-print">
        <SaveNote signedIn={signedIn} saved={saved} />
      </div>
    </div>
  );
}

// ── Advertising examples ────────────────────────────────────────────────────

type Example = { business: string; where: string; liked: string; idea: string };
type Examples = { items: Example[]; notes: string };
const EX = 4;
const parseExamples = (raw: unknown): Examples => {
  const d = (raw ?? {}) as Partial<Examples>;
  return {
    items: Array.from({ length: EX }, (_, i) => {
      const e = Array.isArray(d.items) ? d.items[i] : null;
      return { business: str(e?.business, 60), where: str(e?.where, 60), liked: str(e?.liked, 160), idea: str(e?.idea, 160) };
    }),
    notes: str(d.notes, 1500),
  };
};
const EMPTY_EXAMPLES = parseExamples({});

function ExamplesPart() {
  const { data, setData, signedIn, saved } = useLessonWork<Examples>("adexamples", EMPTY_EXAMPLES, parseExamples);
  const setItem = (i: number, k: keyof Example, v: string) =>
    setData((d) => ({ ...d, items: d.items.map((e, j) => (j === i ? { ...e, [k]: v } : e)) }));
  const field = "w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none placeholder:opacity-50";
  return (
    <div className="rounded-3xl bg-[#dcd6fb] p-4 sm:p-6">
      <p className="text-center text-3xl font-black text-[#c4607e] sm:text-4xl">Παραδείγματα διαφήμισης</p>
      <p className="mt-3 text-sm leading-relaxed text-[#1f3b6e]">
        Ερεύνησε πώς άλλες επιχειρήσεις διαφημίζουν παρόμοια προϊόντα ή υπηρεσίες. Κράτησε σημειώσεις και ανάπτυξε κάποιες ιδέες εδώ.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {data.items.map((e, i) => (
          <div key={i} className="space-y-2 rounded-2xl bg-[#f7f5ff] p-4">
            <p className="text-sm font-black text-[#6b5bb8]">Παράδειγμα {i + 1}</p>
            <input value={e.business} onChange={(v) => setItem(i, "business", v.target.value.slice(0, 60))} placeholder="Ποια επιχείρηση;" className={field} />
            <input value={e.where} onChange={(v) => setItem(i, "where", v.target.value.slice(0, 60))} placeholder="Πού διαφημίζεται; (π.χ. Instagram, αφίσα)" className={field} />
            <input value={e.liked} onChange={(v) => setItem(i, "liked", v.target.value.slice(0, 160))} placeholder="Τι μου άρεσε;" className={field} />
            <input value={e.idea} onChange={(v) => setItem(i, "idea", v.target.value.slice(0, 160))} placeholder="Τι ιδέα παίρνω για τη δική μου διαφήμιση;" className={field} />
          </div>
        ))}
      </div>
      <label className="mt-3 block rounded-2xl bg-[#f7f5ff] p-4">
        <span className="text-sm font-black text-[#6b5bb8]">Σημειώσεις</span>
        <textarea
          value={data.notes}
          onChange={(v) => setData((d) => ({ ...d, notes: v.target.value.slice(0, 1500) }))}
          rows={5}
          className="mt-2 w-full resize-y rounded-lg border bg-white p-3 text-sm outline-none"
        />
      </label>
      <div className="no-print">
        <SaveNote signedIn={signedIn} saved={saved} />
      </div>
    </div>
  );
}

// ── The workshop ────────────────────────────────────────────────────────────

// In the order a founder works: the idea, the name, the message, the logo,
// other businesses' ads for ideas, and last their own ad.
const TABS = [
  ["board", "📌 Branding Board"],
  ["name", "🏷️ Βρες το όνομα"],
  ["aida", "🎯 AIDA"],
  ["logo", "🎨 Λογότυπο"],
  ["examples", "🔍 Παραδείγματα"],
  ["ad", "📣 Διαφήμιση"],
] as const;
type Tab = (typeof TABS)[number][0];

export function BrandingWorkshop() {
  const [tab, setTab] = useState<Tab>("board");
  return (
    <div id="branding-print" className="rounded-3xl bg-card p-4 shadow-sm ring-1 ring-border sm:p-6">
      <style>{`@media print {
  @page { size: A4; margin: 10mm; }
  body * { visibility: hidden !important; }
  #branding-print, #branding-print * { visibility: visible !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  #branding-print { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none !important; }
  #branding-print .no-print { display: none !important; }
}`}</style>
      <p className="text-center text-sm font-black uppercase tracking-widest text-[#c4607e]">Εργαστήριο · Marketing και branding</p>
      <div className="no-print mx-auto mt-4 grid max-w-5xl grid-cols-2 gap-1 rounded-2xl bg-muted p-1 sm:grid-cols-3 lg:grid-cols-6">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`rounded-xl px-2 py-2.5 text-sm font-black ${tab === id ? "bg-card shadow-sm" : "text-muted-foreground"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-5">
        {tab === "board" && <BrandingBoardPart />}
        {tab === "name" && <NamePart />}
        {tab === "aida" && <AidaPart />}
        {tab === "logo" && <ArtPart kind="logo" />}
        {tab === "examples" && <ExamplesPart />}
        {tab === "ad" && (
          <div className="space-y-6">
            <ArtPart kind="ad" />
            <AdPlanPart />
          </div>
        )}
      </div>
      <div className="no-print mt-5 flex justify-center">
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full border-2 border-[#c4788a] px-5 py-2.5 text-sm font-black text-[#a85a6e] hover:bg-[#fce8ee]"
        >
          <Printer size={16} /> Εκτύπωση σε χρώμα
        </button>
      </div>
      <p className="mt-4 text-right text-xs font-bold text-[#c4788a]">Kids in Business · kidsinbusiness.gr</p>
    </div>
  );
}
