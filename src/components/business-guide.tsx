import { useState } from "react";
import { WORKBOOK_URL } from "@/lib/startup-plan";

// For the adult next to the child (parent today, teacher later): how to go
// along with the business plan without taking it over. From the Kids in
// Business workbook's guide for parents.

const SECTIONS = [
  {
    title: "Πώς να το συνοδεύσεις, χωρίς να το καθοδηγήσεις",
    items: [
      "Μην του πεις τι να κάνει. Κάνε ανοιχτές ερωτήσεις και άφησέ το να σκεφτεί μόνο του.",
      "Μη διορθώνεις. Αν κάτι δε σου βγάζει νόημα, άκου πρώτα και μετά πρότεινε.",
      "Σεβάσου την παιδική λογική. Εκεί κρύβεται η φαντασία.",
    ],
  },
  {
    title: "Ερωτήσεις-κλειδιά",
    items: [
      "Πώς σκέφτηκες αυτή την ιδέα;",
      "Σε ποιον θα άρεσε; Γιατί;",
      "Αν είχες απεριόριστα υλικά, τι θα έκανες;",
      "Τι σου ήταν εύκολο; Τι σου φάνηκε δύσκολο;",
      "Τι έμαθες από αυτή τη δραστηριότητα;",
    ],
  },
  {
    title: "Πώς να ενισχύσεις την αυτοπεποίθησή του",
    items: [
      "Πες «Μου άρεσε πώς το σκέφτηκες», όχι απλώς «μπράβο».",
      "Δώσε αξία στην προσπάθεια, όχι στο αποτέλεσμα.",
      "Δες τα λάθη σαν ευκαιρίες να μάθει.",
      "Ζήτα του να σου εξηγήσει την ιδέα του και άκου με προσοχή.",
    ],
  },
  {
    title: "Η παρουσίαση (pitch)",
    items: [
      "Να παρουσιάσει την ιδέα του στην οικογένεια ή στην τάξη.",
      "Να κάνει πρόβα στον καθρέφτη ή με ένα αρκουδάκι για πελάτη.",
      "Να κρεμάσει τη διαφήμισή του στο δωμάτιό του.",
      "Η παρουσίαση είναι ευκαιρία να μιλήσει με σιγουριά, όχι να τα πει όλα σωστά.",
    ],
  },
];

export function BusinessGuide() {
  const [open, setOpen] = useState(false);
  return (
    <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between text-left">
        <span>
          <span className="block text-lg font-semibold text-[#1F1240]">🧭 Οδηγός για το επιχειρηματικό σχέδιο του παιδιού</span>
          <span className="mt-1 block text-sm text-[#7B3FF2]">Πώς να σταθείς δίπλα του όταν φτιάχνει τη startup του.</span>
        </span>
        <span className="ml-3 text-2xl text-[#7B3FF2]">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="mt-4 space-y-4 text-sm text-[#1F1240]">
          <p>Η δημιουργικότητα δε χρειάζεται τέλεια σχέδια ή σωστές απαντήσεις. Χρειάζεται χώρο, εμπιστοσύνη και υποστήριξη.</p>
          {SECTIONS.map((s) => (
            <div key={s.title} className="rounded-xl bg-[#EFE7FF] p-4">
              <p className="font-bold">{s.title}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {s.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </div>
          ))}
          <p className="font-semibold">Τα παιδιά δε χρειάζονται γονείς-προπονητές. Χρειάζονται γονείς-συνοδοιπόρους.</p>
          <a
            href={WORKBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-xl border-2 border-dashed border-[oklch(0.75_0.12_350)] p-3 font-semibold text-[oklch(0.45_0.15_350)] hover:bg-[#EFE7FF]"
          >
            📘 Ολόκληρος ο οδηγός και όλες οι σελίδες για εκτύπωση υπάρχουν στο Kids in Business Workbook →
          </a>
        </div>
      )}
    </section>
  );
}
