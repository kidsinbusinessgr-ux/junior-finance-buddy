// Makes the parent consent form in Word: public/files/synainesi-gonea-kids-in-business.docx
// (downloaded by teachers on /teacher, see src/components/teacher-create-students.tsx).
// Keep the text in step with /privacy. When the policy changes, edit this file and run:
//   npm i --no-save docx && node scripts/consent-form.cjs

const fs = require("fs");
const d = require("docx");
const { Document, Packer, Paragraph, TextRun, AlignmentType, LevelFormat, PageBreak, PositionalTab, PositionalTabAlignment, PositionalTabRelativeTo, PositionalTabLeader, BorderStyle, Footer } = d;

// Keep in step with controllerName() in src/lib/company.ts.
const CONTROLLER = "η Σταυρούλα Αρνιθενού (Kids in Business)";

const P = (text, opts = {}) => new Paragraph({ spacing: { after: 120, line: 288 }, ...opts, children: Array.isArray(text) ? text : [new TextRun(text)] });
const B = (t) => new TextRun({ text: t, bold: true });
const T = (t) => new TextRun(t);
const H = (t) => new Paragraph({ style: "Heading2", children: [new TextRun(t)] });
const LI = (children) => new Paragraph({ numbering: { reference: "bul", level: 0 }, spacing: { after: 60, line: 276 }, children: Array.isArray(children) ? children : [T(children)] });
const FIELD = (label) =>
  new Paragraph({
    spacing: { before: 240, after: 0 },
    children: [B(label + " "), new TextRun({ children: [new PositionalTab({ alignment: PositionalTabAlignment.RIGHT, relativeTo: PositionalTabRelativeTo.MARGIN, leader: PositionalTabLeader.UNDERSCORE })] })],
  });

const info = [
  new Paragraph({ style: "Title", children: [T("Ενημέρωση και συναίνεση γονέα ή κηδεμόνα")] }),
  P([T("για τη χρήση της εκπαιδευτικής εφαρμογής "), B("Kids in Business Finance Buddy"), T(" (buddy.kidsinbusiness.gr)")], { alignment: AlignmentType.CENTER, spacing: { after: 300 } }),
  P("Αγαπητοί γονείς,"),
  P(
    "στο μάθημα θα χρησιμοποιήσουμε την εφαρμογή Kids in Business Finance Buddy. Με αυτήν τα παιδιά μαθαίνουν για τα χρήματα, την αποταμίευση, τις επενδύσεις και την επιχειρηματικότητα, μέσα από μαθήματα, παιχνίδια και εργαστήρια. Όλα γίνονται με εικονικά νομίσματα, τα KidsCoins: δε γίνονται πραγματικές αγορές και η εφαρμογή δε μετακινεί πραγματικά χρήματα.",
  ),
  P(
    "Ο λογαριασμός κάθε μαθητή δημιουργείται από τον/την εκπαιδευτικό. Επειδή τα παιδιά είναι κάτω των 15 ετών, χρειάζεται η γραπτή συναίνεσή σας (άρθρο 8 του Κανονισμού 2016/679 και άρθρο 21 του ν. 4624/2019). Παρακάτω θα βρείτε τι ακριβώς κρατά η εφαρμογή για το παιδί σας. Στην τελευταία σελίδα υπάρχει η δήλωση που υπογράφετε.",
  ),

  H("1. Τι κάνει το παιδί στην εφαρμογή"),
  LI("Παρακολουθεί σύντομα μαθήματα και απαντά σε ερωτήσεις, κερδίζοντας πόντους (XP) και KidsCoins."),
  LI("Βάζει στόχους αποταμίευσης και κάνει εικονικές επενδύσεις σε μετοχές."),
  LI("Φτιάχνει τη δική του εικονική επιχείρηση (startup): όνομα, ιδέα, λογότυπο, διαφήμιση, κοστολόγηση και παρουσίαση (pitch)."),
  LI("Μπορεί να κάνει ερωτήσεις στον Buddy, έναν βοηθό με τεχνητή νοημοσύνη."),

  H("2. Ποια στοιχεία κρατά η εφαρμογή για το παιδί"),
  LI("Το μικρό όνομα και το αρχικό του επωνύμου (π.χ. «Μαρία Κ.») και ένα εικονίδιο."),
  LI("Ένα όνομα χρήστη και έναν κωδικό. Ο κωδικός αποθηκεύεται κρυπτογραφημένος και δεν τον βλέπει κανείς."),
  LI("Την πρόοδο και τη δραστηριότητα στην εφαρμογή: μαθήματα, XP, KidsCoins, στόχους, εικονικές επενδύσεις και την startup του."),
  LI("Τις απαντήσεις και το σκορ του στο τεστ γνώσεων, που γίνεται πριν και μετά τα μαθήματα. Δεν είναι βαθμολογία."),
  LI("Ό,τι γράφει και ζωγραφίζει στα εργαστήρια των μαθημάτων."),
  LI("Πότε και πώς δόθηκε η συναίνεση (από το σχολείο, με την έκδοση της πολιτικής απορρήτου)."),
  P([B("Η εφαρμογή δε ζητά "), T("email, διεύθυνση, τηλέφωνο, τοποθεσία ή στοιχεία τράπεζας του παιδιού.")], { spacing: { before: 120, after: 120 } }),

  H("3. Ποιος βλέπει τι"),
  LI([B("Ο/Η εκπαιδευτικός "), T("βλέπει την πρόοδο των μαθητών της τάξης: XP, μαθήματα, αποτελέσματα του τεστ γνώσεων, στόχους και startups. Μπορεί να ορίσει νέο κωδικό σε έναν μαθητή και να διαγράψει τον λογαριασμό του.")]),
  LI([B("Όσοι συνδέονται στην εφαρμογή "), T("βλέπουν τις startups: το όνομα, την ιδέα, τη ζωγραφιά, το λογότυπο, τη διαφήμιση και το μικρό όνομα του ιδρυτή. Τα κείμενα ελέγχονται για άσχημες λέξεις και δεν υπάρχουν ελεύθερα σχόλια μεταξύ παιδιών.")]),
  LI("Η εφαρμογή λειτουργεί πιλοτικά. Βγάζουμε στατιστικά για τη χρήση της και για το τεστ γνώσεων. Σε άλλους, για παράδειγμα σε σχολεία ή συνεργάτες, δείχνουμε μόνο συνολικούς αριθμούς, χωρίς ονόματα."),
  LI("Δεν πουλάμε δεδομένα, δε δείχνουμε διαφημίσεις και δε φτιάχνουμε προφίλ των παιδιών για διαφημιστικούς σκοπούς."),

  H("4. Ο Buddy (τεχνητή νοημοσύνη) και οι εικόνες"),
  P(
    "Οι ερωτήσεις προς τον Buddy στέλνονται στην υπηρεσία Gemini της Google για να απαντηθούν, χωρίς όνομα ή email. Δεν τις αποθηκεύουμε. Κρατάμε μόνο πόσες ερωτήσεις έγιναν την ημέρα, για το ημερήσιο όριο. Λέμε στα παιδιά να μη γράφουν ποτέ στον Buddy επώνυμο, διεύθυνση, τηλέφωνο ή κωδικούς.",
  ),
  P("Σε κάποια εργαστήρια το παιδί μπορεί, αν θέλει, να ανεβάσει μια εικόνα. Συμβουλεύουμε να μην ανεβάζει φωτογραφίες με πρόσωπα."),

  H("5. Πού αποθηκεύονται και για πόσο"),
  P(
    "Τα δεδομένα αποθηκεύονται στην υπηρεσία Supabase, σε κέντρο δεδομένων στην Ιρλανδία (Ευρωπαϊκή Ένωση). Η εφαρμογή φιλοξενείται στη Vercel. Κρατάμε τα δεδομένα όσο υπάρχει ο λογαριασμός. Όταν ο λογαριασμός διαγράφεται, σβήνονται αμέσως και οριστικά όλα τα δεδομένα του, μαζί με την startup και τις εικόνες του.",
  ),

  H("6. Τα δικαιώματά σας"),
  P(
    "Έχετε δικαίωμα να δείτε τα δεδομένα του παιδιού σας, να ζητήσετε διόρθωση ή διαγραφή, να περιορίσετε την επεξεργασία, να πάρετε αντίγραφο και να ανακαλέσετε τη συναίνεσή σας όποτε θέλετε. Αρκεί να ενημερώσετε τον/την εκπαιδευτικό ή να μας γράψετε. Η ανάκληση δεν επηρεάζει όσα έγιναν πριν από αυτήν. Μπορείτε επίσης να υποβάλετε καταγγελία στην Αρχή Προστασίας Δεδομένων Προσωπικού Χαρακτήρα (www.dpa.gr).",
  ),

  H("7. Επικοινωνία και πλήρη κείμενα"),
  P([T(`Υπεύθυνος για την επεξεργασία είναι ${CONTROLLER}, `), B("info@kidsinbusiness.gr"), T(".")]),
  LI("Πολιτική Απορρήτου: buddy.kidsinbusiness.gr/privacy"),
  LI("Η πολιτική με απλά λόγια, για τα παιδιά: buddy.kidsinbusiness.gr/privacy-kids"),
  LI("Όροι Χρήσης: buddy.kidsinbusiness.gr/terms"),
];

const form = [
  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({ style: "Title", children: [T("Δήλωση συναίνεσης γονέα ή κηδεμόνα")] }),
  P("Εφαρμογή Kids in Business Finance Buddy (buddy.kidsinbusiness.gr)", { alignment: AlignmentType.CENTER, spacing: { after: 200 } }),
  FIELD("Σχολείο:"),
  FIELD("Τάξη / τμήμα:"),
  FIELD("Ονοματεπώνυμο μαθητή/-τριας:"),
  FIELD("Ονοματεπώνυμο γονέα ή κηδεμόνα:"),
  P("Ο/Η υπογράφων/-ουσα γονέας ή κηδεμόνας δηλώνω ότι διάβασα την ενημέρωση για την εφαρμογή Kids in Business Finance Buddy και (σημειώστε ένα από τα δύο):", { spacing: { before: 400, after: 200, line: 288 } }),
  P([new TextRun({ text: "☐", size: 28 }), new TextRun({ children: [new d.Tab()] }), B("ΣΥΝΑΙΝΩ"), T(" να δημιουργήσει ο/η εκπαιδευτικός λογαριασμό για το παιδί μου στην εφαρμογή και να τη χρησιμοποιεί το παιδί για τις ανάγκες του μαθήματος, όπως περιγράφεται στην ενημέρωση.")], { indent: { left: 567, hanging: 567 }, spacing: { after: 200, line: 288 } }),
  P([new TextRun({ text: "☐", size: 28 }), new TextRun({ children: [new d.Tab()] }), B("ΔΕ ΣΥΝΑΙΝΩ"), T(" να δημιουργηθεί λογαριασμός για το παιδί μου.")], { indent: { left: 567, hanging: 567 }, spacing: { after: 300, line: 288 } }),
  P(
    "Γνωρίζω ότι μπορώ να ανακαλέσω τη συναίνεσή μου όποτε θέλω, αν ενημερώσω τον/την εκπαιδευτικό ή γράψω στο info@kidsinbusiness.gr. Τότε ο λογαριασμός του παιδιού μου διαγράφεται οριστικά, με όλα τα δεδομένα του.",
  ),
  FIELD("Ημερομηνία:"),
  FIELD("Υπογραφή:"),
  P([new TextRun({ text: "Το έντυπο το φυλάσσει το σχολείο. Δεν το στέλνετε στην εφαρμογή. Έκδοση πολιτικής απορρήτου: 30 Δεκεμβρίου 2026.", size: 18, color: "595959" })], { spacing: { before: 600 } }),
];

const doc = new Document({
  creator: "Kids in Business",
  title: "Συναίνεση γονέα ή κηδεμόνα - Kids in Business",
  styles: {
    default: { document: { run: { font: "Arial", size: 22 } } },
    paragraphStyles: [
      { id: "Title", name: "Title", basedOn: "Normal", next: "Normal", run: { font: "Arial", size: 34, bold: true, color: "5B2BB5" }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 0, after: 80 }, keepNext: true } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: "Arial", size: 24, bold: true, color: "5B2BB5" }, paragraph: { spacing: { before: 240, after: 80 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [{ reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 283 } } } }] }] },
  sections: [
    {
      properties: { page: { margin: { top: 1134, bottom: 1134, left: 1247, right: 1247 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Kids in Business · buddy.kidsinbusiness.gr", size: 16, color: "8C8C8C" })] })] }) },
      children: [...info, ...form],
    },
  ],
});
const out = process.argv[2] || require("path").join(__dirname, "../public/files/synainesi-gonea-kids-in-business.docx");
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(out, b); console.log("written", out); });
