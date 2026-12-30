import type { ReactNode } from "react";
import {
  Apple, BadgeCheck, Banknote, Bell, BellOff, BookOpen, Bot, Boxes, BriefcaseBusiness, Bug, Building2, Bus, Calculator,
  CalendarDays, Camera, Car, Check, CircleAlert, CircleDot, CircleHelp, CircleX, Clapperboard, ClipboardList, Clock,
  CloudRain, Coins, CookingPot, CreditCard, CupSoda, Dog, Dumbbell, FileText, Flag, Flame, Gamepad2, Gift, Globe,
  GraduationCap, Hand, HandCoins, Handshake, Heart, Hourglass, IceCreamCone, Inbox, KeyRound, Landmark, Laptop, Leaf,
  Lightbulb, Link2, Lock, Mail, Map, Medal, Megaphone, MessageCircle, Mic, Minus, Moon, Package, Palette, Paintbrush,
  PartyPopper, PencilLine, PiggyBank, Plus, Puzzle, Receipt, Recycle, Rocket, Scale, School, Search, Settings, Shield,
  Shirt, ShoppingBag, ShoppingCart, Smile, Sparkles, Star, Store, Sun, Tag, Target, ThumbsDown, ThumbsUp, Ticket,
  TrendingDown, TrendingUp, TriangleAlert, Trash2, Trophy, User, Users, Volleyball, Wrench, type LucideIcon,
} from "lucide-react";

// Finance Buddy is for students of 12–17, so the screens use line icons and not
// emojis. Data (here and in the database) still names an icon with an emoji;
// Glyph draws the line icon for it. Emojis the student picks (the startup's
// symbol, a goal, an avatar, drawing stickers) are shown as they are.
const ICONS: Record<string, LucideIcon> = {
  "⚠": TriangleAlert, "🚨": TriangleAlert, "🔒": Lock, "🔐": Lock, "🔓": KeyRound, "🔑": KeyRound, "⏳": Hourglass, "⏰": Clock,
  "✅": Check, "✔": Check, "❌": CircleX, "✋": Hand, "🚫": CircleX, "❓": CircleHelp, "➕": Plus, "➖": Minus,
  "🔥": Flame, "🚀": Rocket, "💡": Lightbulb, "🎯": Target, "⭐": Star, "🌟": Star, "✨": Sparkles, "🏆": Trophy, "🥇": Medal,
  "🏅": Medal, "🥈": Medal, "🥉": Medal, "🎉": PartyPopper, "💪": Dumbbell, "🎁": Gift, "💝": Heart, "❤": Heart, "💚": Heart,
  "💜": Heart, "👏": ThumbsUp, "👍": ThumbsUp, "👎": ThumbsDown, "🤝": Handshake, "👋": Hand,
  "📈": TrendingUp, "💹": TrendingUp, "📉": TrendingDown, "🎢": TrendingUp, "📊": Boxes, "💰": Coins, "🪙": Coins, "💶": Banknote,
  "💸": HandCoins, "💳": CreditCard, "🏦": Landmark, "🧾": Receipt, "🧮": Calculator, "🐷": PiggyBank, "🏷": Tag,
  "🏢": Building2, "🏪": Store, "🏬": Store, "🏠": Building2, "💼": BriefcaseBusiness, "🧑‍💼": BriefcaseBusiness, "🛒": ShoppingCart,
  "🛍": ShoppingBag, "📦": Package, "⚙": Settings, "🛠": Wrench, "🔧": Wrench, "🧰": Wrench, "⚖": Scale, "🛡": Shield,
  "👥": Users, "🧑‍🤝‍🧑": Users, "👨‍👩‍👧": Users, "👤": User, "🧒": User, "🧑": User, "🧓": User, "🧑‍💻": Laptop, "🧑‍🏫": GraduationCap,
  "👩‍🏫": GraduationCap, "🎓": GraduationCap, "🎒": School, "🏫": School, "📚": BookOpen, "📖": BookOpen, "📘": BookOpen, "📒": BookOpen,
  "📝": PencilLine, "✏": PencilLine, "✍": PencilLine, "📋": ClipboardList, "🧪": ClipboardList, "📅": CalendarDays, "🗓": CalendarDays,
  "📣": Megaphone, "🎤": Mic, "💬": MessageCircle, "🗺": Map, "🔍": Search, "🌐": Globe, "🇪🇺": Globe, "🔗": Link2, "📬": Inbox,
  "📭": Inbox, "📧": Mail, "🔔": Bell, "🔕": BellOff, "🤖": Bot, "🧠": Lightbulb, "🏁": Flag, "🆕": Sparkles, "🤏": Minus,
  "🗑": Trash2, "🧹": Trash2, "🌱": Leaf, "♻": Recycle, "☀": Sun, "🌧": CloudRain, "🌙": Moon, "⚡": Flame,
  "📱": Laptop, "💻": Laptop, "🎮": Gamepad2, "🎧": Gamepad2, "🎬": Clapperboard, "🎥": Camera, "📷": Camera, "🎨": Palette,
  "🖌": Paintbrush, "🧩": Puzzle, "🧸": Puzzle, "🎪": Ticket, "🎫": Ticket, "🎄": Gift, "⚽": Volleyball, "🎽": Shirt, "👕": Shirt,
  "🥊": Flag, "🐞": Bug, "🚌": Bus, "🚗": Car, "🚕": Car, "🐕": Dog, "🍎": Apple, "🍔": CookingPot, "🧁": CookingPot,
  "🍪": CookingPot, "🥐": CookingPot, "🍫": CookingPot, "🍦": IceCreamCone, "🧃": CupSoda, "🥤": CupSoda, "🧼": Sparkles,
  "😠": CircleAlert, "😤": CircleAlert, "😕": CircleAlert, "😴": Moon, "😌": Smile, "😊": Smile, "😐": Minus, "🦄": BadgeCheck,
  "📄": FileText, "🪦": CircleX,
};

const bare = (e: string) => e.replace(/\uFE0F/g, "").trim();

// As tall as the text around it, so a class such as text-4xl sets its size.
export function Glyph({ e, className = "" }: { e: string | null | undefined; className?: string }) {
  if (!e) return null;
  const Icon = ICONS[bare(e)] ?? CircleDot;
  return <Icon strokeWidth={1.6} aria-hidden="true" className={`inline-block h-[1.1em] w-[1.1em] shrink-0 align-[-0.18em] ${className}`} />;
}

// The KidsCoins symbol: a coin with a K, in the colour of the text.
export function Coin({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label="KidsCoins" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={`inline-block h-[1em] w-[1em] shrink-0 align-[-0.13em] ${className}`}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M9.3 7.6v8.8M15 7.6l-5.7 5M11.4 10.9l3.8 5.5" />
    </svg>
  );
}

const EMOJI = /((?:\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}])[\uFE0F\u200D\u{1F3FB}-\u{1F3FF}\p{Extended_Pictographic}]*)/u;

// A text that comes from data: the coin becomes the symbol, other emojis go.
export function rich(text: string | null | undefined): ReactNode {
  if (!text) return text;
  const parts = text.split(EMOJI);
  if (parts.length === 1) return text;
  return parts.map((p, i) => {
    if (i % 2 === 0) return parts[i - 1] && parts[i - 1] !== "🪙" ? p.replace(/^ /, "") : p;
    if (p === "🪙") return <Coin key={i} />;
    return /^[©®™↔]/.test(p) ? p : null;
  });
}
