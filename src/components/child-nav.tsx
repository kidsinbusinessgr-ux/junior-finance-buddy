import { Link } from "@tanstack/react-router";
import { BookOpen, Home, NotebookPen, Target, TrendingUp } from "lucide-react";

// The child's bottom menu, the same on every child page. Real money (euros)
// lives in «Χρήματα» and «Στόχοι»; KidsCoins only in «Επενδύσεις».
const ITEMS = [
  { label: "Αρχική", to: "/child-dashboard" as const, icon: Home },
  { label: "Μάθε", to: "/learn" as const, icon: BookOpen },
  { label: "Χρήματα", to: "/money" as const, icon: NotebookPen },
  { label: "Στόχοι", to: "/goals" as const, icon: Target },
  { label: "Επενδύσεις", to: "/investments" as const, icon: TrendingUp },
];

export type ChildNavKey = (typeof ITEMS)[number]["to"];

export function ChildNav({ active }: { active?: ChildNavKey }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border bg-card px-2 py-3 shadow-lg">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = item.to === active;
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={isActive ? "page" : undefined}
            className={`flex flex-col items-center gap-1 rounded-xl px-3 py-1 transition-colors ${
              isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon size={22} strokeWidth={isActive ? 2.5 : 1.8} />
            <span className={`text-[10px] font-black ${isActive ? "text-primary" : ""}`}>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
