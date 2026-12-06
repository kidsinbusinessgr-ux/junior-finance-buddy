import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { passwordProblem } from "./password-rules";

// School accounts. A student joins a class with its code, a display name, a
// username and a password, without an email: the login is created here as
// <username>@students.kidsinbusiness.gr, already confirmed, and the child is
// linked to the teacher (a jfb_parents row with role 'teacher') and the class.

export const STUDENT_EMAIL_DOMAIN = "students.kidsinbusiness.gr";
export const studentEmail = (username: string) => `${username.trim().toLowerCase()}@${STUDENT_EMAIL_DOMAIN}`;
export const USERNAME_RE = /^[a-z0-9._]{3,20}$/;

const MAX_STUDENTS_PER_CLASS = 60;

const joinSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z2-9]{6}$/),
  name: z.string().trim().min(2).max(30),
  username: z.string().trim().toLowerCase().regex(USERNAME_RE),
  password: z.string().min(8).max(72),
  avatar: z.string().trim().min(1).max(8),
  // The parent gets an email to agree (GDPR art. 8); until then the account waits.
  parentEmail: z.string().trim().toLowerCase().email().max(200),
});

export type JoinClassResult =
  | { ok: true; email: string; mailSent: boolean }
  | { ok: false; reason: "bad_code" | "full" | "taken" | "weak_password" | "bad_words" | "failed"; detail?: string };

function inviteCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  for (let i = 0; i < 8; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}

export const joinClass = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof joinSchema>) => joinSchema.parse(data))
  .handler(async ({ data }): Promise<JoinClassResult> => {
    const { getAdminClient } = await import("./supabase-admin.server");
    const { containsBadWords } = await import("./buddy-safety");

    const weak = passwordProblem(data.password);
    if (weak) return { ok: false, reason: "weak_password", detail: weak };
    if (containsBadWords(data.name) || containsBadWords(data.username)) return { ok: false, reason: "bad_words" };

    const admin = getAdminClient();
    const { data: cls } = await admin
      .from("jfb_classes" as never)
      .select("id, teacher_id, stage")
      .eq("code", data.code)
      .maybeSingle();
    const klass = cls as { id: string; teacher_id: string; stage: string | null } | null;
    if (!klass) return { ok: false, reason: "bad_code" };

    const { count } = await admin
      .from("jfb_children")
      .select("id", { count: "exact", head: true })
      .eq("class_id" as never, klass.id as never);
    if ((count ?? 0) >= MAX_STUDENTS_PER_CLASS) return { ok: false, reason: "full" };

    const { data: taken } = await admin
      .from("jfb_children")
      .select("id")
      .eq("username" as never, data.username as never)
      .maybeSingle();
    if (taken) return { ok: false, reason: "taken" };

    const email = studentEmail(data.username);
    const { data: created, error: userErr } = await admin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: { role: "student", class_id: klass.id, name: data.name },
    });
    if (userErr || !created.user) {
      if (/already|registered|exists/i.test(userErr?.message ?? "")) return { ok: false, reason: "taken" };
      if (/password/i.test(userErr?.message ?? "")) return { ok: false, reason: "weak_password" };
      console.error("student user failed", userErr?.message);
      return { ok: false, reason: "failed" };
    }

    let lastError = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: inserted, error } = await admin
        .from("jfb_children")
        .insert({
          user_id: created.user.id,
          parent_id: klass.teacher_id,
          class_id: klass.id,
          username: data.username,
          stage: klass.stage === "teen" ? "teen" : "junior",
          name: data.name,
          avatar: data.avatar,
          invite_code: inviteCode(),
          parent_consent: "pending",
        } as never)
        .select("id")
        .single();
      if (!error && inserted) {
        const { sendConsentRequest } = await import("./consent.server");
        const sent = await sendConsentRequest(admin, (inserted as { id: string }).id, data.parentEmail);
        return { ok: true, email, mailSent: sent.ok };
      }
      if (!error) break;
      lastError = error.message;
      if (!/invite_code/.test(error.message)) break;
    }
    // Don't leave a login without a child behind.
    await admin.auth.admin.deleteUser(created.user.id);
    console.error("student child failed", lastError);
    return { ok: false, reason: /username/.test(lastError) ? "taken" : "failed" };
  });

// The teacher sets a new password for a student who forgot theirs (students
// have no email, so they can't reset it themselves).
const resetSchema = z.object({ childId: z.string().uuid(), password: z.string().min(8).max(72) });

export type ResetStudentResult = { ok: true } | { ok: false; reason: "login" | "not_teacher" | "weak_password" | "failed"; detail?: string };

export const resetStudentPassword = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof resetSchema>) => resetSchema.parse(data))
  .handler(async ({ data }): Promise<ResetStudentResult> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
    const user = await getUserFromRequest(getRequest());
    if (!user) return { ok: false, reason: "login" };

    const weak = passwordProblem(data.password);
    if (weak) return { ok: false, reason: "weak_password", detail: weak };

    const admin = getAdminClient();
    const [{ data: teacher }, { data: child }] = await Promise.all([
      admin.from("jfb_parents").select("id, role").eq("user_id", user.id).maybeSingle(),
      admin.from("jfb_children").select("parent_id, user_id, username").eq("id", data.childId).maybeSingle(),
    ]);
    const t = teacher as { id: string; role: string } | null;
    const c = child as { parent_id: string | null; user_id: string | null; username: string | null } | null;
    // Only for school accounts (with a username) of this teacher's classes.
    if (!t || t.role !== "teacher" || !c || c.parent_id !== t.id || !c.user_id || !c.username) {
      return { ok: false, reason: "not_teacher" };
    }
    const { error } = await admin.auth.admin.updateUserById(c.user_id, { password: data.password });
    if (error) {
      console.error("student password reset failed", error.message);
      return { ok: false, reason: /password/i.test(error.message) ? "weak_password" : "failed" };
    }
    return { ok: true };
  });

// ── Accounts made by the teacher ─────────────────────────────────────────────
// The teacher writes the names of a class and gets a username and a password
// for each student, to print and hand out. Before that, the teacher declares
// that the school holds the written consent of a parent or guardian for each
// student (parent_consent = 'school', with the date, the policy version and
// who declared it), so the parent's email step is not needed.

const GREEK_TO_LATIN: Record<string, string> = {
  α: "a", ά: "a", β: "v", γ: "g", δ: "d", ε: "e", έ: "e", ζ: "z", η: "i", ή: "i", θ: "th", ι: "i", ί: "i", ϊ: "i", ΐ: "i",
  κ: "k", λ: "l", μ: "m", ν: "n", ξ: "x", ο: "o", ό: "o", π: "p", ρ: "r", σ: "s", ς: "s", τ: "t", υ: "y", ύ: "y", ϋ: "y",
  ΰ: "y", φ: "f", χ: "ch", ψ: "ps", ω: "o", ώ: "o",
};
const toLatin = (s: string) =>
  [...s.toLowerCase()]
    .map((ch) => GREEK_TO_LATIN[ch] ?? ch)
    .join("")
    .replace(/[^a-z0-9]/g, "");

// «Μαρία Κ.» → maria.k ; «Νίκος» → nikos
function baseUsername(name: string) {
  const [first = "", second = ""] = name.trim().split(/\s+/);
  const a = toLatin(first).slice(0, 14) || "mathitis";
  const b = toLatin(second).slice(0, 1);
  const u = b ? `${a}.${b}` : a;
  return u.length >= 3 ? u : `${u}${Math.floor(10 + Math.random() * 90)}`;
}

const PW_WORDS = ["Panda", "Tigris", "Koala", "Delfini", "Aetos", "Lykos", "Elafi", "Kastoras", "Gerakas", "Pinguin", "Kykno", "Agrino"];
const PW_SYMBOLS = ["!", "?", "#", "@"];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
// Easy to read out and type: «Panda47!»
const easyPassword = () => `${pick(PW_WORDS)}${Math.floor(10 + Math.random() * 90)}${pick(PW_SYMBOLS)}`;

const STUDENT_AVATARS = ["🦊", "🐼", "🐯", "🦁", "🐨", "🐸", "🐙", "🦄", "🐬", "🦉", "🐢", "🐝"];

const createSchema = z.object({
  classId: z.string().uuid(),
  names: z.array(z.string().trim().min(2).max(30)).min(1).max(30),
  schoolConsent: z.literal(true),
});

export type CreatedStudent = { name: string; username: string; password: string };
export type CreateStudentsResult =
  | { ok: true; created: CreatedStudent[]; failed: { name: string; reason: "bad_words" | "failed" }[] }
  | { ok: false; reason: "login" | "not_teacher" | "full" };

export const createStudents = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof createSchema>) => createSchema.parse(data))
  .handler(async ({ data }): Promise<CreateStudentsResult> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
    const { containsBadWords } = await import("./buddy-safety");
    const { PRIVACY_VERSION } = await import("./privacy-version");
    const user = await getUserFromRequest(getRequest());
    if (!user) return { ok: false, reason: "login" };

    const admin = getAdminClient();
    const [{ data: teacher }, { data: cls }] = await Promise.all([
      admin.from("jfb_parents").select("id, role").eq("user_id", user.id).maybeSingle(),
      admin.from("jfb_classes" as never).select("id, teacher_id, stage").eq("id", data.classId).maybeSingle(),
    ]);
    const t = teacher as { id: string; role: string } | null;
    const klass = cls as { id: string; teacher_id: string; stage: string | null } | null;
    if (!t || t.role !== "teacher" || !klass || klass.teacher_id !== t.id) return { ok: false, reason: "not_teacher" };

    const { count } = await admin
      .from("jfb_children")
      .select("id", { count: "exact", head: true })
      .eq("class_id" as never, klass.id as never);
    if ((count ?? 0) + data.names.length > MAX_STUDENTS_PER_CLASS) return { ok: false, reason: "full" };

    const now = new Date().toISOString();
    const created: CreatedStudent[] = [];
    const failed: { name: string; reason: "bad_words" | "failed" }[] = [];

    for (const name of data.names) {
      if (containsBadWords(name)) {
        failed.push({ name, reason: "bad_words" });
        continue;
      }
      const base = baseUsername(name).slice(0, 17);
      let done = false;
      for (let attempt = 0; attempt < 6 && !done; attempt++) {
        const username = attempt === 0 ? base : `${base}${Math.floor(10 + Math.random() * 90)}`;
        const { data: taken } = await admin.from("jfb_children").select("id").eq("username" as never, username as never).maybeSingle();
        if (taken) continue;
        const password = easyPassword();
        const { data: u, error: userErr } = await admin.auth.admin.createUser({
          email: studentEmail(username),
          password,
          email_confirm: true,
          user_metadata: { role: "student", class_id: klass.id, name },
        });
        if (userErr || !u.user) {
          if (/already|registered|exists/i.test(userErr?.message ?? "")) continue;
          console.error("teacher student user failed", userErr?.message);
          break;
        }
        const { error } = await admin.from("jfb_children").insert({
          user_id: u.user.id,
          parent_id: t.id,
          class_id: klass.id,
          username,
          stage: klass.stage === "teen" ? "teen" : "junior",
          name,
          avatar: pick(STUDENT_AVATARS),
          invite_code: inviteCode(),
          parent_consent: "school",
          parent_consent_at: now,
          parent_consent_version: PRIVACY_VERSION,
          parent_consent_by: t.id,
        } as never);
        if (error) {
          // Don't leave a login without a child behind.
          await admin.auth.admin.deleteUser(u.user.id);
          if (/username|invite_code/.test(error.message)) continue;
          console.error("teacher student child failed", error.message);
          break;
        }
        created.push({ name, username, password });
        done = true;
      }
      if (!done) failed.push({ name, reason: "failed" });
    }
    return { ok: true, created, failed };
  });

// The teacher deletes a student of their class, for good: e.g. when a parent
// withdraws consent. The login and everything linked to it go (the database
// cascades), and the student's startups too, since they carry the child's
// name and work.
const deleteSchema = z.object({ childId: z.string().uuid() });

export type DeleteStudentResult = { ok: true } | { ok: false; reason: "login" | "not_teacher" | "failed" };

export const deleteClassStudent = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof deleteSchema>) => deleteSchema.parse(data))
  .handler(async ({ data }): Promise<DeleteStudentResult> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
    const user = await getUserFromRequest(getRequest());
    if (!user) return { ok: false, reason: "login" };

    const admin = getAdminClient();
    const [{ data: teacher }, { data: child }] = await Promise.all([
      admin.from("jfb_parents").select("id, role").eq("user_id", user.id).maybeSingle(),
      admin.from("jfb_children").select("parent_id, class_id, user_id").eq("id", data.childId).maybeSingle(),
    ]);
    const t = teacher as { id: string; role: string } | null;
    const c = child as { parent_id: string | null; class_id: string | null; user_id: string | null } | null;
    // Only school students of this teacher's classes.
    if (!t || t.role !== "teacher" || !c || c.parent_id !== t.id || !c.class_id) return { ok: false, reason: "not_teacher" };

    const { error: startupsErr } = await admin.from("startups").delete().eq("child_id" as never, data.childId as never);
    if (startupsErr) {
      console.error("delete student startups failed", startupsErr.message);
      return { ok: false, reason: "failed" };
    }
    if (c.user_id) await admin.from("jfb_client_errors" as never).delete().eq("user_id", c.user_id);
    const { deleteStudent } = await import("./consent.server");
    await deleteStudent(admin, data.childId);
    const { data: still } = await admin.from("jfb_children").select("id").eq("id", data.childId).maybeSingle();
    return still ? { ok: false, reason: "failed" } : { ok: true };
  });
