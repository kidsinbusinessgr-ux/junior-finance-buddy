// The child's virtual Kids in Business card. It shows the app's coins and is
// only a picture: it is not a real bank card and holds no real money. The
// chosen colour and pattern are saved on jfb_children (card_color,
// card_pattern) and the card shows in the Wallet.

import { formatEur } from "@/lib/euro";

export const CARD_COLORS = [
  { id: "purple", label: "Μωβ", bg: "linear-gradient(135deg,oklch(0.45 0.22 290),oklch(0.62 0.2 300))" },
  { id: "midnight", label: "Μεσάνυχτα", bg: "linear-gradient(135deg,#0f172a,#1e3a8a)" },
  { id: "graphite", label: "Γραφίτης", bg: "linear-gradient(135deg,#18181b,#52525b)" },
  { id: "ocean", label: "Ωκεανός", bg: "linear-gradient(135deg,#0e7490,#2563eb)" },
  { id: "emerald", label: "Σμαράγδι", bg: "linear-gradient(135deg,#065f46,#10b981)" },
  { id: "sunset", label: "Ηλιοβασίλεμα", bg: "linear-gradient(135deg,#c2410c,#f59e0b)" },
  { id: "rose", label: "Τριανταφυλλί", bg: "linear-gradient(135deg,#9f1239,#f43f5e)" },
  { id: "sand", label: "Άμμος", bg: "linear-gradient(135deg,#78716c,#d6c5a8)" },
  // Tier colours: unlocked by level (checked on the server too).
  { id: "silver", label: "Ασημί", bg: "linear-gradient(135deg,#4b5563,#9ca3af 45%,#e5e7eb 55%,#6b7280)", minLevel: 2 },
  { id: "gold", label: "Χρυσό", bg: "linear-gradient(135deg,#854d0e,#ca8a04 45%,#fde68a 55%,#a16207)", minLevel: 4 },
  { id: "black", label: "Μαύρο", bg: "linear-gradient(135deg,#000000,#1c1c1c 60%,#3f3f46)", minLevel: 6 },
] as const;

// The card goes up with the child's level.
export const CARD_TIERS = [
  { id: "classic", label: "Classic", minLevel: 1 },
  { id: "silver", label: "Silver", minLevel: 2 },
  { id: "gold", label: "Gold", minLevel: 4 },
  { id: "black", label: "Black", minLevel: 6 },
] as const;

export function tierFor(level: number) {
  let t: (typeof CARD_TIERS)[number] = CARD_TIERS[0];
  for (const x of CARD_TIERS) if (level >= x.minLevel) t = x;
  return t;
}

export function nextTier(level: number) {
  return CARD_TIERS.find((x) => x.minLevel > level) ?? null;
}

export const colorMinLevel = (id: string) => {
  const c = CARD_COLORS.find((x) => x.id === id);
  return c && "minLevel" in c ? c.minLevel : 1;
};

const svg = (s: string) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;

// Small four-point sparkles, scattered on a 80×80 tile.
const SPARKLES = svg(
  `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="white">` +
    `<path opacity=".55" d="M14 6l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>` +
    `<path opacity=".35" d="M58 30l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z"/>` +
    `<path opacity=".45" d="M34 58l1.6 4.8 4.8 1.6-4.8 1.6-1.6 4.8-1.6-4.8-4.8-1.6 4.8-1.6z"/>` +
    `<circle opacity=".4" cx="70" cy="70" r="1.2"/><circle opacity=".4" cx="40" cy="18" r="1"/>` +
    `</svg>`,
);

// Soft flowing waves on a 120×40 tile.
const WAVES = svg(
  `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40" fill="none" stroke="white" stroke-opacity=".16" stroke-width="1.5">` +
    `<path d="M0 20 C 20 6, 40 6, 60 20 S 100 34, 120 20"/>` +
    `<path d="M0 34 C 20 20, 40 20, 60 34 S 100 48, 120 34" stroke-opacity=".09"/>` +
    `</svg>`,
);

export const CARD_PATTERNS = [
  { id: "none", label: "Λιτό", css: "none" },
  {
    id: "glow",
    label: "Λάμψη",
    css: "radial-gradient(circle at 85% 15%,rgba(255,255,255,.4),transparent 45%),radial-gradient(circle at 10% 100%,rgba(255,255,255,.2),transparent 40%)",
  },
  {
    id: "holo",
    label: "Ολόγραμμα",
    css: "linear-gradient(115deg,transparent 22%,rgba(255,120,220,.22) 36%,rgba(120,220,255,.24) 50%,rgba(255,240,150,.22) 64%,transparent 78%)",
  },
  { id: "stars", label: "Αστέρια", css: `${SPARKLES} 0 0/80px 80px` },
  { id: "waves", label: "Κύματα", css: `${WAVES} 0 0/120px 40px` },
  {
    id: "rings",
    label: "Κύκλοι",
    css: "repeating-radial-gradient(circle at 105% 110%,rgba(255,255,255,.13) 0 1.5px,transparent 1.5px 16px)",
  },
  {
    id: "lines",
    label: "Γραμμές",
    css: "repeating-linear-gradient(45deg,rgba(255,255,255,.13) 0 1.5px,transparent 1.5px 12px)",
  },
  {
    id: "dots",
    label: "Κουκκίδες",
    css: "radial-gradient(rgba(255,255,255,.28) 1.4px,transparent 1.6px) 0 0/13px 13px",
  },
  {
    id: "grid",
    label: "Πλέγμα",
    css: "linear-gradient(rgba(255,255,255,.12) 1px,transparent 1px) 0 0/20px 20px,linear-gradient(90deg,rgba(255,255,255,.12) 1px,transparent 1px) 0 0/20px 20px",
  },
] as const;

export type CardColor = (typeof CARD_COLORS)[number]["id"];
export type CardPattern = (typeof CARD_PATTERNS)[number]["id"];

const colorBg = (id: string) => (CARD_COLORS.find((c) => c.id === id) ?? CARD_COLORS[0]).bg;
const patternCss = (id: string) => (CARD_PATTERNS.find((p) => p.id === id) ?? CARD_PATTERNS[0]).css;

export const cardBackground = (color: string, pattern: string) =>
  patternCss(pattern) === "none" ? colorBg(color) : `${patternCss(pattern)},${colorBg(color)}`;

// A small preview of a colour and design, without the card's text
// (the full card does not fit in a small tile).
export function KibCardSwatch({ color, pattern }: { color: string; pattern: string }) {
  return (
    <div
      className="relative aspect-[1.586] w-full overflow-hidden rounded-xl shadow-md"
      style={{ background: cardBackground(color, pattern) }}
    >
      <div className="absolute left-[10%] top-[38%] h-[22%] w-[18%] rounded bg-gradient-to-br from-[#f5d77a] to-[#b8902e] opacity-90" />
    </div>
  );
}

export function KibCard({
  color,
  pattern,
  name,
  coins,
  level,
  compact = false,
  euroCents,
}: {
  color: string;
  pattern: string;
  name: string;
  coins: number | null;
  level?: number;
  compact?: boolean;
  /** Junior card: the pocket money in euro cents, shown instead of KidsCoins. */
  euroCents?: number | null;
}) {
  const tier = level ? tierFor(level) : null;
  const bg = cardBackground(color, pattern);
  return (
    <div
      className={`relative aspect-[1.586] w-full select-none overflow-hidden rounded-2xl text-white shadow-xl [text-shadow:0_1px_2px_rgba(0,0,0,.35)] ${compact ? "p-4" : "p-5 sm:p-6"}`}
      style={{ background: bg }}
    >
      <div className="flex h-full flex-col justify-between">
        <div className="flex items-start justify-between">
          <span className="text-xs font-bold uppercase tracking-[0.2em] opacity-90">Kids in Business</span>
          <span className="rounded-md bg-black/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            {tier ? `${tier.label} · ` : ""}Εικονική
          </span>
        </div>
        {/* Chip */}
        <div className="h-7 w-10 rounded-md bg-gradient-to-br from-[#f5d77a] to-[#b8902e] opacity-90 shadow-inner" />
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-wider opacity-70">Κάτοχος</p>
            <p className="truncate font-bold">{name || "Το όνομά σου"}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider opacity-70">Υπόλοιπο</p>
            <p className={`font-black ${compact ? "text-xl" : "text-2xl"}`}>{euroCents !== undefined ? (euroCents === null ? "—" : formatEur(euroCents)) : coins === null ? "—" : `🪙 ${coins}`}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
