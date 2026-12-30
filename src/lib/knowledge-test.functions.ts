import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { getAdminClient } from "./supabase-admin.server";
import { POST_TEST_AFTER_LESSONS, TEST_QUESTIONS, TEST_TOTAL, TEST_VERSION, scoreAxes, scoreTest } from "./knowledge-test";

// The test before and after the lessons (src/lib/knowledge-test.ts). The
// child sends the answers; the server scores them and keeps one row per
// child, kind and version in jfb_knowledge_tests, so nobody can write a score.

// axes: right answers in each axis, in the order of TEST_AXES.
export type TestResult = { score: number; axes: number[]; total: number; confidence: number; created_at: string };

export type TestStatus =
  | { ok: false; reason: "login" | "not_child" | "waiting_consent" }
  | {
      ok: true;
      pre: TestResult | null;
      post: TestResult | null;
      lessonsDone: number;
      postOpen: boolean;
      postAfterLessons: number;
    };

type ChildRow = { id: string; class_id: string | null; parent_consent: string | null };

async function currentChild() {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
  const user = await getUserFromRequest(getRequest());
  if (!user) return { error: "login" as const };
  const admin = getAdminClient();
  const { data } = await admin
    .from("jfb_children")
    .select("id, class_id, parent_consent" as never)
    .eq("user_id", user.id)
    .maybeSingle();
  const child = data as ChildRow | null;
  if (!child) return { error: "not_child" as const };
  if (child.parent_consent === "pending") return { error: "waiting_consent" as const };
  return { admin, child };
}

type Admin = ReturnType<typeof getAdminClient>;

async function loadState(admin: Admin, child: ChildRow) {
  const [tests, lessons, klass] = await Promise.all([
    admin.from("jfb_knowledge_tests" as never).select("kind, answers, score, total, confidence, created_at")
      .eq("child_id" as never, child.id as never)
      .eq("version" as never, TEST_VERSION as never),
    admin.from("jfb_lesson_progress").select("lesson_id").eq("child_id", child.id),
    child.class_id
      ? admin.from("jfb_classes").select("post_test_open" as never).eq("id", child.class_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const rows = (tests.data ?? []) as unknown as (Omit<TestResult, "axes"> & { kind: "pre" | "post"; answers: number[] })[];
  const pick = (kind: "pre" | "post") => {
    const r = rows.find((t) => t.kind === kind);
    return r ? { score: r.score, axes: scoreAxes(r.answers), total: r.total, confidence: r.confidence, created_at: r.created_at } : null;
  };
  const lessonsDone = new Set(((lessons.data ?? []) as { lesson_id: string }[]).map((l) => l.lesson_id)).size;
  const classOpen = Boolean((klass.data as { post_test_open?: boolean } | null)?.post_test_open);
  return { pre: pick("pre"), post: pick("post"), lessonsDone, postOpen: classOpen || lessonsDone >= POST_TEST_AFTER_LESSONS };
}

export const getTestStatus = createServerFn({ method: "POST" }).handler(async (): Promise<TestStatus> => {
  const me = await currentChild();
  if ("error" in me) return { ok: false, reason: me.error! };
  const state = await loadState(me.admin, me.child);
  return { ok: true, ...state, postAfterLessons: POST_TEST_AFTER_LESSONS };
});

const submitSchema = z.object({
  kind: z.enum(["pre", "post"]),
  // One answer per question: an option, or options.length for «Δεν ξέρω ακόμη».
  answers: z.array(z.number().int().min(0).max(5)).length(TEST_TOTAL),
  confidence: z.number().int().min(1).max(5),
});

export type SubmitTestResult =
  | { ok: true; score: number; axes: number[]; total: number; pre: TestResult | null; review: { correct: number; chosen: number }[] | null }
  | { ok: false; reason: "login" | "not_child" | "waiting_consent" | "done" | "not_open" | "no_pre" | "failed" };

export const submitTest = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof submitSchema>) => submitSchema.parse(data))
  .handler(async ({ data }): Promise<SubmitTestResult> => {
    const me = await currentChild();
    if ("error" in me) return { ok: false, reason: me.error! };
    const { admin, child } = me;
    const state = await loadState(admin, child);
    if (data.kind === "pre" && state.pre) return { ok: false, reason: "done" };
    if (data.kind === "post") {
      if (state.post) return { ok: false, reason: "done" };
      if (!state.pre) return { ok: false, reason: "no_pre" };
      if (!state.postOpen) return { ok: false, reason: "not_open" };
    }
    // An answer past the options counts as «Δεν ξέρω ακόμη».
    const answers = data.answers.map((a, i) => Math.min(a, TEST_QUESTIONS[i]!.options.length));
    const score = scoreTest(answers);
    const { error } = await admin.from("jfb_knowledge_tests" as never).insert({
      child_id: child.id,
      kind: data.kind,
      version: TEST_VERSION,
      answers,
      score,
      total: TEST_TOTAL,
      confidence: data.confidence,
      lessons_done: state.lessonsDone,
      class_id: child.class_id,
    } as never);
    if (error) {
      if (/duplicate|unique/i.test(error.message)) return { ok: false, reason: "done" };
      console.error("knowledge test save failed", error.message);
      return { ok: false, reason: "failed" };
    }
    // The right answers are shown only after the final test, so the first
    // test does not teach the second one.
    const review = data.kind === "post" ? TEST_QUESTIONS.map((q, i) => ({ correct: q.correct, chosen: answers[i]! })) : null;
    return { ok: true, score, axes: scoreAxes(answers), total: TEST_TOTAL, pre: data.kind === "post" ? state.pre : null, review };
  });
