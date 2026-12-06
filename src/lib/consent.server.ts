// Server-only: parental consent for school students (see migration
// 20261130180000_school_parent_consent.sql). Import with `await import(...)`.
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export const SITE_URL = process.env["SITE_URL"] || "https://buddy.kidsinbusiness.gr";
export const CONSENT_DAYS = 14;
const MAX_SENDS = 5;
const RESEND_GAP_MS = 2 * 60 * 1000;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

type ConsentRow = {
  id: string;
  child_id: string;
  parent_email: string | null;
  status: "pending" | "given";
  sent_count: number;
  last_sent_at: string | null;
};

export type SendResult = { ok: true } | { ok: false; reason: "not_configured" | "too_many" | "too_soon" | "failed" };

/**
 * Makes a new link for this child's consent (the old link stops working),
 * stores the parent's email (if given) and sends the email.
 */
export async function sendConsentRequest(admin: SupabaseClient, childId: string, parentEmail?: string): Promise<SendResult> {
  const { mailConfigured, sendMail, consentEmail } = await import("./mail.server");

  const { data: existing } = await admin
    .from("jfb_parent_consents" as never)
    .select("id, child_id, parent_email, status, sent_count, last_sent_at")
    .eq("child_id" as never, childId as never)
    .maybeSingle();
  const row = existing as ConsentRow | null;
  if (row?.status === "given") return { ok: true };
  if (row && row.sent_count >= MAX_SENDS) return { ok: false, reason: "too_many" };
  if (row?.last_sent_at && Date.now() - new Date(row.last_sent_at).getTime() < RESEND_GAP_MS) return { ok: false, reason: "too_soon" };

  const email = (parentEmail ?? row?.parent_email ?? "").trim().toLowerCase();
  if (!email) return { ok: false, reason: "failed" };

  const token = randomBytes(32).toString("base64url");
  const values = {
    child_id: childId,
    token_hash: hashToken(token),
    parent_email: email,
    status: "pending",
    sent_count: (row?.sent_count ?? 0) + 1,
    last_sent_at: new Date().toISOString(),
  };
  const { error: saveErr } = await admin.from("jfb_parent_consents" as never).upsert(values as never, { onConflict: "child_id" } as never);
  if (saveErr) {
    console.error("consent save failed", saveErr.message);
    return { ok: false, reason: "failed" };
  }

  if (!mailConfigured()) return { ok: false, reason: "not_configured" };

  const { data: info } = await admin
    .from("jfb_children")
    .select("name, jfb_classes(name, jfb_parents(name, school))" as never)
    .eq("id", childId)
    .maybeSingle();
  const c = info as unknown as { name: string; jfb_classes: { name: string; jfb_parents: { name: string; school: string | null } | null } | null } | null;
  const mail = consentEmail({
    childName: c?.name ?? "",
    className: c?.jfb_classes?.name ?? "",
    teacherName: c?.jfb_classes?.jfb_parents?.name ?? "",
    school: c?.jfb_classes?.jfb_parents?.school ?? null,
    link: `${SITE_URL}/consent?t=${token}`,
  });
  try {
    await sendMail(email, mail.subject, mail.text, mail.html);
    return { ok: true };
  } catch (e) {
    console.error("consent mail failed", (e as Error).message);
    return { ok: false, reason: "failed" };
  }
}

/**
 * Deletes a school student for good: their startups with the pictures in
 * storage (the drawing, the logo and the ad), the child (the database
 * cascades the rest), their error reports and their login.
 */
export async function deleteStudent(admin: SupabaseClient, childId: string) {
  const { data } = await admin.from("jfb_children").select("user_id").eq("id", childId).maybeSingle();
  const userId = (data as { user_id: string | null } | null)?.user_id;

  const { data: own } = await admin.from("startups").select("id").eq("child_id" as never, childId as never);
  const startupIds = ((own ?? []) as { id: string }[]).map((s) => s.id);
  if (startupIds.length) {
    // Same paths as saveStartupDrawing and saveStartupArt.
    const paths = startupIds.flatMap((id) => [`${id}.png`, `${id}-logo.png`, `${id}-ad.png`]);
    const { error: rmErr } = await admin.storage.from("startup-images").remove(paths);
    if (rmErr) console.error("student pictures delete failed", rmErr.message);
    await admin.from("startups").delete().in("id", startupIds);
  }

  await admin.from("jfb_children").delete().eq("id", childId);
  if (userId) {
    await admin.from("jfb_client_errors" as never).delete().eq("user_id", userId);
    await admin.auth.admin.deleteUser(userId);
  }
}

/** Deletes school students still waiting for a parent after CONSENT_DAYS. */
export async function deleteExpiredPending(admin: SupabaseClient) {
  const before = new Date(Date.now() - CONSENT_DAYS * 86400000).toISOString();
  const { data } = await admin
    .from("jfb_children")
    .select("id")
    .eq("parent_consent" as never, "pending" as never)
    .lt("created_at" as never, before as never);
  const ids = ((data ?? []) as { id: string }[]).map((r) => r.id);
  for (const id of ids) await deleteStudent(admin, id);
  return ids.length;
}
