import { Glyph } from "@/components/glyph";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BOOK_BUY_URL } from "@/lib/book";
import { BrightlyNav } from "@/components/brightly-nav";

// "Who we are / your child's data": the short, plain page for parents and
// schools. Trust was the first reason parents gave for saying no, so every
// promise here must stay true; the full legal text is /privacy. Partner
// schools are not named here without their written permission.

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "Ποιοι είμαστε και τα δεδομένα του παιδιού σου – Kids in Business" },
      {
        name: "description",
        content: "Ποιοι φτιάχνουμε το Kids in Business Buddy και τι κάνουμε με τα δεδομένα του παιδιού σου: χωρίς διαφημίσεις, δεδομένα στην ΕΕ, διαγραφή με ένα κλικ.",
      },
    ],
  }),
  component: AboutPage,
});

const CONTACT_EMAIL = "info@kidsinbusiness.gr";

const PROMISES = [
  { icon: "🚫", title: "Χωρίς διαφημίσεις", text: "Δεν υπάρχουν διαφημίσεις ούτε εργαλεία παρακολούθησης για διαφημίσεις. Δεν πουλάμε και δε δίνουμε δεδομένα σε κανέναν." },
  { icon: "🇪🇺", title: "Δεδομένα στην Ευρωπαϊκή Ένωση", text: "Η βάση δεδομένων βρίσκεται σε κέντρο δεδομένων στην Ιρλανδία." },
  { icon: "🤏", title: "Όσο λιγότερα γίνεται", text: "Για τον μαθητή κρατάμε ένα όνομα ή ψευδώνυμο, ένα εικονίδιο, ένα όνομα χρήστη και την πρόοδό του. Δε ζητάμε email, τηλέφωνο ή φωτογραφία του." },
  { icon: "👨‍👩‍👧", title: "Ο γονιός αποφασίζει", text: "Για κάθε παιδί κάτω των 15 ετών υπάρχει συγκατάθεση γονιού ή κηδεμόνα. Ο γονιός βλέπει την πρόοδο του παιδιού από τον δικό του λογαριασμό." },
  { icon: "🗑️", title: "Διαγραφή με ένα κλικ", text: "Από τον πίνακα του γονιού διαγράφεις τον λογαριασμό σου και των παιδιών σου. Τα δεδομένα σβήνονται αμέσως και οριστικά." },
  { icon: "🪙", title: "Μόνο εικονικά χρήματα", text: "Τα KidsCoins και οι επενδύσεις είναι εικονικά. Η εφαρμογή δε μετακινεί πραγματικά χρήματα και δε ζητά τραπεζικά στοιχεία του παιδιού." },
  { icon: "🤖", title: "Ασφαλής βοηθός", text: "Ο Buddy μιλά μόνο για χρήματα και επιχειρηματικότητα. Στο σύστημα τεχνητής νοημοσύνης στέλνεται μόνο το κείμενο της ερώτησης, χωρίς όνομα ή email." },
  { icon: "🏫", title: "Ίδιοι κανόνες στο σχολείο", text: "Ο εκπαιδευτικός βλέπει μόνο τους μαθητές των τάξεών του. Τα παιδιά δεν μπορούν να στείλουν ελεύθερα μηνύματα το ένα στο άλλο." },
];

function AboutPage() {
  return (
    <main className="min-h-screen bg-[#FFF8EC]">
      <section className="bg-[#160B2E] px-6 pb-14 pt-5 text-primary-foreground lg:px-16">
        <div className="mx-auto max-w-[1440px]">
          <BrightlyNav />
          <div className="mx-auto max-w-3xl pt-14">
            <h1 className="text-4xl font-black sm:text-5xl">Ποιοι είμαστε</h1>
            <p className="mt-4 text-lg leading-relaxed opacity-95">
              …και τι κάνουμε με τα δεδομένα του παιδιού σου, με απλά λόγια.
            </p>
          </div>
        </div>
      </section>

      <article className="mx-auto max-w-3xl space-y-12 px-6 py-12">
        <section className="space-y-4 text-[15px] leading-relaxed text-muted-foreground">
          <h2 className="text-2xl font-black text-foreground">Το Kids in Business</h2>
          <p>
            Το Kids in Business ξεκίνησε στη Ρόδο από τη <b className="text-foreground">Σταυρούλα Αρνιθενού</b>, μαθηματικό (MSc) και
            συγγραφέα του βιβλίου «Μικροί Επενδυτές, Μεγάλο Μέλλον». Στόχος μας είναι τα παιδιά να μάθουν να διαχειρίζονται χρήματα και
            να σκέφτονται σαν επιχειρηματίες, με παιχνίδι και χωρίς πραγματικό ρίσκο.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
              <div className="flex items-center justify-between gap-2">
                <p className="text-2xl"><Glyph e="📖" /></p>
                <span className="rounded-full bg-[#DFF5E1] px-3 py-1 text-xs font-black text-[#1E6B2E]">Διαθέσιμο τώρα</span>
              </div>
              <p className="mt-2 font-black text-foreground">Το βιβλίο «Μικροί Επενδυτές, Μεγάλο Μέλλον»</p>
              <p className="mt-1 text-sm">
                Κυκλοφόρησε! Για παιδιά 7–12 ετών (δημοτικό), με τις ψηφιακές δραστηριότητές του στο{" "}
                <a href="https://app.kidsinbusiness.gr" target="_blank" rel="noopener noreferrer" className="font-bold text-foreground underline">
                  app.kidsinbusiness.gr
                </a>
                .
              </p>
              <a href={BOOK_BUY_URL} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-bold text-primary underline">
                Αγόρασε το βιβλίο
              </a>
            </div>
            <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
              <p className="text-2xl"><Glyph e="🤖" /></p>
              <p className="mt-2 font-black text-foreground">Το Buddy</p>
              <p className="mt-1 text-sm">Για μαθητές 12–17 ετών (γυμνάσιο και λύκειο): 14 μαθήματα, εικονικό πορτοφόλι, επενδύσεις και η δική τους startup.</p>
            </div>
          </div>
          <p>
            Τη σχολική χρονιά 2026–27 το Buddy δοκιμάζεται σε σχολικές τάξεις. Οι μαθητές κάνουν το ίδιο τεστ γνώσεων πριν και μετά τα
            μαθήματα, για να μετρήσουμε τι έμαθαν πραγματικά.
          </p>
        </section>

        <section className="space-y-5">
          <h2 className="text-2xl font-black">Τα δεδομένα του παιδιού σου</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {PROMISES.map((p) => (
              <div key={p.title} className="flex gap-3 rounded-2xl bg-card p-5 ring-1 ring-border">
                <span className="text-2xl"><Glyph e={p.icon} /></span>
                <div>
                  <p className="font-black">{p.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            Όλες οι λεπτομέρειες βρίσκονται στην{" "}
            <Link to="/privacy" className="font-bold text-foreground underline">Πολιτική Απορρήτου</Link>. Υπάρχει και{" "}
            <Link to="/privacy-kids" className="font-bold text-foreground underline">εκδοχή για παιδιά</Link>, για να τη διαβάσετε μαζί.
          </p>
        </section>

        <section className="rounded-2xl bg-[#EFE7FF] p-6 text-[15px] leading-relaxed">
          <h2 className="text-xl font-black">Ερωτήσεις;</h2>
          <p className="mt-2">
            Γράψε μας στο <span className="select-all font-bold">{CONTACT_EMAIL}</span>. Σου απαντά η ίδια η ομάδα, όχι κάποιο αυτόματο σύστημα.
          </p>
        </section>
      </article>

      <footer className="px-6 pb-10 text-center text-sm text-muted-foreground">
        © 2026 Kids in Business ·{" "}
        <Link to="/privacy" className="font-bold underline">Πολιτική Απορρήτου</Link> ·{" "}
        <Link to="/terms" className="font-bold underline">Όροι Χρήσης</Link>
      </footer>
    </main>
  );
}
