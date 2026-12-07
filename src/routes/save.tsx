import { createFileRoute, redirect } from "@tanstack/react-router";

// The /save page was removed: savings goals (and the goal card) live on
// /goals and the saving lesson is lesson 3. The menu's «Αποταμίευση» and old
// links open /goals.
export const Route = createFileRoute("/save")({
  beforeLoad: () => {
    throw redirect({ to: "/goals", replace: true });
  },
});
