import { createFileRoute, Link } from "@tanstack/react-router";
import { BrightlyNav } from "@/components/brightly-nav";

// The privacy policy for children: the same facts as /privacy, in short,
// simple words, addressed to the child (GDPR art. 12: information for
// children in clear and plain language). Keep it in step with /privacy.

export const Route = createFileRoute("/privacy-kids")({
  head: () => ({
    meta: [
      { title: "Τα στοιχεία σου – Kids in Business" },
      { name: "description", content: "Τι ξέρει η εφαρμογή Kids in Business για σένα, ποιος το βλέπει και τι μπορείς να κάνεις." },
    ],
  }),
  component: KidsPrivacyPage,
});

const CONTACT_EMAIL = "kidsinbusinessgr@gmail.com";

function Card({ emoji, title, children }: { emoji: string; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="flex items-center gap-3 text-xl font-black">
        <span className="text-3xl">{emoji}</span> {title}
      </h2>
      <div className="mt-3 space-y-2 text-[16px] leading-relaxed">{children}</div>
    </section>
  );
}

function KidsPrivacyPage() {
  return (
    <main className="min-h-screen bg-[#FFF8EC]">
      <section className="bg-[#160B2E] px-6 pb-14 pt-5 text-primary-foreground lg:px-16">
        <div className="mx-auto max-w-[1440px]">
          <BrightlyNav />
          <div className="mx-auto max-w-3xl pt-14">
            <p className="text-5xl">🔒</p>
            <h1 className="mt-3 text-4xl font-black sm:text-5xl">Τα στοιχεία σου</h1>
            <p className="mt-4 text-lg opacity-95">Η πολιτική απορρήτου, γραμμένη για σένα.</p>
          </div>
        </div>
      </section>

      <article className="mx-auto max-w-3xl space-y-5 px-6 py-12">
        <p className="rounded-2xl bg-[#EFE7FF] p-5 text-[16px] leading-relaxed">
          Εδώ σου εξηγούμε με απλά λόγια τι ξέρει η εφαρμογή για σένα, ποιος το βλέπει και τι μπορείς να κάνεις. Αν κάτι δεν καταλαβαίνεις,
          ρώτα τον γονιό ή τον εκπαιδευτικό σου.
        </p>

        <Card emoji="🙋" title="Τι ξέρουμε για σένα">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Το μικρό σου όνομα (ή ένα ψευδώνυμο) και το εικονίδιό σου.</li>
            <li>Το όνομα χρήστη σου και τον κωδικό σου. Τον κωδικό τον κρατάμε κρυπτογραφημένο: δεν τον βλέπει κανείς, ούτε εμείς.</li>
            <li>
              Τι κάνεις στην εφαρμογή: τα KidsCoins σου, τους στόχους σου, τα μαθήματα και το XP, τις επενδύσεις σου και τη startup σου.
            </li>
            <li>Τις απαντήσεις και το σκορ σου στο τεστ γνώσεων, πριν και μετά τα μαθήματα. Δεν είναι βαθμός.</li>
            <li>Ό,τι γράφεις και ζωγραφίζεις στα εργαστήρια των μαθημάτων.</li>
            <li>Αν τα χρησιμοποιείς, το χαρτζιλίκι σου και όσα σημειώνεις για τα έσοδα και τα έξοδά σου.</li>
          </ul>
        </Card>

        <Card emoji="🚫" title="Τι δε σου ζητάμε ποτέ">
          <p>Τη διεύθυνσή σου, το τηλέφωνό σου, πού βρίσκεσαι ή στοιχεία τράπεζας. Αν μαθαίνεις στο σχολείο, δε ζητάμε ούτε το email σου.</p>
        </Card>

        <Card emoji="👀" title="Ποιος βλέπει τι">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <b>Εσύ και ο γονιός σου</b> βλέπετε το πορτοφόλι, τους στόχους, τα μαθήματα και το χαρτζιλίκι σου.
            </li>
            <li>
              <b>Ο εκπαιδευτικός σου</b>, αν μπήκες με την τάξη σου, βλέπει την πρόοδό σου: XP, μαθήματα, τεστ γνώσεων, στόχους και
              startup.
            </li>
            <li>
              <b>Όλοι όσοι συνδέονται στην εφαρμογή</b> βλέπουν τη startup σου: το όνομα, την ιδέα, τη ζωγραφιά, το λογότυπο, τη διαφήμιση
              και το μικρό σου όνομα. Γι' αυτό μη γράφεις εκεί κάτι προσωπικό.
            </li>
          </ul>
          <p>Δεν πουλάμε τα στοιχεία σου σε κανέναν και δε σου δείχνουμε διαφημίσεις.</p>
        </Card>

        <Card emoji="📊" title="Γιατί μετράμε">
          <p>
            Η εφαρμογή είναι ακόμη σε δοκιμή. Μετράμε, για παράδειγμα, πόσα παιδιά κάνουν μαθήματα και πόσο βελτιώνονται στο τεστ, για να
            την κάνουμε καλύτερη. Όταν δείχνουμε τους αριθμούς σε άλλους, δε γράφουμε ποτέ το όνομά σου.
          </p>
        </Card>

        <Card emoji="🤖" title="Ο Buddy">
          <p>
            Ο Buddy είναι ένας βοηθός με τεχνητή νοημοσύνη (AI). Ό,τι του γράφεις πηγαίνει σε μια εταιρεία που βοηθά να απαντηθεί, χωρίς το
            όνομά σου. Δεν κρατάμε τις ερωτήσεις σου.
          </p>
          <p className="font-bold">Μη γράφεις ποτέ στον Buddy το επώνυμο, τη διεύθυνση, το τηλέφωνο ή τον κωδικό σου.</p>
        </Card>

        <Card emoji="🖼️" title="Εικόνες">
          <p>
            Σε κάποια εργαστήρια μπορείς να ανεβάσεις μια εικόνα. Διάλεξε εικόνες με πράγματα, ζώα ή σχέδια. Μην ανεβάζεις φωτογραφίες με
            πρόσωπα, ούτε το δικό σου ούτε των φίλων σου.
          </p>
        </Card>

        <Card emoji="🪙" title="Τα KidsCoins">
          <p>
            Τα KidsCoins και οι μετοχές στην εφαρμογή είναι για εξάσκηση. Δεν είναι πραγματικά χρήματα και η εφαρμογή δε στέλνει πραγματικά
            χρήματα πουθενά. Και η κάρτα Junior έχει φτιαχτά στοιχεία: δε συνδέεται με καμία τράπεζα.
          </p>
        </Card>

        <Card emoji="🛡️" title="Μείνε ασφαλής">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Ο κωδικός σου είναι μυστικός. Μην τον λες σε φίλους.</li>
            <li>Αν ξεχάσεις τον κωδικό, ζήτα από τον γονιό ή τον εκπαιδευτικό σου να σου βάλει νέο.</li>
            <li>Όταν τελειώνεις σε κοινό υπολογιστή, πάτα «Αποσύνδεση».</li>
          </ul>
        </Card>

        <Card emoji="✋" title="Τι μπορείς να ζητήσεις">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Να μάθεις τι ξέρουμε για σένα.</li>
            <li>Να διορθώσουμε κάτι λάθος.</li>
            <li>
              Να σβηστεί ο λογαριασμός σου. Τότε σβήνονται για πάντα όλα: η πρόοδος, τα KidsCoins, η startup και οι εικόνες σου.
            </li>
          </ul>
          <p>
            Για όλα αυτά μίλα με τον γονιό ή τον εκπαιδευτικό σου. Μπορεί και εκείνος να μας γράψει στο{" "}
            <span className="select-all font-bold">{CONTACT_EMAIL}</span>.
          </p>
        </Card>

        <Card emoji="💬" title="Αν κάτι σε ανησυχεί">
          <p>
            Αν δεις κάτι που σε στενοχωρεί ή σε φοβίζει στην εφαρμογή, πες το αμέσως σε έναν ενήλικα που εμπιστεύεσαι. Μπορείς να μας το
            γράψεις και με το κουμπί «💬 Η γνώμη σου».
          </p>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-6 text-sm">
          <Link to="/privacy" className="font-black text-[#5B21D6]">
            Η πλήρης πολιτική απορρήτου, για γονείς →
          </Link>
          <span className="text-muted-foreground">Τελευταία ενημέρωση: 30 Δεκεμβρίου 2026</span>
        </div>
      </article>
    </main>
  );
}
