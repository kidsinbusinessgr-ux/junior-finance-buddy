// «Η αγορά» (phase 1): the founder's daily move and the sectors. The numbers
// are the same as in supabase/migrations/20261213120000_market_phase1.sql
// (jfb_market_move_cost, jfb_market_day); change both together.

export const MARKET_MOVES = ["ad", "offer", "bundle", "improve", "care", "rest"] as const;
export type MarketMove = (typeof MARKET_MOVES)[number];

export const MOVE_INFO: Record<MarketMove, { emoji: string; title: string; cost: number; what: string; tradeOff: string }> = {
  ad: {
    emoji: "📣",
    title: "Διαφήμιση",
    cost: 6,
    what: "Πολλοί περισσότεροι αγοραστές σε προσέχουν σήμερα.",
    tradeOff: "Κοστίζει 6 🪙. Αν την κάνεις κάθε ημέρα, οι αγοραστές τη συνηθίζουν και φέρνει λιγότερους.",
  },
  offer: {
    emoji: "🏷️",
    title: "Προσφορά −20%",
    cost: 0,
    what: "Πουλάς σήμερα 20% φθηνότερα, οπότε έρχονται περισσότεροι.",
    tradeOff: "Κερδίζεις λιγότερα από κάθε κομμάτι. Τα υλικά κοστίζουν όσο και πριν.",
  },
  bundle: {
    emoji: "🎁",
    title: "Πακέτο 2 τεμαχίων",
    cost: 0,
    what: "Κάθε αγοραστής παίρνει 2 κομμάτια με έκπτωση 15%.",
    tradeOff: "Πουλάς διπλά κομμάτια, αλλά χρειάζεσαι διπλά υλικά και ομάδα που να προλαβαίνει.",
  },
  improve: {
    emoji: "🛠️",
    title: "Βελτίωση προϊόντος",
    cost: 10,
    what: "Η φήμη ανεβαίνει +5 και μένει. Οι αγοραστές προτιμούν τα καλά προϊόντα.",
    tradeOff: "Κοστίζει 10 🪙 και δε φέρνει αγοραστές σήμερα· αποδίδει τις επόμενες ημέρες.",
  },
  care: {
    emoji: "🤝",
    title: "Φροντίδα πελατών",
    cost: 2,
    what: "Σχεδόν κανένας πιστός πελάτης δε φεύγει σήμερα και η φήμη ανεβαίνει +2.",
    tradeOff: "Κοστίζει 2 🪙 και φέρνει λίγους νέους αγοραστές.",
  },
  rest: {
    emoji: "😴",
    title: "Καμία κίνηση",
    cost: 0,
    what: "Το μαγαζί είναι ανοιχτό, αλλά δεν κάνεις τίποτα για να σε προσέξουν.",
    tradeOff: "Δεν κοστίζει, αλλά έρχονται λιγότεροι αγοραστές και φεύγουν περισσότεροι πελάτες.",
  },
};

export const SECTORS = ["food", "eco", "fun", "learn", "style", "tech", "other"] as const;
export type Sector = (typeof SECTORS)[number];

export const SECTOR_INFO: Record<Sector, { emoji: string; name: string }> = {
  food: { emoji: "🍪", name: "Τρόφιμα και ποτά" },
  eco: { emoji: "🌱", name: "Οικολογικά προϊόντα" },
  fun: { emoji: "🧸", name: "Παιχνίδια και διασκέδαση" },
  learn: { emoji: "📚", name: "Μάθηση και υπηρεσίες" },
  style: { emoji: "👕", name: "Ρούχα και αξεσουάρ" },
  tech: { emoji: "💻", name: "Τεχνολογία" },
  other: { emoji: "📦", name: "Άλλο" },
};

/** Pieces one team member makes in a day (same as the SQL). */
export const PIECES_PER_PERSON = 20;
