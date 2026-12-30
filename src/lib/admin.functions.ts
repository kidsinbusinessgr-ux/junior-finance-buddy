import { createServerFn } from "@tanstack/react-start";
import { QUESTIONS_PER_AXIS, TEST_AXES, TEST_QUESTIONS, TEST_TOTAL, TEST_VERSION, scoreAxes } from "./knowledge-test";

// Founder dashboard numbers (/admin). Only signed-in accounts whose email is
// in the ADMIN_EMAILS environment variable (comma-separated) get them. The
// counts are read with the service role on the server, so they cover every
// family, and nothing about the check lives in the browser.

export type AdminStats = {
  totalParents: number;
  totalChildren: number;
  activeChildren7d: number;
  activeChildren30d: number;
  totalChoresApproved: number;
  totalCoinsGiven: number;
  waitlistCount: number;
  bookRegistrations: number;
  parentsWithChildren: number;
  newParentsThisMonth: number;
  newChildrenThisMonth: number;
};

export type BetaStats = {
  parentsFromBook: number;
  parentsWithConsent: number;
  startups: number;
  startupsByKids: number;
  decisions: number;
  decisions7d: number;
  pledges: number;
  pledgedCoins: number;
  stockHolders: number;
  lessonsDone: number;
  feedbackCount: number;
};

export type SchoolClassStats = {
  name: string;
  teacher: string;
  school: string | null;
  students: number;
  consent_given: number;
  consent_pending: number;
  active7d: number;
  lessons: number;
};

export type SchoolStats = {
  teachers: number;
  classes: number;
  students: number;
  consentGiven: number;
  consentPending: number;
  active7d: number;
  active30d: number;
  newThisMonth: number;
  lessonsDone: number;
  startups: number;
  decisions: number;
  stockHolders: number;
  familyParents: number;
  familyChildren: number;
  perClass: SchoolClassStats[];
};

// A child who entered the book's code on app.kidsinbusiness.gr. The parent's
// email is shown masked (ma***@gmail.com): enough to tell sign-ups apart.
export type BookRegistrationItem = {
  id: string;
  child_name: string;
  child_age: number | null;
  parent_email: string;
  registered_at: string;
};

// Pre-registrations for 2027–28 (/preregister). Family emails are masked;
// a school's contact email is shown in full so the founder can reply.
export type PreregItem = {
  id: string;
  kind: "family" | "school";
  plan: string;
  email: string;
  name: string | null;
  school_name: string | null;
  students: number | null;
  note: string | null;
  source: string | null;
  status: string;
  created_at: string;
};

function maskEmail(email: string | null): string {
  if (!email || !email.includes("@")) return "—";
  const [user, domain] = email.split("@");
  return `${(user ?? "").slice(0, 2)}***@${domain}`;
}

// The knowledge test before and after the lessons (src/lib/knowledge-test.ts).
// "pairs" are children with both tests; the averages and the per-question
// numbers are over them, so the two sides compare the same children.
export type KnowledgeTestStats = {
  pre: number;
  preBeforeLessons: number;
  post: number;
  pairs: number;
  avgPrePct: number;
  avgPostPct: number;
  improved: number;
  avgConfidencePre: number;
  avgConfidencePost: number;
  perAxis: { id: string; label: string; prePct: number; postPct: number }[];
  perQuestion: { id: string; axis: string; text: string; prePct: number; postPct: number }[];
};

type TestRow = { child_id: string; kind: "pre" | "post"; answers: number[]; score: number; confidence: number; lessons_done: number };

function knowledgeTestStats(rows: TestRow[]): KnowledgeTestStats {
  const pre = new Map<string, TestRow>();
  const post = new Map<string, TestRow>();
  for (const r of rows) (r.kind === "pre" ? pre : post).set(r.child_id, r);
  const pairs = [...post.values()].filter((p) => pre.has(p.child_id)).map((p) => [pre.get(p.child_id)!, p] as const);
  const n = pairs.length;
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const pct = (x: number) => Math.round(x * 100);
  const round1 = (x: number) => Math.round(x * 10) / 10;
  return {
    pre: pre.size,
    preBeforeLessons: [...pre.values()].filter((r) => r.lessons_done === 0).length,
    post: post.size,
    pairs: n,
    avgPrePct: pct(avg(pairs.map(([a]) => a.score)) / TEST_TOTAL),
    avgPostPct: pct(avg(pairs.map(([, b]) => b.score)) / TEST_TOTAL),
    improved: pairs.filter(([a, b]) => b.score > a.score).length,
    avgConfidencePre: round1(avg(pairs.map(([a]) => a.confidence))),
    avgConfidencePost: round1(avg(pairs.map(([, b]) => b.confidence))),
    perAxis: TEST_AXES.map((a, i) => ({
      id: a.id,
      label: a.label,
      prePct: pct(avg(pairs.map(([p]) => scoreAxes(p.answers)[i]!)) / QUESTIONS_PER_AXIS),
      postPct: pct(avg(pairs.map(([, p]) => scoreAxes(p.answers)[i]!)) / QUESTIONS_PER_AXIS),
    })),
    perQuestion: TEST_QUESTIONS.map((q, i) => ({
      id: q.id,
      axis: TEST_AXES.find((a) => a.id === q.axis)!.label,
      text: q.text,
      prePct: n ? pct(pairs.filter(([a]) => a.answers[i] === q.correct).length / n) : 0,
      postPct: n ? pct(pairs.filter(([, b]) => b.answers[i] === q.correct).length / n) : 0,
    })),
  };
}

export type FeedbackItem = {
  id: string;
  role: "parent" | "child";
  name: string;
  page: string | null;
  message: string;
  created_at: string;
};

export type AdminStatsResult =
  | { ok: true; stats: AdminStats; beta: BetaStats | null; schools: SchoolStats | null; feedback: FeedbackItem[]; bookRecent: BookRegistrationItem[]; tests: KnowledgeTestStats | null; prereg: PreregItem[] | null }
  | { ok: false; reason: "login" | "forbidden" | "failed"; email?: string };

export function adminEmails(): string[] {
  return (process.env["ADMIN_EMAILS"] ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export const getAdminStats = createServerFn({ method: "POST" }).handler(
  async (): Promise<AdminStatsResult> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
    const user = await getUserFromRequest(getRequest());
    if (!user) return { ok: false, reason: "login" };
    const email = (user.email ?? "").toLowerCase();
    if (!email || !adminEmails().includes(email)) return { ok: false, reason: "forbidden", email };

    const db = getAdminClient();
    const now = new Date();
    const day = 24 * 60 * 60 * 1000;
    const sevenDaysAgo = new Date(now.getTime() - 7 * day).toISOString().slice(0, 10);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * day).toISOString().slice(0, 10);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const count = { count: "exact" as const, head: true };

    try {
      const [
        parents, children, active7, active30, chores, coins,
        waitlist, book, childParents, newParents, newChildren,
      ] = await Promise.all([
        db.from("jfb_parents").select("*", count).neq("role", "teacher"),
        db.from("jfb_children").select("*", count),
        db.from("jfb_children").select("*", count).gte("last_login_date", sevenDaysAgo),
        db.from("jfb_children").select("*", count).gte("last_login_date", thirtyDaysAgo),
        db.from("jfb_chore_submissions").select("*", count).eq("status", "approved"),
        db.from("jfb_transactions").select("amount").gt("amount", 0),
        db.from("waitlist").select("*", count),
        db.from("book_registrations").select("*", count),
        db.from("jfb_children").select("parent_id").is("class_id" as never, null),
        db.from("jfb_parents").select("*", count).neq("role", "teacher").gte("created_at", startOfMonth),
        db.from("jfb_children").select("*", count).gte("created_at", startOfMonth),
      ]);

      const failed = [parents, children, active7, active30, chores, coins, waitlist, book, childParents, newParents, newChildren]
        .find((r) => r.error);
      if (failed?.error) {
        console.error("admin stats failed", failed.error.message);
        return { ok: false, reason: "failed" };
      }

      // Beta and school numbers and the latest feedback. If these fail the main numbers still show.
      const [betaRes, schoolRes, fbRes, bookRes, testRes, preregRes] = await Promise.all([
        db.rpc("jfb_admin_beta_stats" as never),
        db.rpc("jfb_admin_school_stats" as never),
        db.from("jfb_feedback" as never).select("id, user_id, role, page, message, created_at")
          .order("created_at", { ascending: false }).limit(50),
        db.from("book_registrations").select("id, child_name, child_age, parent_email, registered_at")
          .order("registered_at", { ascending: false }).limit(20),
        db.from("jfb_knowledge_tests" as never).select("child_id, kind, answers, score, confidence, lessons_done")
          .eq("version" as never, TEST_VERSION as never),
        db.from("jfb_preregistrations" as never)
          .select("id, kind, plan, email, name, school_name, students, note, source, status, created_at")
          .order("created_at", { ascending: false }).limit(500),
      ]);
      if (preregRes.error) console.error("admin preregistrations failed", preregRes.error.message);
      const prereg = preregRes.error ? null : ((preregRes.data ?? []) as unknown as PreregItem[])
        .map((r) => (r.kind === "family" ? { ...r, email: maskEmail(r.email) } : r));
      if (testRes.error) console.error("admin knowledge tests failed", testRes.error.message);
      const tests = testRes.error ? null : knowledgeTestStats((testRes.data ?? []) as unknown as TestRow[]);
      if (bookRes.error) console.error("admin book registrations failed", bookRes.error.message);
      const bookRecent: BookRegistrationItem[] = ((bookRes.data ?? []) as {
        id: string; child_name: string | null; child_age: number | null; parent_email: string | null; registered_at: string;
      }[]).map((r) => ({ ...r, child_name: r.child_name ?? "—", parent_email: maskEmail(r.parent_email) }));
      if (betaRes.error) console.error("admin beta stats failed", betaRes.error.message);
      if (schoolRes.error) console.error("admin school stats failed", schoolRes.error.message);
      if (fbRes.error) console.error("admin feedback failed", fbRes.error.message);
      const fbRows = ((fbRes.data ?? []) as unknown) as (Omit<FeedbackItem, "name"> & { user_id: string })[];
      const ids = [...new Set(fbRows.map((r) => r.user_id))];
      const names = new Map<string, string>();
      if (ids.length) {
        const [kids, parentsRes] = await Promise.all([
          db.from("jfb_children").select("user_id, name").in("user_id", ids),
          db.from("jfb_parents").select("user_id, name").in("user_id", ids),
        ]);
        for (const r of [...(kids.data ?? []), ...(parentsRes.data ?? [])] as { user_id: string | null; name: string | null }[]) {
          if (r.user_id) names.set(r.user_id, r.name ?? "");
        }
      }
      const feedback: FeedbackItem[] = fbRows.map(({ user_id, ...r }) => ({ ...r, name: names.get(user_id) || "—" }));

      const totalCoinsGiven = ((coins.data ?? []) as { amount: number }[]).reduce((s, t) => s + t.amount, 0);
      const parentsWithChildren = new Set(
        ((childParents.data ?? []) as { parent_id: string | null }[]).map((c) => c.parent_id).filter(Boolean),
      ).size;

      return {
        ok: true,
        beta: betaRes.error ? null : (betaRes.data as unknown as BetaStats),
        schools: schoolRes.error ? null : (schoolRes.data as unknown as SchoolStats),
        feedback,
        bookRecent,
        tests,
        prereg,
        stats: {
          totalParents: parents.count ?? 0,
          totalChildren: children.count ?? 0,
          activeChildren7d: active7.count ?? 0,
          activeChildren30d: active30.count ?? 0,
          totalChoresApproved: chores.count ?? 0,
          totalCoinsGiven,
          waitlistCount: waitlist.count ?? 0,
          bookRegistrations: book.count ?? 0,
          parentsWithChildren,
          newParentsThisMonth: newParents.count ?? 0,
          newChildrenThisMonth: newChildren.count ?? 0,
        },
      };
    } catch (e) {
      console.error("admin stats failed", e);
      return { ok: false, reason: "failed" };
    }
  },
);

// The founder moves a school's pre-registration along: new → contacted →
// signed / declined. Schools marked "signed" lower the public founding-school
// counter ("X of 5 left"). Admin only, checked on the server like the stats.
const PREREG_STATUSES = ["new", "contacted", "signed", "declined"] as const;
export type PreregStatus = (typeof PREREG_STATUSES)[number];

export const setPreregStatus = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; status: PreregStatus }) => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!data || typeof data.id !== "string" || !uuid.test(data.id)) throw new Error("bad id");
    if (!PREREG_STATUSES.includes(data.status)) throw new Error("bad status");
    return { id: data.id, status: data.status };
  })
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; reason: "login" | "forbidden" | "failed" }> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
    const user = await getUserFromRequest(getRequest());
    if (!user) return { ok: false, reason: "login" };
    if (!adminEmails().includes((user.email ?? "").toLowerCase())) return { ok: false, reason: "forbidden" };
    const { error } = await getAdminClient()
      .from("jfb_preregistrations" as never)
      .update({ status: data.status } as never)
      .eq("id" as never, data.id as never)
      .eq("kind" as never, "school" as never);
    if (error) {
      console.error("prereg status failed", error.message);
      return { ok: false, reason: "failed" };
    }
    return { ok: true };
  });

// School licences per class (/admin). While valid, every student of the class
// has every lesson open (jfb_has_class_licence). Admin only.
export type ClassLicenceItem = {
  id: string;
  name: string;
  teacher: string;
  school: string | null;
  students: number;
  valid_until: string | null;
};

async function requireAdmin() {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
  const user = await getUserFromRequest(getRequest());
  if (!user) return { db: null, reason: "login" as const };
  if (!adminEmails().includes((user.email ?? "").toLowerCase())) return { db: null, reason: "forbidden" as const };
  return { db: getAdminClient(), reason: null };
}

export const listClassLicences = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ ok: true; classes: ClassLicenceItem[] } | { ok: false; reason: "login" | "forbidden" | "failed" }> => {
    const { db, reason } = await requireAdmin();
    if (!db) return { ok: false, reason: reason! };
    const [classes, teachers, kids, licences] = await Promise.all([
      db.from("jfb_classes" as never).select("id, name, teacher_id, created_at").order("created_at", { ascending: false }),
      db.from("jfb_parents").select("id, name, school").eq("role", "teacher"),
      db.from("jfb_children").select("class_id").not("class_id" as never, "is", null),
      db.from("jfb_class_licences" as never).select("class_id, valid_until"),
    ]);
    const failed = [classes, teachers, kids, licences].find((r) => r.error);
    if (failed?.error) {
      console.error("class licences failed", failed.error.message);
      return { ok: false, reason: "failed" };
    }
    const t = new Map(((teachers.data ?? []) as { id: string; name: string | null; school: string | null }[]).map((r) => [r.id, r]));
    const counts = new Map<string, number>();
    for (const k of (kids.data ?? []) as unknown as { class_id: string }[]) counts.set(k.class_id, (counts.get(k.class_id) ?? 0) + 1);
    const lic = new Map(((licences.data ?? []) as unknown as { class_id: string; valid_until: string }[]).map((r) => [r.class_id, r.valid_until]));
    return {
      ok: true,
      classes: ((classes.data ?? []) as unknown as { id: string; name: string; teacher_id: string }[]).map((c) => ({
        id: c.id,
        name: c.name,
        teacher: t.get(c.teacher_id)?.name ?? "—",
        school: t.get(c.teacher_id)?.school ?? null,
        students: counts.get(c.id) ?? 0,
        valid_until: lic.get(c.id) ?? null,
      })),
    };
  },
);

export const setClassLicence = createServerFn({ method: "POST" })
  .inputValidator((data: { classId: string; validUntil: string | null }) => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!data || typeof data.classId !== "string" || !uuid.test(data.classId)) throw new Error("bad id");
    if (data.validUntil !== null && !/^20\d\d-\d\d-\d\d$/.test(data.validUntil)) throw new Error("bad date");
    return { classId: data.classId, validUntil: data.validUntil };
  })
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; reason: "login" | "forbidden" | "failed" }> => {
    const { db, reason } = await requireAdmin();
    if (!db) return { ok: false, reason: reason! };
    const { error } = data.validUntil
      ? await db.from("jfb_class_licences" as never).upsert(
          { class_id: data.classId, valid_until: data.validUntil, updated_at: new Date().toISOString() } as never,
          { onConflict: "class_id" },
        )
      : await db.from("jfb_class_licences" as never).delete().eq("class_id" as never, data.classId as never);
    if (error) {
      console.error("set class licence failed", error.message);
      return { ok: false, reason: "failed" };
    }
    return { ok: true };
  });
