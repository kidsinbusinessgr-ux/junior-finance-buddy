import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { actionSchema, adSchema, costingSchema, ideaSchema } from "./startup-plan";
import { FOUNDING_CAPITAL } from "./ceo";

// Startups are created here on the server: the founder is the signed-in child
// (their name is used, not typed in), the texts are checked for bad words, and
// each child can have a limited number of startups.

const MAX_STARTUPS_PER_CHILD = 3;


const startupSchema = z.object({
  name: z.string().trim().min(2).max(40),
  emoji: z.string().trim().min(1).max(8),
  problem: z.string().trim().min(10).max(500),
  solution: z.string().trim().min(10).max(500),
  customer: z.string().trim().min(10).max(500),
  model: z.string().trim().min(10).max(500),
  competitors: z.string().trim().max(300).default(""),
  usp: z.string().trim().max(300).default(""),
  legal_form: z.enum(["ike", "atomiki"]).default("ike"),
});

export type CreateStartupInput = z.input<typeof startupSchema>;

export type CreateStartupResult =
  | { ok: true; id: string }
  | { ok: false; reason: "login" | "no_child" | "bad_words" | "too_many" | "not_enough_coins" | "failed" };

export const createStartup = createServerFn({ method: "POST" })
  .inputValidator((data: CreateStartupInput) => startupSchema.parse(data))
  .handler(async ({ data }): Promise<CreateStartupResult> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
    const { containsBadWords } = await import("./buddy-safety");

    const user = await getUserFromRequest(getRequest());
    if (!user) return { ok: false, reason: "login" };

    const admin = getAdminClient();
    const { data: child } = await admin
      .from("jfb_children")
      .select("id, name, coins")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!child) return { ok: false, reason: "no_child" };

    const texts = [data.name, data.problem, data.solution, data.customer, data.model, data.competitors, data.usp];
    if (texts.some((t) => containsBadWords(t))) return { ok: false, reason: "bad_words" };

    const { count } = await admin
      .from("startups")
      .select("id", { count: "exact", head: true })
      .eq("child_id" as never, child.id as never)
      .is("bankrupt_at" as never, null);
    if ((count ?? 0) >= MAX_STARTUPS_PER_CHILD) return { ok: false, reason: "too_many" };
    if ((child.coins ?? 0) < FOUNDING_CAPITAL) return { ok: false, reason: "not_enough_coins" };

    // Takes the share capital from the child and opens the company's books.
    const { data: id, error } = await admin.rpc("jfb_found_startup" as never, {
      p_child_id: child.id,
      p_fields: {
        name: data.name,
        emoji: data.emoji,
        creator_name: child.name,
        problem: data.problem,
        solution: data.solution,
        customer: data.customer,
        model: data.model,
        plan: { competitors: data.competitors, usp: data.usp },
        legal_form: data.legal_form,
      },
    } as never);
    if (error || !id) {
      if (error?.message.includes("Not enough coins")) return { ok: false, reason: "not_enough_coins" };
      console.error("create startup failed", error?.message);
      return { ok: false, reason: "failed" };
    }
    // First startup: founder badge (with a bell message).
    await admin.rpc("jfb_give_badge" as never, { p_child_id: child.id, p_key: "startup_founder" } as never);
    return { ok: true, id: id as unknown as string };
  });

// ── Decision of the day (phase 2) ─────────────────────────────────────────────

type OwnedStartup = { id: string; name: string; customers: number; cash: number; child_id: string | null };

// The startup if the signed-in child owns it, otherwise the reason it's refused.
async function ownStartup(startupId: string) {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
  const user = await getUserFromRequest(getRequest());
  if (!user) return { error: "login" as const };
  const admin = getAdminClient();
  const [{ data: child }, { data: startup }] = await Promise.all([
    admin.from("jfb_children").select("id").eq("user_id", user.id).maybeSingle(),
    admin.from("startups").select("id, name, customers, cash, child_id").eq("id", startupId).maybeSingle(),
  ]);
  const s = startup as OwnedStartup | null;
  if (!child || !s || s.child_id !== child.id) return { error: "not_owner" as const };
  return { admin, startup: s };
}

const today = () => new Date().toISOString().slice(0, 10);

export type ChoiceView = { label: string; cost: number; decline: boolean; blocked: boolean };

export type StoryView = { company: string; text: string; concept: string; principle: string };

export type DecisionView = {
  card: { id: string; emoji: string; title: string; text: string; kind: string; choices: ChoiceView[] };
  decided: null | {
    choice: number;
    result: string;
    lesson: string;
    effects: Record<string, number>;
    story: StoryView | null;
  };
};

// A choice the cash can't pay is blocked, unless the card is a surprise (it
// can't be avoided, so what's missing is owed) or nothing on the card is affordable.
function choiceViews(card: import("./startup-decisions").DecisionCard, cash: number): ChoiceView[] {
  const cost = (i: number) => Math.max(0, -card.choices[i]!.effects.cash);
  const anyAffordable = card.choices.some((_, i) => cost(i) <= cash);
  return card.choices.map((c, i) => ({
    label: c.label,
    cost: cost(i),
    decline: Boolean(c.decline),
    blocked: card.kind !== "surprise" && anyAffordable && cost(i) > cash,
  }));
}

export type FounderTodayResult = { ok: true; today: DecisionView } | { ok: false; reason: "login" | "not_owner" };

const idSchema = z.object({ startupId: z.string().uuid() });

export const getFounderToday = createServerFn({ method: "POST" })
  .inputValidator((data: { startupId: string }) => idSchema.parse(data))
  .handler(async ({ data }): Promise<FounderTodayResult> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false, reason: owned.error! };
    const { DECISION_CARDS, pickDailyCard } = await import("./startup-decisions");

    const { data: rows } = await owned.admin
      .from("jfb_startup_decisions" as never)
      .select("day, card_id, choice, effects")
      .eq("startup_id", data.startupId)
      .order("day", { ascending: false })
      .limit(20);
    const recent = (rows ?? []) as { day: string; card_id: string; choice: number; effects: Record<string, number> }[];
    const done = recent.find((r) => r.day === today());

    const card = done
      ? DECISION_CARDS.find((c) => c.id === done.card_id)
      : pickDailyCard(data.startupId, today(), owned.startup.customers, recent.map((r) => r.card_id));
    if (!card) return { ok: false, reason: "not_owner" };

    const { outcomeOf } = await import("./startup-decisions");
    const chosen = done ? card.choices[done.choice] : undefined;
    return {
      ok: true,
      today: {
        card: {
          id: card.id,
          emoji: card.emoji,
          title: card.title,
          text: card.text,
          kind: card.kind ?? "decision",
          choices: choiceViews(card, owned.startup.cash),
        },
        decided: done && chosen
          ? {
              choice: done.choice,
              result: outcomeOf(data.startupId, done.day, chosen).result,
              lesson: chosen.lesson,
              effects: done.effects,
              story: card.story ?? null,
            }
          : null,
      },
    };
  });

const answerSchema = z.object({
  startupId: z.string().uuid(),
  cardId: z.string().min(1).max(40),
  choice: z.number().int().min(0).max(5),
});

export type AnswerResult =
  | { ok: true; result: string; lesson: string; effects: Record<string, number>; story: StoryView | null }
  | { ok: false; reason: "login" | "not_owner" | "stale" | "already" | "no_cash" | "failed" };

export const answerDecision = createServerFn({ method: "POST" })
  .inputValidator((data: z.infer<typeof answerSchema>) => answerSchema.parse(data))
  .handler(async ({ data }): Promise<AnswerResult> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false, reason: owned.error! };
    const { pickDailyCard, outcomeOf } = await import("./startup-decisions");

    const { data: rows } = await owned.admin
      .from("jfb_startup_decisions" as never)
      .select("day, card_id")
      .eq("startup_id", data.startupId)
      .order("day", { ascending: false })
      .limit(20);
    const recent = (rows ?? []) as { day: string; card_id: string }[];
    if (recent.some((r) => r.day === today())) return { ok: false, reason: "already" };

    // The card must be today's card; its effects come from here, not the browser.
    const card = pickDailyCard(data.startupId, today(), owned.startup.customers, recent.map((r) => r.card_id));
    const choice = card.choices[data.choice];
    if (card.id !== data.cardId || !choice) return { ok: false, reason: "stale" };
    if (choiceViews(card, owned.startup.cash)[data.choice]?.blocked) return { ok: false, reason: "no_cash" };
    const outcome = outcomeOf(data.startupId, today(), choice);

    const { data: effects, error } = await owned.admin.rpc("jfb_apply_startup_decision" as never, {
      p_startup_id: data.startupId,
      p_day: today(),
      p_card_id: card.id,
      p_choice: data.choice,
      p_customers: outcome.effects.customers,
      p_cash: outcome.effects.cash,
      p_reputation: outcome.effects.reputation,
      p_team: outcome.effects.team,
      p_equipment: outcome.effects.equipment ?? 0,
    } as never);
    if (error) {
      if (error.message.includes("Already decided")) return { ok: false, reason: "already" };
      console.error("startup decision failed", error.message);
      return { ok: false, reason: "failed" };
    }
    return {
      ok: true,
      result: outcome.result,
      lesson: choice.lesson,
      effects: effects as unknown as Record<string, number>,
      story: card.story ?? null,
    };
  });

// ── Product drawing ───────────────────────────────────────────────────────────
// The founder draws their product on the drawing board (startup-drawing.tsx)
// and the PNG is saved here, so only the owner can change it and only small
// PNG files are stored. Everyone sees it on the startup's page and in the list.

const MAX_DRAWING_BYTES = 1024 * 1024;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const drawingSchema = z.object({
  startupId: z.string().uuid(),
  // data:image/png;base64,… from canvas.toDataURL("image/png")
  png: z.string().startsWith("data:image/png;base64,").max(Math.ceil((MAX_DRAWING_BYTES * 4) / 3) + 100),
});

export type SaveDrawingResult =
  | { ok: true; imageUrl: string }
  | { ok: false; reason: "login" | "not_owner" | "bad_file" | "failed" };

export const saveStartupDrawing = createServerFn({ method: "POST" })
  .inputValidator((data: z.infer<typeof drawingSchema>) => drawingSchema.parse(data))
  .handler(async ({ data }): Promise<SaveDrawingResult> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false, reason: owned.error! };

    const bytes = Buffer.from(data.png.slice("data:image/png;base64,".length), "base64");
    if (bytes.length < 100 || bytes.length > MAX_DRAWING_BYTES || PNG_SIGNATURE.some((b, i) => bytes[i] !== b)) {
      return { ok: false, reason: "bad_file" };
    }

    const path = `${data.startupId}.png`;
    const bucket = owned.admin.storage.from("startup-images");
    const { error: upErr } = await bucket.upload(path, bytes, { contentType: "image/png", upsert: true });
    if (upErr) {
      console.error("drawing upload failed", upErr.message);
      return { ok: false, reason: "failed" };
    }
    // ?v= makes browsers show the new drawing instead of a cached old one.
    const imageUrl = `${bucket.getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
    const { error } = await owned.admin
      .from("startups")
      .update({ image_url: imageUrl } as never)
      .eq("id", data.startupId);
    if (error) {
      console.error("drawing save failed", error.message);
      return { ok: false, reason: "failed" };
    }
    return { ok: true, imageUrl };
  });

// Lesson 9: the logo or the ad the founder drew, put on their startup.
const artSchema = drawingSchema.extend({ kind: z.enum(["logo", "ad"]) });

export const saveStartupArt = createServerFn({ method: "POST" })
  .inputValidator((data: z.infer<typeof artSchema>) => artSchema.parse(data))
  .handler(async ({ data }): Promise<SaveDrawingResult> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false, reason: owned.error! };

    const bytes = Buffer.from(data.png.slice("data:image/png;base64,".length), "base64");
    if (bytes.length < 100 || bytes.length > MAX_DRAWING_BYTES || PNG_SIGNATURE.some((b, i) => bytes[i] !== b)) {
      return { ok: false, reason: "bad_file" };
    }

    const path = `${data.startupId}-${data.kind}.png`;
    const bucket = owned.admin.storage.from("startup-images");
    const { error: upErr } = await bucket.upload(path, bytes, { contentType: "image/png", upsert: true });
    if (upErr) {
      console.error("art upload failed", upErr.message);
      return { ok: false, reason: "failed" };
    }
    const imageUrl = `${bucket.getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
    const column = data.kind === "logo" ? "logo_url" : "ad_url";
    const { error } = await owned.admin
      .from("startups")
      .update({ [column]: imageUrl } as never)
      .eq("id", data.startupId);
    if (error) {
      console.error("art save failed", error.message);
      return { ok: false, reason: "failed" };
    }
    return { ok: true, imageUrl };
  });

// ── Business plan (idea, costing, ad) ─────────────────────────────────────────
// The founder fills the plan step by step on the startup's page. Each part is
// checked here (owner, sizes, polite words) and merged into startups.plan.

const planSchema = z.discriminatedUnion("part", [
  z.object({ startupId: z.string().uuid(), part: z.literal("idea"), value: ideaSchema }),
  z.object({ startupId: z.string().uuid(), part: z.literal("costing"), value: costingSchema }),
  z.object({ startupId: z.string().uuid(), part: z.literal("ad"), value: adSchema }),
  z.object({ startupId: z.string().uuid(), part: z.literal("action"), value: actionSchema }),
]);

export type SavePlanInput = z.input<typeof planSchema>;
export type SavePlanResult = { ok: true } | { ok: false; reason: "login" | "not_owner" | "bad_words" | "failed" };

export const saveStartupPlan = createServerFn({ method: "POST" })
  .inputValidator((data: SavePlanInput) => planSchema.parse(data))
  .handler(async ({ data }): Promise<SavePlanResult> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false, reason: owned.error! };
    const { containsBadWords } = await import("./buddy-safety");

    const texts: string[] =
      data.part === "idea"
        ? [data.value.competitors, data.value.usp]
        : data.part === "costing"
          ? [data.value.unit, ...data.value.fixed.map((i) => i.name), ...data.value.variable.map((i) => i.name)]
          : data.part === "ad"
            ? [data.value.headline, data.value.text, data.value.cta, data.value.where]
            : [data.value.pitch, ...data.value.days.map((d) => d.text)];
    if (texts.some((t) => containsBadWords(t))) return { ok: false, reason: "bad_words" };

    const { data: row } = await owned.admin.from("startups").select("plan").eq("id", data.startupId).single();
    const current = ((row as { plan?: Record<string, unknown> } | null)?.plan ?? {}) as Record<string, unknown>;
    const next = data.part === "idea" ? { ...current, ...data.value } : { ...current, [data.part]: data.value };

    const { error } = await owned.admin
      .from("startups")
      .update({ plan: next } as never)
      .eq("id", data.startupId);
    if (error) {
      console.error("plan save failed", error.message);
      return { ok: false, reason: "failed" };
    }
    return { ok: true };
  });

// ── Rename (lesson 9: «Βρες το όνομα») ────────────────────────────────────────
const renameSchema = z.object({ startupId: z.string().uuid(), name: z.string().trim().min(2).max(40) });

export type RenameStartupResult = { ok: true } | { ok: false; reason: "login" | "not_owner" | "bad_words" | "closed" | "failed" };

export const renameStartup = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof renameSchema>) => renameSchema.parse(data))
  .handler(async ({ data }): Promise<RenameStartupResult> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false, reason: owned.error! };
    const { containsBadWords } = await import("./buddy-safety");
    if (containsBadWords(data.name)) return { ok: false, reason: "bad_words" };

    const { data: row } = await owned.admin.from("startups").select("bankrupt_at").eq("id", data.startupId).single();
    if ((row as { bankrupt_at?: string | null } | null)?.bankrupt_at) return { ok: false, reason: "closed" };

    const { error } = await owned.admin
      .from("startups")
      .update({ name: data.name } as never)
      .eq("id", data.startupId);
    if (error) {
      console.error("rename failed", error.message);
      return { ok: false, reason: "failed" };
    }
    return { ok: true };
  });

// ── Η αγορά (phase 1) ─────────────────────────────────────────────────────────
// The founder's daily move in the shared market. Sales are worked out in the
// database (jfb_market_day) from all active companies, never in the browser.

export type MarketEvent = { code: string; title: string; body: string; sector: string | null };

export type MarketRival = { name: string; emoji: string; sector: string; price: number; playedToday: boolean };

export type MarketDayRow = {
  day: string;
  move: string;
  buyers: number;
  units: number;
  lost_units: number;
  revenue: number;
  materials: number;
  wages: number;
  move_cost: number;
  share: number;
};

export type MarketPlayedRow = MarketDayRow & {
  price: number;
  market_buyers: number;
  customers: number;
  new_customers: number;
  left_customers: number;
};

export type MarketTodayView = {
  event: MarketEvent;
  sector: string;
  price: number;
  cash: number;
  capacity: number;
  team: number;
  rivals: MarketRival[];
  played: MarketPlayedRow | null;
  recent: MarketDayRow[];
  students: { units: number; paid: number; buyers: number; likes: number; dislikes: number };
};

export type MarketTodayResult = { ok: true; market: MarketTodayView } | { ok: false; reason: "login" | "not_owner" | "failed" };

export const getMarketToday = createServerFn({ method: "POST" })
  .inputValidator((data: { startupId: string }) => idSchema.parse(data))
  .handler(async ({ data }): Promise<MarketTodayResult> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false, reason: owned.error! };
    const day = today();
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

    const [{ data: me }, { data: ev }, { data: others }, { data: days }] = await Promise.all([
      owned.admin.from("startups").select("sector, price, cash, team, equipment_value").eq("id", data.startupId).single(),
      owned.admin.rpc("jfb_market_event" as never, { p_day: day } as never),
      owned.admin
        .from("startups")
        .select("id, name, emoji, sector, price, last_market_date, last_decision_date, created_at")
        .is("bankrupt_at" as never, null)
        .neq("id", data.startupId),
      owned.admin
        .from("jfb_market_days" as never)
        .select("day, move, buyers, units, lost_units, revenue, materials, wages, move_cost, share")
        .eq("startup_id", data.startupId)
        .order("day", { ascending: false })
        .limit(7),
    ]);
    const m = me as { sector: string; price: number; cash: number; team: number; equipment_value: number } | null;
    const event = ((ev ?? []) as MarketEvent[])[0];
    if (!m || !event) return { ok: false, reason: "failed" };

    type Other = { name: string; emoji: string; sector: string; price: number; last_market_date: string | null; last_decision_date: string | null; created_at: string };
    const rivals = ((others ?? []) as unknown as Other[])
      .filter((o) => [o.last_market_date, o.last_decision_date, o.created_at.slice(0, 10)].some((d) => d && d >= weekAgo))
      .map((o) => ({ name: o.name, emoji: o.emoji, sector: o.sector, price: o.price, playedToday: o.last_market_date === day }));

    const recent = (days ?? []) as unknown as MarketDayRow[];
    const { data: playedRow } = await owned.admin
      .from("jfb_market_days" as never)
      .select("*")
      .eq("startup_id", data.startupId)
      .eq("day", day)
      .maybeSingle();
    const { data: buys } = await owned.admin
      .from("jfb_market_purchases" as never)
      .select("buyer_child_id, units, paid, rating")
      .eq("startup_id", data.startupId)
      .eq("day", day)
      .not("buyer_child_id", "is", null);
    type Buy = { buyer_child_id: string; units: number; paid: number; rating: number | null };
    const bought = (buys ?? []) as unknown as Buy[];
    const ratedBy = new Map(bought.filter((b) => b.rating !== null).map((b) => [b.buyer_child_id, b.rating]));
    const students = {
      units: bought.reduce((t, b) => t + b.units, 0),
      paid: bought.reduce((t, b) => t + b.paid, 0),
      buyers: new Set(bought.map((b) => b.buyer_child_id)).size,
      likes: [...ratedBy.values()].filter((r) => r === 1).length,
      dislikes: [...ratedBy.values()].filter((r) => r === -1).length,
    };

    return {
      ok: true,
      market: {
        event,
        sector: m.sector,
        price: m.price,
        cash: m.cash,
        capacity: m.team * 20 + Math.floor(m.equipment_value / 30),
        team: m.team,
        rivals,
        played: (playedRow as unknown as MarketPlayedRow | null) ?? null,
        recent,
        students,
      },
    };
  });

const moveSchema = z.object({
  startupId: z.string().uuid(),
  move: z.enum(["ad", "offer", "bundle", "improve", "care", "rest"]),
  price: z.number().int().min(1).max(20),
});

export type MarketMoveResult =
  | { ok: true; result: Record<string, number | string> }
  | { ok: false; reason: "login" | "not_owner" | "already" | "no_cash" | "closed" | "failed" };

export const playMarketMove = createServerFn({ method: "POST" })
  .inputValidator((data: z.infer<typeof moveSchema>) => moveSchema.parse(data))
  .handler(async ({ data }): Promise<MarketMoveResult> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false, reason: owned.error! };
    const { data: result, error } = await owned.admin.rpc("jfb_market_day" as never, {
      p_startup_id: data.startupId,
      p_day: today(),
      p_move: data.move,
      p_price: data.price,
    } as never);
    if (error) {
      if (error.message.includes("Already played")) return { ok: false, reason: "already" };
      if (error.message.includes("No cash")) return { ok: false, reason: "no_cash" };
      if (error.message.includes("Bankrupt")) return { ok: false, reason: "closed" };
      console.error("market move failed", error.message);
      return { ok: false, reason: "failed" };
    }
    return { ok: true, result: result as unknown as Record<string, number | string> };
  });

const sectorSchema = z.object({
  startupId: z.string().uuid(),
  sector: z.enum(["food", "eco", "fun", "learn", "style", "tech", "other"]),
});

export const setStartupSector = createServerFn({ method: "POST" })
  .inputValidator((data: z.infer<typeof sectorSchema>) => sectorSchema.parse(data))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false };
    const { error } = await owned.admin
      .from("startups")
      .update({ sector: data.sector } as never)
      .eq("id", data.startupId);
    if (error) console.error("sector save failed", error.message);
    return { ok: !error };
  });

const teamSchema = z.object({ startupId: z.string().uuid(), delta: z.union([z.literal(1), z.literal(-1)]) });

export type ChangeTeamResult = { ok: true } | { ok: false; reason: "login" | "not_owner" | "no_cash" | "limit" | "failed" };

// Hire or let go one person (costs 10: training, or compensation).
export const changeStartupTeam = createServerFn({ method: "POST" })
  .inputValidator((data: z.infer<typeof teamSchema>) => teamSchema.parse(data))
  .handler(async ({ data }): Promise<ChangeTeamResult> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false, reason: owned.error! };
    const { error } = await owned.admin.rpc("jfb_change_team" as never, {
      p_startup_id: data.startupId,
      p_delta: data.delta,
    } as never);
    if (error) {
      if (error.message.includes("No cash")) return { ok: false, reason: "no_cash" };
      if (error.message.includes("Team limit")) return { ok: false, reason: "limit" };
      console.error("team change failed", error.message);
      return { ok: false, reason: "failed" };
    }
    return { ok: true };
  });

// ---------------------------------------------------------------------------
// «Τα ψώνια της ημέρας»: students are buyers too. Every student has a basket of
// SHOPPING_BASKET KidsCoins a day (separate from their savings) to spend on the
// other students' companies.

export const SHOPPING_BASKET = 12;
export const SHOPPING_MAX_PIECES = 3;

async function currentChild() {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { getAdminClient, getUserFromRequest } = await import("./supabase-admin.server");
  const user = await getUserFromRequest(getRequest());
  if (!user) return { error: "login" as const };
  const admin = getAdminClient();
  const { data: child } = await admin.from("jfb_children").select("id").eq("user_id", user.id).maybeSingle();
  if (!child) return { error: "not_child" as const };
  return { admin, childId: (child as { id: string }).id };
}

export type ShopItem = {
  id: string;
  name: string;
  emoji: string;
  logoUrl: string | null;
  sector: string;
  price: number;
  unitPrice: number;
  move: string | null;
  piecesLeft: number;
  likes: number;
  dislikes: number;
  mine: number;
  myRating: number | null;
};

export type ShopShelfItem = { day: string; name: string; emoji: string; units: number; paid: number };

export type ShoppingView = { basketLeft: number; items: ShopItem[]; ownStartupId: string | null; shelf: ShopShelfItem[] };

export type ShoppingResult = { ok: true; shop: ShoppingView } | { ok: false; reason: "login" | "not_child" | "failed" };

export const getShoppingToday = createServerFn({ method: "POST" }).handler(async (): Promise<ShoppingResult> => {
  const me = await currentChild();
  if ("error" in me) return { ok: false, reason: me.error! };
  const day = today();
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

  const [{ data: companies }, { data: days }, { data: buys }, { data: myBuys }] = await Promise.all([
    me.admin
      .from("startups")
      .select("id, name, emoji, logo_url, sector, price, team, equipment_value, child_id")
      .is("bankrupt_at" as never, null),
    me.admin.from("jfb_market_days" as never).select("startup_id, move, unit_price, units").eq("day", day),
    me.admin
      .from("jfb_market_purchases" as never)
      .select("startup_id, buyer_child_id, units, rating, day")
      .gte("day", weekAgo),
    me.admin
      .from("jfb_market_purchases" as never)
      .select("day, units, paid, startup_id")
      .eq("buyer_child_id", me.childId)
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  type Company = { id: string; name: string; emoji: string; logo_url: string | null; sector: string; price: number; team: number; equipment_value: number; child_id: string | null };
  type Day = { startup_id: string; move: string; unit_price: number; units: number };
  type Buy = { startup_id: string; buyer_child_id: string; units: number; rating: number | null; day: string };
  const list = (companies ?? []) as unknown as Company[];
  const dayRows = new Map(((days ?? []) as unknown as Day[]).map((d) => [d.startup_id, d]));
  const allBuys = (buys ?? []) as unknown as Buy[];
  const todayBuys = allBuys.filter((b) => b.day === day);
  const mySpent = ((myBuys ?? []) as unknown as { day: string; paid: number }[])
    .filter((b) => b.day === day)
    .reduce((t, b) => t + b.paid, 0);

  // One rating per buyer, company and day.
  const ratings = new Map<string, number>();
  for (const b of allBuys) if (b.rating !== null) ratings.set(`${b.startup_id}|${b.buyer_child_id}|${b.day}`, b.rating);

  const order: Record<string, number> = { ad: 0, offer: 1, bundle: 2 };
  const items: ShopItem[] = list
    .filter((c) => c.child_id !== me.childId)
    .map((c) => {
      const d = dayRows.get(c.id);
      const sold = (d?.units ?? 0) + todayBuys.filter((b) => b.startup_id === c.id).reduce((t, b) => t + b.units, 0);
      const mineRows = todayBuys.filter((b) => b.startup_id === c.id && b.buyer_child_id === me.childId);
      const rated = [...ratings.entries()].filter(([k]) => k.startsWith(`${c.id}|`));
      return {
        id: c.id,
        name: c.name,
        emoji: c.emoji,
        logoUrl: c.logo_url,
        sector: c.sector,
        price: c.price,
        unitPrice: Number(d?.unit_price ?? c.price),
        move: d?.move ?? null,
        piecesLeft: Math.max(c.team * 20 + Math.floor(c.equipment_value / 30) - sold, 0),
        likes: rated.filter(([, r]) => r === 1).length,
        dislikes: rated.filter(([, r]) => r === -1).length,
        mine: mineRows.reduce((t, b) => t + b.units, 0),
        myRating: mineRows.find((b) => b.rating !== null)?.rating ?? null,
      };
    })
    .sort((a, b) => (order[a.move ?? ""] ?? 3) - (order[b.move ?? ""] ?? 3) || b.likes - b.dislikes - (a.likes - a.dislikes));

  const names = new Map(list.map((c) => [c.id, c]));
  const shelf = ((myBuys ?? []) as unknown as { day: string; units: number; paid: number; startup_id: string }[]).map((b) => ({
    day: b.day,
    units: b.units,
    paid: b.paid,
    name: names.get(b.startup_id)?.name ?? "—",
    emoji: names.get(b.startup_id)?.emoji ?? "🏪",
  }));

  return {
    ok: true,
    shop: {
      basketLeft: Math.max(SHOPPING_BASKET - mySpent, 0),
      items,
      ownStartupId: list.find((c) => c.child_id === me.childId)?.id ?? null,
      shelf,
    },
  };
});

const buySchema = z.object({ startupId: z.string().uuid(), units: z.number().int().min(1).max(SHOPPING_MAX_PIECES) });

export type BuyResult =
  | { ok: true; paid: number; newCustomer: boolean }
  | { ok: false; reason: "login" | "not_child" | "no_basket" | "limit" | "sold_out" | "own" | "closed" | "failed" };

export const buyFromStartup = createServerFn({ method: "POST" })
  .inputValidator((data: z.infer<typeof buySchema>) => buySchema.parse(data))
  .handler(async ({ data }): Promise<BuyResult> => {
    const me = await currentChild();
    if ("error" in me) return { ok: false, reason: me.error! };
    const { data: result, error } = await me.admin.rpc("jfb_market_buy" as never, {
      p_child_id: me.childId,
      p_startup_id: data.startupId,
      p_day: today(),
      p_units: data.units,
    } as never);
    if (error) {
      const m = error.message;
      if (m.includes("No basket")) return { ok: false, reason: "no_basket" };
      if (m.includes("Limit")) return { ok: false, reason: "limit" };
      if (m.includes("Sold out")) return { ok: false, reason: "sold_out" };
      if (m.includes("Own company")) return { ok: false, reason: "own" };
      if (m.includes("Bankrupt")) return { ok: false, reason: "closed" };
      console.error("buy failed", m);
      return { ok: false, reason: "failed" };
    }
    const r = result as unknown as { paid: number; newCustomer: boolean };
    return { ok: true, paid: r.paid, newCustomer: r.newCustomer };
  });

const rateSchema = z.object({ startupId: z.string().uuid(), rating: z.union([z.literal(1), z.literal(-1)]) });

export const rateStartupPurchase = createServerFn({ method: "POST" })
  .inputValidator((data: z.infer<typeof rateSchema>) => rateSchema.parse(data))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const me = await currentChild();
    if ("error" in me) return { ok: false };
    const { error } = await me.admin.rpc("jfb_market_rate" as never, {
      p_child_id: me.childId,
      p_startup_id: data.startupId,
      p_day: today(),
      p_rating: data.rating,
    } as never);
    if (error) console.error("rate failed", error.message);
    return { ok: !error };
  });

// ---------------------------------------------------------------------------
// «Παραγγελία από τον Buddy»: every day Buddy offers the company an order.
// The founder decides whether it is worth it.

export type BuddyOrderView = {
  kind: "bulk" | "rush" | "custom" | "trap";
  units: number;
  unitPrice: number;
  unitCost: number;
  extraCost: number;
  reputation: number;
  status: "open" | "accepted" | "declined";
  profit: number | null;
  piecesFree: number;
  marketPrice: number;
};

export type BuddyOrderResult = { ok: true; order: BuddyOrderView | null } | { ok: false; reason: "login" | "not_owner" | "failed" };

async function buddyOrderView(admin: Awaited<ReturnType<typeof ownStartup>> extends infer R ? (R extends { admin: infer A } ? A : never) : never, startupId: string) {
  const day = today();
  const { data: o, error } = await admin.rpc("jfb_buddy_order" as never, { p_startup_id: startupId, p_day: day } as never);
  if (error) throw new Error(error.message);
  const row = o as unknown as {
    startup_id: string | null; kind: BuddyOrderView["kind"]; units: number; unit_price: number; unit_cost: number;
    extra_cost: number; reputation: number; status: BuddyOrderView["status"]; profit: number | null;
  } | null;
  if (!row?.startup_id) return null;
  const [{ data: s }, { data: md }, { data: buys }] = await Promise.all([
    admin.from("startups").select("price, team, equipment_value").eq("id", startupId).single(),
    admin.from("jfb_market_days" as never).select("units").eq("startup_id", startupId).eq("day", day).maybeSingle(),
    admin.from("jfb_market_purchases" as never).select("units").eq("startup_id", startupId).eq("day", day),
  ]);
  const st = s as { price: number; team: number; equipment_value: number } | null;
  const used = Number((md as { units?: number } | null)?.units ?? 0) +
    ((buys ?? []) as unknown as { units: number }[]).reduce((t, b) => t + b.units, 0);
  return {
    kind: row.kind,
    units: row.units,
    unitPrice: row.unit_price,
    unitCost: row.unit_cost,
    extraCost: row.extra_cost,
    reputation: row.reputation,
    status: row.status,
    profit: row.status === "open" ? null : row.profit,
    piecesFree: st ? Math.max(st.team * 20 + Math.floor(st.equipment_value / 30) - used, 0) : 0,
    marketPrice: st?.price ?? 0,
  } satisfies BuddyOrderView;
}

export const getBuddyOrder = createServerFn({ method: "POST" })
  .inputValidator((data: { startupId: string }) => idSchema.parse(data))
  .handler(async ({ data }): Promise<BuddyOrderResult> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false, reason: owned.error! };
    try {
      return { ok: true, order: await buddyOrderView(owned.admin, data.startupId) };
    } catch (e) {
      console.error("buddy order failed", e);
      return { ok: false, reason: "failed" };
    }
  });

const answerOrderSchema = z.object({ startupId: z.string().uuid(), accept: z.boolean() });

export type AnswerOrderResult =
  | { ok: true; order: BuddyOrderView | null }
  | { ok: false; reason: "login" | "not_owner" | "no_capacity" | "no_cash" | "already" | "failed" };

export const answerBuddyOrder = createServerFn({ method: "POST" })
  .inputValidator((data: z.infer<typeof answerOrderSchema>) => answerOrderSchema.parse(data))
  .handler(async ({ data }): Promise<AnswerOrderResult> => {
    const owned = await ownStartup(data.startupId);
    if ("error" in owned) return { ok: false, reason: owned.error! };
    const { error } = await owned.admin.rpc("jfb_buddy_answer" as never, {
      p_startup_id: data.startupId,
      p_day: today(),
      p_accept: data.accept,
    } as never);
    if (error) {
      const m = error.message;
      if (m.includes("No capacity")) return { ok: false, reason: "no_capacity" };
      if (m.includes("No cash")) return { ok: false, reason: "no_cash" };
      if (m.includes("Already answered")) return { ok: false, reason: "already" };
      console.error("buddy answer failed", m);
      return { ok: false, reason: "failed" };
    }
    return { ok: true, order: await buddyOrderView(owned.admin, data.startupId) };
  });
