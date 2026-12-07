// The knowledge test a child takes before the lessons and again after them.
// The same questions both times, so the two scores can be compared: this is
// how a school pilot shows what the students learned. The answers are scored
// on the server (knowledge-test.functions.ts) from this same list.
//
// Changing a question changes what is measured: add a new TEST_VERSION
// instead of editing the questions of a version already in use.

export const TEST_VERSION = "v1";

// Lessons a family child needs before the final test opens. A teacher can
// open it for the whole class at any time.
export const POST_TEST_AFTER_LESSONS = 6;

// The last option of every question: a guess would hide what the child knows.
export const DONT_KNOW = "Δεν ξέρω ακόμα";

export type TestQuestion = {
  id: string;
  lesson: number;
  text: string;
  options: string[];
  correct: number;
};

export const TEST_QUESTIONS: TestQuestion[] = [
  {
    id: "value",
    lesson: 1,
    text: "Γιατί ένα διαμάντι κοστίζει πολύ περισσότερο από ένα μπουκάλι νερό;",
    options: ["Γιατί είναι πιο χρήσιμο από το νερό.", "Γιατί υπάρχουν πολύ λίγα διαμάντια.", "Γιατί είναι πιο βαρύ."],
    correct: 1,
  },
  {
    id: "need",
    lesson: 2,
    text: "Ποιο από αυτά είναι ανάγκη και όχι επιθυμία;",
    options: ["Ένα καινούργιο βιντεοπαιχνίδι.", "Ένα δεύτερο ζευγάρι παπούτσια με φωτάκια.", "Φαγητό όταν πεινάς."],
    correct: 2,
  },
  {
    id: "saving",
    lesson: 3,
    text: "Θέλεις ένα ποδήλατο που κοστίζει 60 €. Βάζεις στην άκρη 5 € κάθε εβδομάδα. Σε πόσες εβδομάδες θα μπορείς να το αγοράσεις;",
    options: ["Σε 12 εβδομάδες.", "Σε 10 εβδομάδες.", "Σε 30 εβδομάδες."],
    correct: 0,
  },
  {
    id: "interest",
    lesson: 3,
    text: "Βάζεις τα χρήματά σου στην τράπεζα και παίρνεις τόκο. Τι σημαίνει αυτό;",
    options: [
      "Η τράπεζα κρατάει ένα μέρος από τα χρήματά σου.",
      "Η τράπεζα σού δίνει λίγα χρήματα επιπλέον, επειδή τα άφησες εκεί.",
      "Δεν μπορείς πια να πάρεις πίσω τα χρήματά σου.",
    ],
    correct: 1,
  },
  {
    id: "budget",
    lesson: 4,
    text: "Τι είναι ο προϋπολογισμός;",
    options: [
      "Ένα σχέδιο για το πόσα χρήματα θα έχεις και πώς θα τα χρησιμοποιήσεις.",
      "Ένας λογαριασμός στην τράπεζα.",
      "Τα χρήματα που ξόδεψες χθες.",
    ],
    correct: 0,
  },
  {
    id: "leftover",
    lesson: 4,
    text: "Ο Νίκος παίρνει 10 € την εβδομάδα και ξοδεύει τα 7 €. Πόσα του μένουν για να τα αποταμιεύσει;",
    options: ["7 €", "17 €", "3 €"],
    correct: 2,
  },
  {
    id: "profit",
    lesson: 5,
    text: "Μια επιχείρηση έχει κέρδος, όταν…",
    options: ["πουλάει πολλά προϊόντα.", "τα έσοδα είναι περισσότερα από τα έξοδα.", "έχει πολλούς υπαλλήλους."],
    correct: 1,
  },
  {
    id: "unit_profit",
    lesson: 5,
    text: "Πουλάς λεμονάδα. Τα υλικά για ένα ποτήρι κοστίζουν 0,50 € και το πουλάς 1 €. Πόσα κερδίζεις από κάθε ποτήρι;",
    options: ["0,50 €", "1 €", "1,50 €"],
    correct: 0,
  },
  {
    id: "happiness",
    lesson: 6,
    text: "Ποια πρόταση για τα χρήματα και τη χαρά είναι πιο κοντά στην αλήθεια;",
    options: [
      "Όσο περισσότερα πράγματα αγοράζεις, τόσο πιο χαρούμενος γίνεσαι.",
      "Οι εμπειρίες και οι άνθρωποι που αγαπάμε συχνά μάς δίνουν περισσότερη χαρά από τα πράγματα.",
      "Τα χρήματα δεν έχουν καμία σχέση με τη ζωή μας.",
    ],
    correct: 1,
  },
  {
    id: "marketing",
    lesson: 9,
    text: "Τι κάνει το marketing;",
    options: [
      "Μετράει τα χρήματα της επιχείρησης.",
      "Φτιάχνει τα προϊόντα στο εργοστάσιο.",
      "Βοηθά τους πελάτες να γνωρίσουν ένα προϊόν και να το θέλουν.",
    ],
    correct: 2,
  },
  {
    id: "break_even",
    lesson: 10,
    text: "Για τον πάγκο σου ξόδεψες 20 €. Από κάθε βραχιόλι που πουλάς κερδίζεις 2 €. Πόσα βραχιόλια πρέπει να πουλήσεις, για να μη χάσεις χρήματα;",
    options: ["10 βραχιόλια", "20 βραχιόλια", "40 βραχιόλια"],
    correct: 0,
  },
  {
    id: "pitch",
    lesson: 11,
    text: "Ένα καλό pitch για μια ιδέα…",
    options: ["κρατάει μία ώρα.", "εξηγεί σύντομα ποιο πρόβλημα λύνει η ιδέα και για ποιους.", "λέει μόνο πόσο κοστίζει το προϊόν."],
    correct: 1,
  },
];

export const TEST_TOTAL = TEST_QUESTIONS.length;

// A self-rating asked at the start of both tests: does the child feel surer
// about money decisions after the lessons?
export const CONFIDENCE_QUESTION = "Πόσο σίγουρος ή σίγουρη νιώθεις, όταν παίρνεις αποφάσεις για τα χρήματά σου;";
export const CONFIDENCE_LABELS = ["😟 Καθόλου", "🙁 Λίγο", "😐 Μέτρια", "🙂 Αρκετά", "😃 Πολύ"];

// answers[i] is the chosen option of question i; options.length means «Δεν ξέρω ακόμα».
export function scoreTest(answers: number[]): number {
  return TEST_QUESTIONS.reduce((s, q, i) => s + (answers[i] === q.correct ? 1 : 0), 0);
}
