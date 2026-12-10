import { createFileRoute } from "@tanstack/react-router";

// Sends the parent-confirmation email for the book (app.kidsinbusiness.gr),
// which is a static site without its own mail. The book calls this right after
// register_book_child() (migration 20261210120000_book_parent_consent.sql in
// the book repo) with the registration id and the device's access token.
// One email per registration; the link goes to the book's /book-consent page.

const BOOK_URL = process.env["BOOK_URL"] || "https://app.kidsinbusiness.gr";
const ALLOWED_ORIGINS = new Set(["https://app.kidsinbusiness.gr", "http://localhost:8080"]);

function cors(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") ?? "";
  return ALLOWED_ORIGINS.has(origin)
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" }
    : {};
}

const json = (request: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...cors(request) } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Registration = {
  child_name: string;
  parent_email: string;
  consent_status: string;
  email_sent_at: string | null;
  access_token: string | null;
};

export const Route = createFileRoute("/api/book-consent")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => new Response(null, { status: 204, headers: cors(request) }),
      POST: async ({ request }) => {
        let body: { id?: unknown; accessToken?: unknown };
        try {
          body = await request.json();
        } catch {
          return json(request, { error: "Invalid JSON" }, 400);
        }
        const id = typeof body.id === "string" ? body.id : "";
        const accessToken = typeof body.accessToken === "string" ? body.accessToken : "";
        if (!UUID.test(id) || accessToken.length < 20 || accessToken.length > 200) {
          return json(request, { error: "Invalid request" }, 400);
        }

        try {
          const { getAdminClient } = await import("@/lib/supabase-admin.server");
          const admin = getAdminClient();
          const { data } = await admin
            .from("book_registrations" as never)
            .select("child_name, parent_email, consent_status, email_sent_at, access_token")
            .eq("id" as never, id as never)
            .maybeSingle();
          const reg = data as Registration | null;
          // Same answer for every refusal, so the endpoint reveals nothing.
          if (!reg || reg.access_token !== accessToken || reg.consent_status !== "pending" || reg.email_sent_at) {
            return json(request, { ok: false });
          }

          const { mailConfigured, sendMail, bookConsentEmail } = await import("@/lib/mail.server");
          if (!mailConfigured()) return json(request, { ok: false, reason: "not_configured" }, 503);

          const { randomBytes, createHash } = await import("node:crypto");
          const token = randomBytes(32).toString("base64url");
          const { data: claimed, error } = await admin
            .from("book_registrations" as never)
            .update({ consent_token_hash: createHash("sha256").update(token).digest("hex"), email_sent_at: new Date().toISOString() } as never)
            .eq("id" as never, id as never)
            .is("email_sent_at" as never, null)
            .select("id");
          if (error) throw error;
          if (!claimed || (claimed as unknown[]).length === 0) return json(request, { ok: false });

          const mail = bookConsentEmail({ childName: reg.child_name, link: `${BOOK_URL}/book-consent?t=${token}` });
          await sendMail(reg.parent_email, mail.subject, mail.text, mail.html);
          return json(request, { ok: true });
        } catch (err) {
          console.error("book consent error", (err as Error).message);
          return json(request, { error: "Internal error" }, 500);
        }
      },
    },
  },
});
