import {
  Calculator, ChartLine, Gem, HeartHandshake, Landmark, LayoutGrid, Lightbulb, Megaphone, Mic, PiggyBank, Scale,
  ShieldAlert, ShoppingBag, Store, Wallet, type LucideIcon,
} from "lucide-react";

// One line icon for each lesson, in place of emojis: the students are 12–17.
const ICONS: Record<number, LucideIcon> = {
  1: Gem,
  2: ShoppingBag,
  3: PiggyBank,
  4: Wallet,
  5: Store,
  6: HeartHandshake,
  7: Lightbulb,
  8: LayoutGrid,
  9: Megaphone,
  10: Calculator,
  11: Mic,
  12: Scale,
  13: ShieldAlert,
  14: ChartLine,
};

export function LessonIcon({ id, size = 28, className = "text-primary" }: { id: number; size?: number; className?: string }) {
  const Icon = ICONS[id] ?? Landmark;
  return <Icon size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
}
