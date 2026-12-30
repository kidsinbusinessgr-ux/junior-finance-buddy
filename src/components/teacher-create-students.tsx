import { Glyph } from "@/components/glyph";
import { useState } from "react";
import { FileDown, Printer, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createStudents, type CreatedStudent } from "@/lib/classes.functions";

// On /teacher: the teacher makes the accounts of a class and prints a card for
// each student with the username and the password. Before that they declare
// that the school holds the written consent of a parent or guardian for each
// student; a consent form to print and hand out is here too.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function printHtml(title: string, body: string) {
  const w = window.open("", "_blank", "width=820,height=1000");
  if (!w) return;
  w.document.write(`<!doctype html><html lang="el"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
@page{size:A4;margin:14mm}
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#222;margin:0}
h1{font-size:20px;margin:0 0 12px}
p{font-size:14px;line-height:1.55;margin:8px 0}
.line{display:inline-block;min-width:240px;border-bottom:1px solid #444}
.sign{margin-top:36px;display:flex;justify-content:space-between;gap:24px}
.sign div{flex:1;border-top:1px solid #444;padding-top:4px;font-size:12px;text-align:center}
.form{page-break-after:always}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.card{border:2px dashed #9b85c9;border-radius:14px;padding:12px 14px;page-break-inside:avoid}
.card b{font-size:16px}
.k{font-family:ui-monospace,Consolas,monospace;font-size:17px;font-weight:700;color:#4b2fa8}
.small{font-size:11px;color:#666}
</style></head><body>${body}<script>window.onload=function(){window.print()}<\/script></body></html>`);
  w.document.close();
}

// The full consent form in Word (made by scripts/consent-form.cjs).
const CONSENT_DOCX = "/files/synainesi-gonea-kids-in-business.docx";

export function printConsentForm(className: string, school: string | null) {
  const where = school ? ` του σχολείου «${esc(school)}»` : "";
  const one = `<div class="form">
<h1>Συναίνεση γονέα ή κηδεμόνα για τη χρήση της εφαρμογής Kids in Business</h1>
<p>Ο/Η υπογράφων/-ουσα <span class="line"></span>, γονέας ή κηδεμόνας του/της μαθητή/-τριας <span class="line"></span>,
της τάξης «${esc(className)}»${where}, συναινώ να δημιουργήσει ο/η εκπαιδευτικός λογαριασμό για το παιδί μου στην εκπαιδευτική
εφαρμογή Kids in Business (buddy.kidsinbusiness.gr), για τις ανάγκες του μαθήματος.</p>
<p>Ενημερώθηκα ότι για το παιδί μου η εφαρμογή κρατά μόνο το μικρό όνομα και το αρχικό του επωνύμου, ένα όνομα χρήστη, έναν κωδικό,
την πρόοδό του στα μαθήματα και στις δραστηριότητες και τις απαντήσεις του στο τεστ γνώσεων. Η εφαρμογή λειτουργεί πιλοτικά και βγάζει
στατιστικά, που δείχνει σε άλλους μόνο ως συνολικούς αριθμούς, χωρίς ονόματα. Δε ζητά email, διεύθυνση ή τηλέφωνο του παιδιού. Τα KidsCoins της
εφαρμογής είναι εικονικά και δεν αντιστοιχούν σε πραγματικά χρήματα.</p>
<p>Η πολιτική απορρήτου βρίσκεται στη διεύθυνση buddy.kidsinbusiness.gr/privacy. Μπορώ να ανακαλέσω τη συναίνεσή μου όποτε
θέλω, αν ενημερώσω τον/την εκπαιδευτικό. Τότε ο λογαριασμός του παιδιού διαγράφεται.</p>
<div class="sign"><div>Ημερομηνία</div><div>Ονοματεπώνυμο γονέα ή κηδεμόνα</div><div>Υπογραφή</div></div>
<p class="small" style="margin-top:28px">Το έντυπο το φυλάσσει το σχολείο. Δεν το στέλνετε στην εφαρμογή.</p>
</div>`;
  printHtml("Συναίνεση γονέα", one);
}

function printCards(className: string, students: CreatedStudent[]) {
  const cards = students
    .map(
      (s) => `<div class="card"><b>${esc(s.name)}</b><p class="small">Τάξη «${esc(className)}» · buddy.kidsinbusiness.gr → Σύνδεση</p>
<p>Όνομα χρήστη: <span class="k">${esc(s.username)}</span><br>Κωδικός: <span class="k">${esc(s.password)}</span></p>
<p class="small">Κράτα την κάρτα σου και μην τη δείχνεις σε άλλους.</p></div>`,
    )
    .join("");
  printHtml("Κάρτες σύνδεσης", `<h1>Κάρτες σύνδεσης · ${esc(className)}</h1><div class="cards">${cards}</div>`);
}

export function CreateStudents({
  klass,
  school,
  onCreated,
}: {
  klass: { id: string; name: string };
  school: string | null;
  onCreated: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState("");
  const [declared, setDeclared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ created: CreatedStudent[]; failed: { name: string; reason: string }[] } | null>(null);

  const list = names
    .split(/\r?\n/)
    .map((n) => n.trim().replace(/\s+/g, " "))
    .filter((n) => n.length > 0);
  const tooShort = list.filter((n) => n.length < 2 || n.length > 30);

  async function create() {
    setError("");
    if (list.length === 0) return setError("Γράψε τουλάχιστον ένα όνομα, ένα σε κάθε γραμμή.");
    if (list.length > 30) return setError("Έως 30 μαθητές τη φορά.");
    if (tooShort.length) return setError(`Κάθε όνομα θέλει 2 έως 30 χαρακτήρες: ${tooShort.join(", ")}`);
    if (!declared) return setError("Πρώτα τσέκαρε τη δήλωση για τη συναίνεση των γονέων.");
    setBusy(true);
    try {
      const res = await createStudents({ data: { classId: klass.id, names: list, schoolConsent: true } });
      if (!res.ok) {
        setError(
          res.reason === "full"
            ? "Η τάξη δε χωρά τόσους μαθητές (έως 60 ανά τάξη)."
            : res.reason === "login"
              ? "Συνδέσου ξανά και δοκίμασε πάλι."
              : "Δεν μπορείς να προσθέσεις μαθητές σε αυτή την τάξη.",
        );
        return;
      }
      setResult({ created: res.created, failed: res.failed });
      setNames("");
      setDeclared(false);
      if (res.created.length) onCreated();
    } catch {
      setError("Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 rounded-3xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-black">
            <UserPlus size={18} /> Φτιάξε εσύ τους λογαριασμούς
          </p>
          <p className="text-sm text-muted-foreground">
            Χωρίς email γονιού: γράφεις τα ονόματα και τυπώνεις μια κάρτα σύνδεσης για κάθε μαθητή.
          </p>
        </div>
        <Button variant="outline" className="rounded-full font-bold" onClick={() => setOpen((v) => !v)}>
          {open ? "Κλείσε" : "Άνοιξε"}
        </Button>
      </div>

      {open && (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl bg-[#EFE7FF] p-4 text-sm">
            <p className="font-black">1. Συναίνεση των γονέων</p>
            <p className="mt-1">
              Για παιδιά κάτω των 15 ετών χρειάζεται συναίνεση γονέα ή κηδεμόνα (GDPR άρθρο 8, ν. 4624/2019 άρθρο 21). Μοίρασε το έντυπο, μάζεψέ
              το υπογεγραμμένο και φύλαξέ το στο σχολείο. Πρόσθεσε μόνο μαθητές για τους οποίους το έχεις.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm" className="rounded-full font-bold">
                <a href={CONSENT_DOCX} download="Συναίνεση γονέα - Kids in Business.docx">
                  <FileDown size={14} /> Κατέβασε το έντυπο σε Word
                </a>
              </Button>
              <Button variant="outline" size="sm" className="rounded-full font-bold" onClick={() => printConsentForm(klass.name, school)}>
                <Printer size={14} /> Τύπωσε το σύντομο έντυπο
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Το Word έχει δύο σελίδες ενημέρωση για τους γονείς και μία σελίδα δήλωση για υπογραφή. Μπορείς να το αλλάξεις πριν το τυπώσεις.
            </p>
          </div>

          <div>
            <p className="font-black">2. Τα ονόματα των μαθητών</p>
            <p className="text-sm text-muted-foreground">Ένα σε κάθε γραμμή, μόνο το μικρό όνομα και το αρχικό του επωνύμου, π.χ. «Μαρία Κ.». Έως 30 τη φορά.</p>
            <textarea
              value={names}
              onChange={(e) => setNames(e.target.value)}
              rows={8}
              placeholder={"Μαρία Κ.\nΝίκος Π.\nΕλένη Σ."}
              className="mt-2 w-full resize-y rounded-xl border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-[#0F8A7E]"
            />
            <p className="text-right text-xs text-muted-foreground">{list.length} ονόματα</p>
          </div>

          <label className="flex items-start gap-3 rounded-2xl bg-muted/50 p-4 text-sm">
            <input type="checkbox" checked={declared} onChange={(e) => setDeclared(e.target.checked)} className="mt-1 h-4 w-4 shrink-0" />
            <span>
              <b>Δηλώνω</b> ότι το σχολείο έχει γραπτή συναίνεση γονέα ή κηδεμόνα για κάθε μαθητή αυτής της λίστας και ότι θα τη φυλάσσει. Αν ένας
              γονιός ανακαλέσει τη συναίνεσή του, θα ζητήσω να διαγραφεί ο λογαριασμός του παιδιού.
            </span>
          </label>

          {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-600">{error}</p>}
          <Button onClick={create} disabled={busy || !declared || list.length === 0} className="h-12 w-full rounded-full font-black">
            {busy
              ? "Φτιάχνω τους λογαριασμούς…"
              : list.length === 1
                ? "3. Φτιάξε τον λογαριασμό"
                : list.length > 1
                  ? `3. Φτιάξε ${list.length} λογαριασμούς`
                  : "3. Φτιάξε τους λογαριασμούς"}
          </Button>

          {result && (
            <div className="rounded-2xl border-2 border-[#0F8A7E] p-4">
              {result.created.length > 0 && (
                <>
                  <p className="font-black">
                    <Glyph e="✅" /> {result.created.length === 1 ? "Έτοιμος ο λογαριασμός" : `Έτοιμοι ${result.created.length} λογαριασμοί`}
                  </p>
                  <p className="mt-1 text-sm font-bold text-[oklch(0.45_0.15_30)]">
                    <Glyph e="⚠️" /> Οι κωδικοί φαίνονται μόνο τώρα. Τύπωσε τις κάρτες πριν κλείσεις τη σελίδα. Αν χαθεί κάποιος, βάλε νέο με το κουμπί «Κωδικός» στη
                    λίστα.
                  </p>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="text-xs uppercase text-muted-foreground">
                          <th className="py-1 pr-3">Μαθητής</th>
                          <th className="py-1 pr-3">Όνομα χρήστη</th>
                          <th className="py-1">Κωδικός</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.created.map((s) => (
                          <tr key={s.username} className="border-t">
                            <td className="py-1.5 pr-3 font-bold">{s.name}</td>
                            <td className="py-1.5 pr-3 font-mono">{s.username}</td>
                            <td className="py-1.5 font-mono">{s.password}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Button className="mt-3 rounded-full font-bold" onClick={() => printCards(klass.name, result.created)}>
                    <Printer size={14} /> Τύπωσε τις κάρτες σύνδεσης
                  </Button>
                </>
              )}
              {result.failed.length > 0 && (
                <p className="mt-3 text-sm text-red-600">
                  Δεν έγιναν: {result.failed.map((f) => `${f.name}${f.reason === "bad_words" ? " (λέξη που δεν επιτρέπεται)" : ""}`).join(", ")}. Δοκίμασε
                  ξανά γι' αυτούς.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
