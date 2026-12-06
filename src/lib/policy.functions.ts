import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { PRIVACY_VERSION } from "./privacy-version";

// Re-consent when the privacy policy changes. Parents and teachers agreed to
// a version of the policy at sign-up (user_metadata.privacy_version). When
// PRIVACY_VERSION is newer, the app asks them to agree again. The new
// agreement is stored on the server with its date, and every agreement is
// kept in user_metadata.privacy_consents. Children are not asked: their
// parent (or the school) consents for them.

export type PolicyStatus =
  | { needed: false }
  | { needed: true; version: string; accepted: string | null; role: "parent" | "teacher"; schoolStudents: number };

type Consent = { version: string; at: string };

async function currentAdult() {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
  const user = await getUserFromRequest(getRequest());
  if (!user) return null;
  const admin = getAdminClient();
  const { data: parent } = await admin.from("jfb_parents").select("id, role").eq("user_id", user.id).maybeSingle();
  if (!parent) return null;
  return { user, admin, parent: parent as { id: string; role: string | null } };
}

export const getPolicyStatus = createServerFn({ method: "POST" }).handler(async (): Promise<PolicyStatus> => {
  const me = await currentAdult();
  if (!me) return { needed: false };
  const accepted = (me.user.user_metadata?.["privacy_version"] as string | undefined) ?? null;
  if (accepted === PRIVACY_VERSION) return { needed: false };
  const role = me.parent.role === "teacher" ? "teacher" : "parent";
  let schoolStudents = 0;
  if (role === "teacher") {
    const { count } = await me.admin
      .from("jfb_children")
      .select("id", { count: "exact", head: true })
      .eq("parent_id", me.parent.id)
      .not("class_id", "is", null);
    schoolStudents = count ?? 0;
  }
  return { needed: true, version: PRIVACY_VERSION, accepted, role, schoolStudents };
});

const schema = z.object({ version: z.string().min(1).max(20), informParents: z.boolean().optional() });

export const acceptPolicy = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof schema>) => schema.parse(data))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    // Agreeing to an old version (an old open tab) must not count.
    if (data.version !== PRIVACY_VERSION) return { ok: false };
    const me = await currentAdult();
    if (!me) return { ok: false };
    const meta = (me.user.user_metadata ?? {}) as Record<string, unknown>;
    const now = new Date().toISOString();
    const history = Array.isArray(meta["privacy_consents"]) ? (meta["privacy_consents"] as Consent[]) : [];
    // Keep the first agreement (from sign-up) in the history too.
    if (history.length === 0 && typeof meta["privacy_version"] === "string") {
      history.push({ version: meta["privacy_version"], at: typeof meta["privacy_consent_at"] === "string" ? meta["privacy_consent_at"] : "" });
    }
    const entry: Consent & { inform_parents?: boolean } = { version: PRIVACY_VERSION, at: now };
    if (data.informParents) entry.inform_parents = true;
    const { error } = await me.admin.auth.admin.updateUserById(me.user.id, {
      user_metadata: {
        ...meta,
        privacy_version: PRIVACY_VERSION,
        privacy_consent_at: now,
        privacy_consents: [...history, entry].slice(-20),
      },
    });
    if (error) {
      console.error("policy accept failed", error.message);
      return { ok: false };
    }
    return { ok: true };
  });
