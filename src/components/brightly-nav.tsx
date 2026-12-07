import { freeLaunchActive } from "@/lib/launch";
import { useState, useEffect } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import logoImg from "@/assets/logo-kidsinbusiness_1.png";
import { supabase } from "@/integrations/supabase/client";

type BrightlyNavProps = {
  active?: "pricing" | "earn" | "spend" | "save" | "invest" | "learn" | "dashboard" | "build" | "startups";
  tone?: "light" | "dark";
};

const navigation = [
  { label: "Αρχική", to: "/" as const, key: "home" },
  ...(freeLaunchActive() ? [] : [{ label: "Πλάνα", to: "/pricing" as const, key: "pricing" }]),
  // Same path as the lessons: learn, then spend, save, invest, then the startup.
  { label: "Μαθήματα", to: "/learn" as const, key: "learn" },
  { label: "Έξοδα", to: "/spend" as const, key: "spend" },
  { label: "Αποταμίευση", to: "/goals" as const, key: "save" },
  { label: "Επενδύσεις", to: "/stocks" as const, key: "invest" },
  { label: "Φτιάξε startup", to: "/build" as const, key: "build" },
  { label: "Startups", to: "/startups/" as const, key: "startups" },
];

export function BrightlyNav({ active, tone = "dark" }: BrightlyNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isChild, setIsChild] = useState(false);
  const router = useRouter();

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.navigate({ to: "/" });
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setIsLoggedIn(!!session);
      // A child's "Πίνακας" is the child's home, not the parent's board.
      if (session) {
        supabase.from("jfb_children").select("id").eq("user_id", session.user.id).maybeSingle().then(({ data }) => setIsChild(!!data));
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(!!session);
    });
    return () => subscription.unsubscribe();
  }, []);
  const dark = tone === "dark";
  const navText = dark ? "text-primary-foreground" : "text-foreground";
  const menuButton = dark
    ? "text-primary-foreground hover:bg-primary/20"
    : "text-foreground hover:bg-secondary";

  return (
    <header className={`relative z-30 flex items-center justify-between gap-6 ${navText}`}>
      <Link to="/" aria-label="Kids in Business αρχική">
        <img src={logoImg} alt="Kids in Business" className="h-10 w-auto" />
      </Link>
      <nav className="hidden items-center gap-7 text-sm lg:flex" aria-label="Κύρια πλοήγηση">
        {navigation.map((item) => (
          <Link
            key={item.key}
            to={item.to}
            className={active === item.key ? "font-black underline decoration-2 underline-offset-8" : "transition-opacity hover:opacity-70"}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="hidden items-center gap-7 lg:flex">
        <Link className="flex items-center gap-2 text-sm transition-opacity hover:opacity-70" to={isChild ? "/child-dashboard" : "/parent-dashboard"}><LayoutDashboard size={16} /> Πίνακας</Link>
        {!isLoggedIn && <Link className="text-sm transition-opacity hover:opacity-70" to="/login">Σύνδεση</Link>}
        {!isLoggedIn && <Link to="/signup" className="inline-flex h-12 items-center justify-center rounded-full bg-primary px-8 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">Ξεκίνα τώρα</Link>}
        {isLoggedIn && <button onClick={handleSignOut} className="flex items-center gap-1.5 text-sm transition-opacity hover:opacity-70"><LogOut size={15} /> Αποσύνδεση</button>}
      </div>
      <Button onClick={() => setMenuOpen((open) => !open)} variant="ghost" size="icon" className={`lg:hidden ${menuButton}`} aria-label="Άνοιγμα μενού">
        {menuOpen ? <X /> : <Menu />}
      </Button>
      {menuOpen ? (
        <nav className="absolute right-0 top-16 grid w-60 gap-1 rounded-lg bg-card p-4 text-card-foreground shadow-xl lg:hidden" aria-label="Πλοήγηση κινητού">
          {navigation.map((item) => (
            <Link key={item.key} to={item.to} onClick={() => setMenuOpen(false)} className={`rounded-md px-3 py-2 hover:bg-secondary ${active === item.key ? "font-black" : ""}`}>
              {item.label}
            </Link>
          ))}
          <Link to={isChild ? "/child-dashboard" : "/parent-dashboard"} onClick={() => setMenuOpen(false)} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-secondary"><LayoutDashboard size={16} /> {isChild ? "Η αρχική μου" : "Πίνακας γονιού"}</Link>
          {!isLoggedIn && <Link to="/login" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-secondary">Σύνδεση</Link>}
          {!isLoggedIn && <Link to="/signup" onClick={() => setMenuOpen(false)} className="mt-2 rounded-full bg-primary px-3 py-3 text-center font-bold text-primary-foreground">Ξεκίνα τώρα</Link>}
          {isLoggedIn && <button onClick={handleSignOut} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-secondary text-sm"><LogOut size={15} /> Αποσύνδεση</button>}
        </nav>
      ) : null}
    </header>
  );
}

