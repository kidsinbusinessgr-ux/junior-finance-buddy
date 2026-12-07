import { createFileRoute, redirect } from "@tanstack/react-router";

// The /invest page was removed: the menu's «Επενδύσεις» opens /stocks.
// Old links go there too.
export const Route = createFileRoute("/invest")({
  beforeLoad: () => {
    throw redirect({ to: "/stocks", replace: true });
  },
});
