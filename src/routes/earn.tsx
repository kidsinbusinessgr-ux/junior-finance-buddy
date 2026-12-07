import { createFileRoute, redirect } from "@tanstack/react-router";

// The /earn page (chores that gave KidsCoins) was removed: children no longer
// earn KidsCoins from chores, and real money lives in the euro ledger (/money).
// Old links go to the home page.
export const Route = createFileRoute("/earn")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
