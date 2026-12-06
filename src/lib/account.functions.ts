import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// A parent (or a teacher) deletes their own account for good (GDPR art. 17).
// Their children go with it, each fully (consent.server.ts deleteStudent:
// startups, pictures, data and login). Then the parent's login is deleted and
// the database cascades their own rows (jfb_parents, chores, rewards,
// allowances, classes, lesson work, feedback). A teacher who still has
// students must delete them first, so school accounts are never left behind
// without a teacher. Payment records kept by Stripe stay there, as the law
// on invoices requires.

export const DELETE_WORD = "ΔΙΑΓΡΑΦΗ";

const schema = z.object({ confirm: z.literal(DELETE_WORD) });

export type DeleteAccountResult =
  | { ok: true; children: number }
  | { ok: false; reason: "login" | "child" | "has_students" | "failed" };

export const deleteMyAccount = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof schema>) => schema.parse(data))
  .handler(async (): Promise<DeleteAccountResult> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
    const user = await getUserFromRequest(getRequest());
    if (!user) return { ok: false, reason: "login" };

    const admin = getAdminClient();
    const [{ data: parent }, { data: asChild }] = await Promise.all([
      admin.from("jfb_parents").select("id, role").eq("user_id", user.id).maybeSingle(),
      admin.from("jfb_children").select("id").eq("user_id", user.id).maybeSingle(),
    ]);
    // Children's accounts are deleted by their parent or teacher.
    if (asChild && !parent) return { ok: false, reason: "child" };

    const p = parent as { id: string; role: string | null } | null;
    let deleted = 0;
    if (p) {
      const { data: kids } = await admin.from("jfb_children").select("id, class_id").eq("parent_id", p.id);
      const list = (kids ?? []) as { id: string; class_id: string | null }[];
      if (p.role === "teacher" && list.some((k) => k.class_id)) return { ok: false, reason: "has_students" };
      const { deleteStudent } = await import("./consent.server");
      for (const k of list) {
        await deleteStudent(admin, k.id);
        deleted++;
      }
    }

    await admin.from("jfb_client_errors" as never).delete().eq("user_id", user.id);
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      console.error("account delete failed", error.message);
      return { ok: false, reason: "failed" };
    }
    return { ok: true, children: deleted };
  });
