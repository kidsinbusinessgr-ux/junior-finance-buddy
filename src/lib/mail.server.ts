// Server-only: sends email from the Kids in Business Gmail account.
// Needs GMAIL_USER and GMAIL_APP_PASSWORD (a Google "app password", set on
// Vercel; never in the code). Import with `await import(...)` in handlers.
import nodemailer from "nodemailer";

export function mailConfigured() {
  return Boolean(process.env["GMAIL_USER"] && process.env["GMAIL_APP_PASSWORD"]);
}

export async function sendMail(to: string, subject: string, text: string, html: string) {
  const user = process.env["GMAIL_USER"];
  const pass = process.env["GMAIL_APP_PASSWORD"];
  if (!user || !pass) throw new Error("mail_not_configured");
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass: pass.replace(/\s+/g, "") },
  });
  await transport.sendMail({ from: `"Kids in Business" <${user}>`, to, subject, text, html });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The email that asks a parent to agree to their child's school account. */
export function consentEmail(p: { childName: string; className: string; teacherName: string; school: string | null; link: string }) {
  const where = `στην τάξη «${p.className}» (εκπαιδευτικός: ${p.teacherName}${p.school ? `, ${p.school}` : ""})`;
  const subject = "Συγκατάθεση για τον λογαριασμό του παιδιού σας στο Kids in Business";
  const text = [
    "Γεια σας,",
    "",
    `Το παιδί σας, ${p.childName}, θέλει να μπει ${where} στην εφαρμογή Kids in Business Finance Buddy, για μαθήματα οικονομικού αλφαβητισμού.`,
    "",
    "Για παιδιά κάτω των 15 ετών χρειάζεται η συγκατάθεση του γονιού ή του κηδεμόνα. Πατήστε τον σύνδεσμο για να δείτε ποια στοιχεία κρατάμε και να αποφασίσετε:",
    p.link,
    "",
    "Μέχρι να απαντήσετε, το παιδί δεν μπορεί να χρησιμοποιήσει την εφαρμογή. Αν δεν απαντήσετε μέσα σε 14 ημέρες, ο λογαριασμός διαγράφεται αυτόματα.",
    "",
    "Αν δε γνωρίζετε τίποτα για αυτό, απλώς αγνοήστε το μήνυμα.",
    "",
    "Kids in Business · kidsinbusinessgr@gmail.com",
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222;max-width:560px">
<p>Γεια σας,</p>
<p>Το παιδί σας, <b>${esc(p.childName)}</b>, θέλει να μπει ${esc(where)} στην εφαρμογή <b>Kids in Business Finance Buddy</b>, για μαθήματα οικονομικού αλφαβητισμού.</p>
<p>Για παιδιά κάτω των 15 ετών χρειάζεται η συγκατάθεση του γονιού ή του κηδεμόνα. Πατήστε το κουμπί για να δείτε ποια στοιχεία κρατάμε και να αποφασίσετε:</p>
<p style="margin:24px 0"><a href="${esc(p.link)}" style="background:#7c3aed;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold">Δείτε και αποφασίστε</a></p>
<p style="font-size:13px;color:#555">Μέχρι να απαντήσετε, το παιδί δεν μπορεί να χρησιμοποιήσει την εφαρμογή. Αν δεν απαντήσετε μέσα σε 14 ημέρες, ο λογαριασμός διαγράφεται αυτόματα.</p>
<p style="font-size:13px;color:#555">Αν δε γνωρίζετε τίποτα για αυτό, απλώς αγνοήστε το μήνυμα.</p>
<p style="font-size:13px;color:#555">Kids in Business · kidsinbusinessgr@gmail.com</p>
</div>`;
  return { subject, text, html };
}

/** The email that asks a parent to confirm their child's use of the book's platform. */
export function bookConsentEmail(p: { childName: string; link: string }) {
  const subject = "Επιβεβαίωση για το βιβλίο «Μικροί Επενδυτές, Μεγάλο Μέλλον»";
  const text = [
    "Γεια σας,",
    "",
    `Το παιδί σας, ${p.childName}, άνοιξε την ψηφιακή πλατφόρμα του βιβλίου «Μικροί Επενδυτές, Μεγάλο Μέλλον» και έγραψε αυτό το email ως email γονέα.`,
    "",
    "Κρατάμε μόνο το μικρό όνομα, την ηλικία και αυτό το email. Πατήστε τον σύνδεσμο για να επιβεβαιώσετε ή να ζητήσετε να σβηστούν:",
    p.link,
    "",
    "Αν δεν απαντήσετε μέσα σε 14 ημέρες, σβήνουμε αυτόματα το όνομα, την ηλικία και το email. Το βιβλίο θα συνεχίσει να ανοίγει.",
    "",
    "Αν δε γνωρίζετε τίποτα για αυτό, απλώς αγνοήστε το μήνυμα.",
    "",
    "Kids in Business · kidsinbusinessgr@gmail.com",
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222;max-width:560px">
<p>Γεια σας,</p>
<p>Το παιδί σας, <b>${esc(p.childName)}</b>, άνοιξε την ψηφιακή πλατφόρμα του βιβλίου <b>«Μικροί Επενδυτές, Μεγάλο Μέλλον»</b> και έγραψε αυτό το email ως email γονέα.</p>
<p>Κρατάμε μόνο το μικρό όνομα, την ηλικία και αυτό το email. Πατήστε το κουμπί για να επιβεβαιώσετε ή να ζητήσετε να σβηστούν:</p>
<p style="margin:24px 0"><a href="${esc(p.link)}" style="background:#4B2A86;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold">Δείτε και αποφασίστε</a></p>
<p style="font-size:13px;color:#555">Αν δεν απαντήσετε μέσα σε 14 ημέρες, σβήνουμε αυτόματα το όνομα, την ηλικία και το email. Το βιβλίο θα συνεχίσει να ανοίγει.</p>
<p style="font-size:13px;color:#555">Αν δε γνωρίζετε τίποτα για αυτό, απλώς αγνοήστε το μήνυμα.</p>
<p style="font-size:13px;color:#555">Kids in Business · kidsinbusinessgr@gmail.com</p>
</div>`;
  return { subject, text, html };
}
