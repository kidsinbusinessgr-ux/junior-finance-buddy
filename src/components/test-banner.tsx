import { ClipboardList } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { TEST_MINUTES, TEST_TOTAL } from "@/lib/knowledge-test";
import { getTestStatus, type TestStatus } from "@/lib/knowledge-test.functions";

// On the lessons page: asks the child to take the first test before the
// lessons, and the final test once it opens. Shows nothing otherwise, and
// nothing to parents and teachers.
export function TestBanner({ childId }: { childId: string | null | undefined }) {
  const [status, setStatus] = useState<TestStatus | null>(null);
  useEffect(() => {
    if (!childId) return;
    getTestStatus()
      .then(setStatus)
      .catch(() => setStatus(null));
  }, [childId]);

  if (!status?.ok) return null;
  const kind = !status.pre ? "pre" : !status.post && status.postOpen ? "post" : null;
  if (!kind) return null;

  return (
    <div className="mb-10 flex flex-wrap items-center gap-4 rounded-2xl border-2 border-[#7B3FF2] bg-[#EFE7FF] p-5">
      <ClipboardList size={32} strokeWidth={1.5} className="shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-[200px] flex-1">
        <p className="text-lg font-black">{kind === "pre" ? "Πριν ξεκινήσεις: το τεστ γνώσεων" : "Το τελικό τεστ άνοιξε!"}</p>
        <p className="text-sm text-muted-foreground">
          {kind === "pre"
            ? `${TEST_TOTAL} ερωτήσεις, περίπου ${TEST_MINUTES} λεπτά. Δεν παίρνεις βαθμό: στο τέλος θα το ξανακάνεις και θα δεις πόσα έμαθες.`
            : "Κάνε ξανά τις ίδιες ερωτήσεις και δες πόσα έμαθες."}
        </p>
      </div>
      <Link to="/test">
        <Button className="rounded-full px-6">{kind === "pre" ? "Κάνε το τεστ →" : "Τελικό τεστ →"}</Button>
      </Link>
    </div>
  );
}
