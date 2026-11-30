import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { PRIVACY_VERSION } from "./privacy-version";

// Parental consent for school students: the page /consent?t=<token> that the
// parent opens from the email, and the teacher's «send again».
// See src/lib/consent.server.ts and migration 20261130180000.

const tokenSchema = z.object({ token: z.string().min(20).max(100) });

export type ConsentInfo =
  | { ok: true; status: "pending" | "given"; childName: string; className: string; teacherName: string; school: string | null }
  | { ok: false };

async function findByToken(token: string) {
  const { getAdminClient } = await import("./supabase-admin.server");
  const { hashToken } = await import("./consent.server");
  const admin = getAdminClient();
  const { data } = await admin
    .from("jfb_parent_consents" as never)
    .select("id, child_id, status")
    .eq("token_hash" as never, hashToken(token) as never)
    .maybeSingle();
  return { admin, row: data as { id: string; child_id: string; status: "pending" | "given" } | null };
}

export const getConsentInfo = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof tokenSchema>) => tokenSchema.parse(data))
  .handler(async ({ data }): Promise<ConsentInfo> => {
    const { admin, row } = await findByToken(data.token);
    if (!row) return { ok: false };
    const { data: info } = await admin
      .from("jfb_children")
      .select("name, jfb_classes(name, jfb_parents(name, school))" as never)
      .eq("id", row.child_id)
      .maybeSingle();
    const c = info as unknown as { name: string; jfb_classes: { name: string; jfb_parents: { name: string; school: string | null } | null } | null } | null;
    if (!c) return { ok: false };
    return {
      ok: true,
      status: row.status,
      childName: c.name,
      className: c.jfb_classes?.name ?? "",
      teacherName: c.jfb_classes?.jfb_parents?.name ?? "",
      school: c.jfb_classes?.jfb_parents?.school ?? null,
    };
  });

const decideSchema = tokenSchema.extend({ agree: z.boolean(), isParent: z.literal(true) });

export type DecideResult = { ok: true; agreed: boolean } | { ok: false };

export const decideConsent = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof decideSchema>) => decideSchema.parse(data))
  .handler(async ({ data }): Promise<DecideResult> => {
    const { admin, row } = await findByToken(data.token);
    if (!row) return { ok: false };
    if (row.status === "given") return { ok: true, agreed: true };

    if (!data.agree) {
      const { deleteStudent } = await import("./consent.server");
      await deleteStudent(admin, row.child_id);
      return { ok: true, agreed: false };
    }

    const now = new Date().toISOString();
    const { error: childErr } = await admin
      .from("jfb_children")
      .update({ parent_consent: "given", parent_consent_at: now, parent_consent_version: PRIVACY_VERSION } as never)
      .eq("id", row.child_id);
    if (childErr) {
      console.error("consent child update failed", childErr.message);
      return { ok: false };
    }
    // Keep the date and the policy version; the parent's email is no longer needed.
    await admin
      .from("jfb_parent_consents" as never)
      .update({ status: "given", decided_at: now, policy_version: PRIVACY_VERSION, parent_email: null } as never)
      .eq("id" as never, row.id as never);
    return { ok: true, agreed: true };
  });

const resendSchema = z.object({ childId: z.string().uuid(), parentEmail: z.string().trim().email().max(200).optional() });

export type ResendResult =
  | { ok: true }
  | { ok: false; reason: "login" | "not_teacher" | "not_configured" | "too_many" | "too_soon" | "failed" };

/** The teacher sends the email again, optionally to a corrected address. */
export const resendConsent = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof resendSchema>) => resendSchema.parse(data))
  .handler(async ({ data }): Promise<ResendResult> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
    const { sendConsentRequest } = await import("./consent.server");
    const user = await getUserFromRequest(getRequest());
    if (!user) return { ok: false, reason: "login" };

    const admin = getAdminClient();
    const [{ data: teacher }, { data: child }] = await Promise.all([
      admin.from("jfb_parents").select("id, role").eq("user_id", user.id).maybeSingle(),
      admin.from("jfb_children").select("parent_id, parent_consent").eq("id", data.childId).maybeSingle(),
    ]);
    const t = teacher as { id: string; role: string } | null;
    const c = child as { parent_id: string | null; parent_consent: string } | null;
    if (!t || t.role !== "teacher" || !c || c.parent_id !== t.id || c.parent_consent !== "pending") {
      return { ok: false, reason: "not_teacher" };
    }
    return sendConsentRequest(admin, data.childId, data.parentEmail);
  });
