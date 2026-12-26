// POST with the member's access token: { action, ... }. The AI coach and AI logging, on the server so the app never
// holds the OpenAI key. Every action checks, in order: signed in, consent (consents.ai_coach), the member's words (the
// UK word filter, then AI moderation), then takes one of the day's uses (claim_ai_use: 10 a day, or 40 with 4Core Plus
// at 18 or over, decided by the database from plus_entitlements; 4 a minute). The
// rules are in packages/core/src/coach.ts (cap, consent, safety, plan changes), coach-prompt.ts (what the model is
// told and sent) and ai-logging.ts (matching to our food database).
//
// Actions:
// - status: { consent, used, left, cap, resetsAt }. Uses nothing.
// - ask { message }: a server-sent event stream of CoachEvent (start, delta, replace, plan, done, error). The reply is
//   checked a sentence or so at a time, before each piece is sent: the safety rules in code (replyBreaks), the word
//   filter and AI moderation. A piece that fails replaces the whole reply with a kind line, and nothing more is sent.
// - describe { kind: "meal" | "workout", text }: items to check before saving, matched to our database.
// - photo { image }: a JPEG of a meal, as base64. Its metadata is stripped and it is never stored.
// A refusal is { ok: false, code, message, resetsAt?, support? } with status 200, so the app reads it the same way.
import { AI_DAILY_CAP, AI_USES_PER_MINUTE, aiConsented, aiResetsAt, COACH_MESSAGE_MAX, coachHistoryText, coachMaySee, contextNeeds, crisisReply, DESCRIBE_MAX, eatingReply, HISTORY_TURNS, readyPieces, replyBreaks, replyWithChanges, replyWithNoChanges, safeReplacement, sseEvent, usablePlanChanges, usesLeft, type AiUseKind, type CoachEvent, type CoachRefusal, type SupportKind } from "../../../packages/core/src/coach.ts";
import { CONTEXT_DAYS, coachContext, coachSystemPrompt, type CoachBody, DESCRIBE_MEAL_PROMPT, DESCRIBE_WORKOUT_PROMPT, MEAL_SCHEMA, PHOTO_MEAL_PROMPT, PLAN_TOOL, WORKOUT_SCHEMA, type ContextDay } from "../../../packages/core/src/coach-prompt.ts";
import { cleanFoodItems, cleanWorkoutItems, matchFoods, matchWorkout } from "../../../packages/core/src/ai-logging.ts";
import { emptyNutrients, type FoodItem, type Nutrients } from "../../../packages/core/src/foods.ts";
import { computeTargets } from "../../../packages/core/src/goals.ts";
import { series, trendChange, trendLine, type BodyEntry } from "../../../packages/core/src/body-metrics.ts";
import { ageOn, userProfileFromRow } from "../../../packages/core/src/game-replay.ts";
import { isTestData, moderateText } from "../../../packages/core/src/moderation.ts";
import { stripJpeg } from "../../../packages/core/src/jpeg.ts";
import { addDays, ukDate } from "../../../packages/core/src/time-zones.ts";
import { currentExerciseName } from "../../../packages/core/src/exercises.ts";
import type { Programme } from "../../../packages/core/src/programmes.ts";
import { checkImageWithAi, checkTextWithAi } from "../_shared/ai-moderation.ts";
import { adminClient, corsHeaders, json, userClient } from "../_shared/http.ts";
import { speaks, t } from "../_shared/i18n.ts";
import { chatCompletion, COACH_MODEL, openAiConfigured, structuredAnswer, streamParts, type ChatMessage } from "./openai.ts";

type Admin = ReturnType<typeof adminClient>;
type Me = { id: string; token: string; test: boolean };
type Body = Record<string, unknown>;

const PHOTO_MAX_BYTES = 2_000_000;

const refuse = (code: CoachRefusal, message: string, extra: Record<string, unknown> = {}) => json({ ok: false, code, message, ...extra });
const text = (x: unknown) => (typeof x === "string" ? x.trim() : "");

/** The signed-in caller, with whether the account is test data (only our scripts can set that). */
async function signedIn(req: Request): Promise<Me | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await adminClient().auth.getUser(token);
  return error || !data.user ? null : { id: data.user.id, token, test: isTestData(data.user.app_metadata) };
}

type Who = { age: number; consent: boolean; profile: Record<string, unknown> };
async function member(admin: Admin, id: string): Promise<Who> {
  const [profile, consents] = await Promise.all([
    admin.from("profiles").select("date_of_birth, sex, height_cm, weight_kg, activity, training_days, diet, goal, experience, equipment, body_response, kcal_adjust, body_fat_pct, target_weight_kg, target_date").eq("id", id).single(),
    admin.from("consents").select("kind, granted, created_at").eq("user_id", id).eq("kind", "ai_coach").order("created_at", { ascending: false }).limit(1),
  ]);
  if (profile.error) throw new Error(profile.error.message);
  const latest = consents.data?.[0];
  return { age: ageOn(profile.data.date_of_birth as string, Date.now()), consent: aiConsented(latest ? { ai_coach: latest.granted as boolean } : {}), profile: profile.data };
}

async function usedToday(admin: Admin, id: string): Promise<number> {
  const { count, error } = await admin.from("ai_uses").select("id", { count: "exact", head: true }).eq("user_id", id).eq("used_on", ukDate(Date.now()));
  if (error) throw new Error(error.message);
  return count ?? 0;
}

type Claim = { ok: true; id: string; used: number; cap?: number } | { ok: false; reason: "cap" | "slow"; used: number; cap?: number };

/** The member's daily cap, from the server: 10, or 40 with Plus at 18 or over (ai_daily_cap). Never from the app. */
async function dailyCap(admin: Admin, id: string): Promise<number> {
  const { data, error } = await admin.rpc("ai_daily_cap", { p_user: id });
  if (error) throw new Error(error.message);
  return typeof data === "number" ? data : AI_DAILY_CAP;
}
async function claim(admin: Admin, me: Me, kind: AiUseKind): Promise<Claim> {
  const { data, error } = await admin.rpc("claim_ai_use", { p_user: me.id, p_kind: kind, p_cap: AI_DAILY_CAP, p_per_minute: AI_USES_PER_MINUTE });
  if (error) throw new Error(error.message);
  return data as Claim;
}

/** A use the member never got anything for (the service failed) is given back. */
async function giveBack(admin: Admin, useId: string) {
  await admin.from("ai_uses").delete().eq("id", useId);
}

function capRefusal(c: Extract<Claim, { ok: false }>): Response {
  if (c.reason === "slow") return refuse("slow", t("coach:cap.slowDown"));
  // The app writes the line with the reset in the member's own clock (capReachedText); this one is the fallback.
  // The same words for free and Plus members: done for today. Never Plus, a price or a higher limit.
  const resetsAt = aiResetsAt(Date.now());
  const cap = c.cap ?? AI_DAILY_CAP;
  return refuse("cap", t("coach:cap.backTomorrow", { count: cap, time: "00:00" }), { resetsAt, cap });
}

/**
 * The member's own words, before any AI use: strong words and threats are refused; signs of an eating disorder or of
 * self-harm get the fixed kind reply with where to find help, and the model is never asked.
 */
async function checkMemberWords(raw: string, age: number): Promise<{ ok: true; text: string } | { ok: false; refusal: Response } | { ok: false; support: { text: string; support: SupportKind } }> {
  const basic = moderateText(raw, age);
  if (!basic.ok && basic.support === "self-harm") return { ok: false, support: crisisReply() };
  if (!basic.ok && (basic.support === "eating" || basic.hold?.includes("eating-disorder") || basic.hold?.includes("weight-cut"))) return { ok: false, support: eatingReply() };
  if (!basic.ok) return { ok: false, refusal: refuse("words", basic.reason) };
  if (basic.support === "self-harm") return { ok: false, support: crisisReply() };
  if (basic.support === "eating") return { ok: false, support: eatingReply() };
  const ai = await checkTextWithAi(basic.text);
  if (ai.support === "self-harm") return { ok: false, support: crisisReply() };
  if (ai.support === "eating") return { ok: false, support: eatingReply() };
  if (ai.held) return { ok: false, refusal: refuse("words", t("coach:safety.words")) };
  // Under 18s may write contact details to the coach: nobody else sees them. The unstarred words go to the model.
  return { ok: true, text: raw.trim() };
}

/** A piece of the coach's reply, as the member would read it: the word filter and AI moderation. */
async function replyPiecePasses(piece: string): Promise<boolean> {
  if (!piece.trim()) return true;
  const basic = moderateText(piece, 30);
  if (!basic.ok || basic.masked) return false;
  const ai = await checkTextWithAi(piece);
  return !ai.held && !ai.unavailable;
}

// ---------------------------------------------------------------- Context

const num = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0)) || 0;

async function loadPlan(db: ReturnType<typeof userClient>): Promise<Programme | null> {
  const plan = await db.from("plans").select("id, programme_id, name, goal, days_per_week, deload_every, summary").eq("is_active", true).maybeSingle();
  if (!plan.data) return null;
  const sessions = await db.from("plan_sessions").select("day_id, day_label, title, est_minutes, load, position, plan_exercises(exercise_id, name, sets, reps, target_rpe, rest_sec, is_lower, alternatives, position)").eq("plan_id", plan.data.id);
  if (sessions.error) throw new Error(sessions.error.message);
  type Ex = { exercise_id: string; name: string; sets: number; reps: string; target_rpe: number; rest_sec: number; is_lower: boolean; alternatives: string[]; position: number };
  const days = [...(sessions.data ?? [])].sort((a, b) => a.position - b.position).map((s) => ({
    id: s.day_id as string,
    dayLabel: s.day_label as string,
    title: s.title as string,
    estMinutes: s.est_minutes as number,
    load: s.load as "low" | "moderate" | "high",
    exercises: [...((s.plan_exercises ?? []) as Ex[])].sort((a, b) => a.position - b.position).map((e) => ({ id: e.exercise_id, name: currentExerciseName(e.exercise_id, e.name), sets: e.sets, reps: e.reps, targetRpe: Number(e.target_rpe), restSec: e.rest_sec, isLower: e.is_lower, alternatives: e.alternatives ?? [] })),
  }));
  const p = plan.data;
  return { id: p.programme_id as string, goal: p.goal === "lose" ? "maintain" : (p.goal as Programme["goal"]), name: p.name as string, daysPerWeek: p.days_per_week as number, deloadEvery: p.deload_every as number, summary: (p.summary as string) ?? "", days };
}

/**
 * Body metrics and their trends for the coach (coachBodyLines decides what it may see), read as the member. Null
 * when they have none. Hide numbers comes with it.
 */
async function loadBody(db: ReturnType<typeof userClient>, profile: Record<string, unknown>): Promise<{ body: CoachBody | null; hideNumbers: boolean }> {
  const today = ukDate(Date.now());
  const from = addDays(today, -60);
  const [weights, others, settings, checkIns] = await Promise.all([
    db.from("weigh_ins").select("weighed_on, weight_kg, source").gte("weighed_on", from).limit(500),
    db.from("body_measurements").select("measured_on, body_fat_pct, muscle_pct, waist_cm, source").gte("measured_on", from).limit(500),
    db.from("settings").select("hide_numbers").maybeSingle(),
    db.from("plan_checkins").select("reason, week_of").eq("kind", "nutrition").order("week_of", { ascending: false }).limit(1),
  ]);
  for (const r of [weights, others, settings, checkIns]) if (r.error) throw new Error(r.error.message);
  const entries: BodyEntry[] = [
    ...(weights.data ?? []).map((w) => ({ date: w.weighed_on as string, weightKg: num(w.weight_kg), source: w.source as BodyEntry["source"] })),
    ...(others.data ?? []).map((m) => ({ date: m.measured_on as string, bodyFatPct: m.body_fat_pct === null ? null : num(m.body_fat_pct), musclePct: m.muscle_pct === null ? null : num(m.muscle_pct), waistCm: m.waist_cm === null ? null : num(m.waist_cm), source: m.source as BodyEntry["source"] })),
  ];
  const hideNumbers = Boolean(settings.data?.hide_numbers);
  const latest = (metric: "weight" | "bodyFat" | "muscle" | "waist") => series(entries, metric).at(-1)?.value ?? null;
  const targetKg = profile["target_weight_kg"] === null || profile["target_weight_kg"] === undefined ? null : num(profile["target_weight_kg"]);
  if (!entries.length && targetKg === null) return { body: null, hideNumbers };
  const change = trendChange(trendLine(series(entries, "weight")), today);
  return {
    hideNumbers,
    body: {
      weightKg: latest("weight"),
      kgPerWeek: change?.perWeek ?? null,
      bodyFatPct: latest("bodyFat"),
      musclePct: latest("muscle"),
      waistCm: latest("waist"),
      targetKg,
      targetDate: (profile["target_date"] as string | null) ?? null,
      checkIn: (checkIns.data?.[0]?.reason as string | undefined) ?? null,
    },
  };
}

/** The last 14 days as totals, read as the member (row level security), so nothing of anyone else's can be in it. */
async function loadDays(db: ReturnType<typeof userClient>, needs: { nutrition: boolean; training: boolean }): Promise<ContextDay[]> {
  const today = ukDate(Date.now());
  const from = addDays(today, -(CONTEXT_DAYS - 1));
  const [food, water, workouts, sleep] = await Promise.all([
    needs.nutrition ? db.from("food_logs").select("logged_on, kcal, protein").gte("logged_on", from).limit(2000) : Promise.resolve({ data: [] as Array<Record<string, unknown>>, error: null }),
    needs.nutrition ? db.from("water_logs").select("logged_on, amount_ml").gte("logged_on", from).limit(2000) : Promise.resolve({ data: [] as Array<Record<string, unknown>>, error: null }),
    needs.training ? db.from("workouts").select("performed_on, title, duration_min, imported_from, finished_at").gte("performed_on", from).not("finished_at", "is", null).limit(500) : Promise.resolve({ data: [] as Array<Record<string, unknown>>, error: null }),
    needs.training ? db.from("sleep_logs").select("slept_on, duration_min").gte("slept_on", from).limit(100) : Promise.resolve({ data: [] as Array<Record<string, unknown>>, error: null }),
  ]);
  for (const r of [food, water, workouts, sleep]) if (r.error) throw new Error(r.error.message);
  const days: ContextDay[] = [];
  for (let d = from; d <= today; d = addDays(d, 1)) days.push({ date: d, kcal: 0, protein: 0, waterMl: 0, sleepHours: null, workouts: [] });
  const byDate = new Map(days.map((d) => [d.date, d]));
  for (const f of food.data ?? []) {
    const day = byDate.get(f["logged_on"] as string);
    if (day) { day.kcal += num(f["kcal"]); day.protein += num(f["protein"]); }
  }
  for (const w of water.data ?? []) { const day = byDate.get(w["logged_on"] as string); if (day) day.waterMl += num(w["amount_ml"]); }
  for (const w of workouts.data ?? []) {
    // Strava's terms: its workouts are for the member's eyes only, never another service.
    if (!coachMaySee(w["imported_from"] as string | null)) continue;
    byDate.get(w["performed_on"] as string)?.workouts.push({ title: String(w["title"] ?? ""), minutes: num(w["duration_min"]) });
  }
  for (const s of sleep.data ?? []) { const day = byDate.get(s["slept_on"] as string); if (day) day.sleepHours = Math.round((num(s["duration_min"]) / 60) * 10) / 10; }
  return days;
}

// ---------------------------------------------------------------- Actions

async function status(admin: Admin, me: Me, who: Who): Promise<Response> {
  const [used, cap] = await Promise.all([usedToday(admin, me.id), dailyCap(admin, me.id)]);
  return json({ ok: true, consent: who.consent, used, left: usesLeft(used, cap), cap, resetsAt: aiResetsAt(Date.now()) });
}

async function saveMessages(admin: Admin, me: Me, rows: Array<{ role: "member" | "coach"; body: string; plan_changes?: unknown; support?: SupportKind | null }>): Promise<string | null> {
  const { data, error } = await admin.from("coach_messages").insert(rows.map((r, i) => ({ user_id: me.id, role: r.role, body: r.body.slice(0, 8000), plan_changes: r.plan_changes ?? [], support: r.support ?? null, created_at: new Date(Date.now() + i).toISOString() }))).select("id, role");
  if (error) throw new Error(error.message);
  return (data ?? []).find((r) => r.role === "coach")?.id ?? null;
}

function eventStream(work: (send: (e: CoachEvent) => void) => Promise<void>): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (e: CoachEvent) => controller.enqueue(encoder.encode(sseEvent(e)));
      try {
        await work(send);
      } catch (error) {
        console.error("coach stream", error);
        send({ type: "error", code: "unavailable", message: t("errors:coach.unavailable") });
      }
      controller.close();
    },
  });
  return new Response(body, { headers: { ...corsHeaders, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache" } });
}

async function ask(admin: Admin, me: Me, who: Who, body: Body): Promise<Response> {
  const raw = text(body["message"]);
  if (!raw) return refuse("empty", t("errors:coach.writeSomething"));
  if (raw.length > COACH_MESSAGE_MAX) return refuse("too-long", t("errors:coach.tooLong", { max: COACH_MESSAGE_MAX }));
  const words = await checkMemberWords(raw, who.age);
  if (!words.ok && "refusal" in words) return words.refusal;
  if (!words.ok) {
    // Help, not a use: the fixed reply is saved with the chat, and nothing goes to OpenAI.
    const fixed = words.support;
    const id = await saveMessages(admin, me, [{ role: "member", body: raw }, { role: "coach", body: fixed.text, support: fixed.support }]);
    const left = usesLeft(await usedToday(admin, me.id), await dailyCap(admin, me.id));
    return eventStream(async (send) => {
      send({ type: "start", left });
      send({ type: "replace", text: fixed.text, support: fixed.support });
      send({ type: "done", id, left });
    });
  }
  const claimed = await claim(admin, me, "coach");
  if (!claimed.ok) return capRefusal(claimed);
  const left = usesLeft(claimed.used, claimed.cap);

  const db = userClient(me.token);
  const needs = contextNeeds(words.text);
  let plan: Programme | null = null;
  let days: ContextDay[] = [];
  let history: Array<{ role: string; body: string; support: string | null }> = [];
  let targets = null;
  let bodyMetrics: CoachBody | null = null;
  let hideNumbers = false;
  try {
    const [p, d, h] = await Promise.all([
      needs.training ? loadPlan(db) : Promise.resolve(null),
      loadDays(db, needs),
      admin.from("coach_messages").select("role, body, support, created_at").eq("user_id", me.id).order("created_at", { ascending: false }).limit(HISTORY_TURNS),
    ]);
    plan = p;
    days = d;
    history = ((h.data ?? []) as typeof history).reverse();
    if (needs.nutrition) {
      const tg = computeTargets(userProfileFromRow(who.profile as never), who.age, true);
      targets = { kcal: tg.kcal, protein: tg.protein, carbs: tg.carbs, fat: tg.fat, waterMl: tg.waterMl };
      const loaded = await loadBody(db, who.profile);
      bodyMetrics = loaded.body;
      hideNumbers = loaded.hideNumbers;
    }
  } catch (error) {
    await giveBack(admin, claimed.id);
    throw error;
  }
  // Signs of an eating disorder in the last day of the chat: no numbers in any reply.
  const eating = history.some((m) => m.support === "eating");
  const context = coachContext({ age: who.age, goal: (who.profile["goal"] as string) ?? null, experience: (who.profile["experience"] as string) ?? null, equipment: (who.profile["equipment"] as string) ?? null, trainingDays: (who.profile["training_days"] as number) ?? null, targets, plan, days, body: eating ? null : bodyMetrics, hideNumbers }, needs);
  const messages: ChatMessage[] = [
    { role: "system", content: `${coachSystemPrompt(who.age)}\n\n${context}` },
    // A coach turn goes back without our own fixed lines and any promise to tap Apply (coachHistoryText), so the
    // model never reads them as its own words; a turn with nothing of the model's left is not sent.
    ...history.flatMap((m): ChatMessage[] => {
      if (m.role !== "coach") return [{ role: "user", content: m.body }];
      const content = coachHistoryText(m.body);
      return content === null ? [] : [{ role: "assistant", content }];
    }),
    { role: "user", content: words.text },
  ];

  return eventStream(async (send) => {
    send({ type: "start", left });
    const abort = new AbortController();
    const upstream = await chatCompletion({ messages, stream: true, max_completion_tokens: 450, ...(plan && needs.training ? { tools: [PLAN_TOOL], parallel_tool_calls: false } : {}) }, { fake: me.test, signal: abort.signal }).catch(() => null);
    if (!upstream || !upstream.ok || !upstream.body) {
      await giveBack(admin, claimed.id);
      send({ type: "error", code: "unavailable", message: t("errors:coach.unavailable") });
      return;
    }
    let shown = "";
    let pending = "";
    let toolArgs = "";
    let replaced: string | null = null;
    const check = async (pieces: string[]) => {
      for (const piece of pieces) {
        const broken = replyBreaks(shown + piece, { age: who.age, eating });
        if (broken.length) {
          replaced = safeReplacement(broken);
          return;
        }
        if (!(await replyPiecePasses(piece))) {
          replaced = t("coach:safety.held");
          return;
        }
        shown += piece;
        send({ type: "delta", text: piece });
      }
    };
    try {
      for await (const part of streamParts(upstream)) {
        if (part.toolArgs) toolArgs += part.toolArgs;
        if (!part.text) continue;
        pending += part.text;
        const { ready, rest } = readyPieces(pending);
        pending = rest;
        await check(ready);
        if (replaced) break;
      }
      if (!replaced) await check(readyPieces(pending, true).ready);
    } catch (error) {
      console.error("coach upstream", error);
      if (!shown) {
        await giveBack(admin, claimed.id);
        send({ type: "error", code: "unavailable", message: t("errors:coach.unavailable") });
        return;
      }
    } finally {
      abort.abort();
    }
    let changes: ReturnType<typeof usablePlanChanges> = [];
    let suggested: unknown[] = [];
    if (!replaced && toolArgs) {
      try {
        const raw = (JSON.parse(toolArgs) as { changes?: unknown }).changes;
        suggested = Array.isArray(raw) ? raw : [];
        changes = usablePlanChanges(plan, suggested, who.age);
      } catch {
        changes = [];
      }
      // A change's reason is shown too: it passes the same checks as the reply.
      const whys = changes.map((c) => c.why).join(" ");
      if (changes.length && (replyBreaks(whys, { age: who.age, eating }).length || !(await replyPiecePasses(whys)))) changes = [];
    }
    // How the reply ends is ours, not the model's: with change cards, our line announcing them and that nothing changes
    // until Apply (replyWithChanges); with every suggestion dropped, a plain line saying there is nothing to apply
    // (replyWithNoChanges). The new text is checked as every reply is, the safety rules and then moderation, before
    // anything of it is sent; if it fails, the safe reply shows and no card does.
    let ending: string | null = null;
    if (!replaced) {
      const rewritten = changes.length ? replyWithChanges(shown, changes.length) : replyWithNoChanges(shown, plan, suggested, 0, who.age, { eating });
      if (rewritten !== null) {
        const broken = replyBreaks(rewritten, { age: who.age, eating });
        if (broken.length) replaced = safeReplacement(broken);
        else if (!(await replyPiecePasses(rewritten))) replaced = t("coach:safety.held");
        else ending = rewritten;
        if (replaced) changes = [];
      }
    }
    if (replaced) send({ type: "replace", text: replaced, support: eating ? "eating" : null });
    else if (changes.length) send({ type: "plan", changes });
    if (ending) send({ type: "replace", text: ending });
    const reply = replaced ?? ending ?? (shown.trim() || t("coach:safety.general"));
    if (!replaced && !ending && !shown.trim()) send({ type: "delta", text: reply });
    const id = await saveMessages(admin, me, [{ role: "member", body: words.text }, { role: "coach", body: reply, plan_changes: changes, support: replaced && eating ? "eating" : null }]);
    send({ type: "done", id, left });
  });
}

async function catalogue(admin: Admin, db: ReturnType<typeof userClient>): Promise<FoodItem[]> {
  const [foods, saved] = await Promise.all([
    admin.from("foods").select("id, name, brand, barcode, serving_label, serving_grams, per_100g"),
    db.from("saved_foods").select("id, name, brand, barcode, serving_label, serving_grams, per_100g, per_serving"),
  ]);
  if (foods.error) throw new Error(foods.error.message);
  const n = (v: unknown): Nutrients => ({ ...emptyNutrients(), ...((v && typeof v === "object" ? v : {}) as Partial<Nutrients>) });
  const item = (r: Record<string, unknown>, id: string): FoodItem => ({
    id, name: r["name"] as string, ...(r["brand"] ? { brand: r["brand"] as string } : {}), ...(r["barcode"] ? { barcode: r["barcode"] as string } : {}),
    servingLabel: r["serving_label"] as string, servingGrams: Number(r["serving_grams"]), per100g: n(r["per_100g"]), ...(r["per_serving"] ? { perServing: n(r["per_serving"]) } : {}),
  });
  return [...(saved.data ?? []).map((r) => item(r, `saved:${r.id}`)), ...(foods.data ?? []).map((r) => item(r, r.id as string))];
}

/** The model's names, as the member will read them: anything the filter would stop is dropped. */
const readable = (name: string) => moderateText(name, 30).ok;

async function describe(admin: Admin, me: Me, who: Who, body: Body): Promise<Response> {
  const kind = body["kind"] === "workout" ? "workout" : "meal";
  const raw = text(body["text"]);
  if (!raw) return refuse("empty", t("errors:coach.writeSomething"));
  if (raw.length > DESCRIBE_MAX) return refuse("too-long", t("errors:coach.tooLong", { max: DESCRIBE_MAX }));
  const words = await checkMemberWords(raw, who.age);
  if (!words.ok && "refusal" in words) return words.refusal;
  if (!words.ok) return json({ ok: true, items: [], support: words.support.support, message: words.support.text });
  const claimed = await claim(admin, me, kind === "meal" ? "describe_meal" : "describe_workout");
  if (!claimed.ok) return capRefusal(claimed);
  const res = await chatCompletion({
    messages: [{ role: "system", content: kind === "meal" ? DESCRIBE_MEAL_PROMPT : DESCRIBE_WORKOUT_PROMPT }, { role: "user", content: words.text }],
    response_format: { type: "json_schema", json_schema: kind === "meal" ? MEAL_SCHEMA : WORKOUT_SCHEMA },
    max_completion_tokens: 900,
  }, { fake: me.test }).catch(() => null);
  const parsed = res ? await structuredAnswer(res).catch(() => null) : null;
  if (parsed === null) {
    await giveBack(admin, claimed.id);
    return refuse("unavailable", t("errors:coach.unavailable"));
  }
  const left = usesLeft(claimed.used, claimed.cap);
  if (kind === "meal") {
    const items = matchFoods(cleanFoodItems(parsed).filter((i) => readable(i.name)), await catalogue(admin, userClient(me.token)));
    return json({ ok: true, kind, items, left });
  }
  const items = matchWorkout(cleanWorkoutItems(parsed).filter((i) => readable(i.name))).map((m) =>
    m.kind === "exercise" ? { ...m, exercise: m.exercise ? { id: m.exercise.id, name: m.exercise.name } : null } : { ...m, activity: m.activity ? { id: m.activity.id, label: m.activity.label } : null },
  );
  return json({ ok: true, kind, items, left });
}

function fromBase64(s: string): Uint8Array | null {
  try {
    const bin = atob(s.replace(/^data:image\/jpeg;base64,/, ""));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function toBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

async function photo(admin: Admin, me: Me, body: Body): Promise<Response> {
  const bytes = typeof body["image"] === "string" ? fromBase64(body["image"]) : null;
  if (!bytes || bytes.length > PHOTO_MAX_BYTES) return refuse("too-long", t("errors:coach.photoTooBig"));
  // No location or camera data goes anywhere.
  const stripped = stripJpeg(bytes);
  if (!stripped.ok) return refuse("empty", t("errors:coach.photoUnreadable"));
  const checked = await checkImageWithAi(stripped.bytes);
  if (checked.held) return refuse("words", checked.unavailable ? t("errors:coach.unavailable") : t("errors:coach.photoNotFood"));
  const claimed = await claim(admin, me, "photo_meal");
  if (!claimed.ok) return capRefusal(claimed);
  const res = await chatCompletion({
    messages: [{ role: "system", content: PHOTO_MEAL_PROMPT }, { role: "user", content: [{ type: "text", text: "List the food and drink in this photo." }, { type: "image_url", image_url: { url: `data:image/jpeg;base64,${toBase64(stripped.bytes)}`, detail: "low" } }] }],
    response_format: { type: "json_schema", json_schema: MEAL_SCHEMA },
    max_completion_tokens: 900,
  }, { fake: me.test }).catch(() => null);
  const parsed = res ? await structuredAnswer(res).catch(() => null) : null;
  if (parsed === null) {
    await giveBack(admin, claimed.id);
    return refuse("unavailable", t("errors:coach.unavailable"));
  }
  const items = matchFoods(cleanFoodItems(parsed).filter((i) => readable(i.name)), await catalogue(admin, userClient(me.token)));
  return json({ ok: true, kind: "meal", items, left: usesLeft(claimed.used, claimed.cap) });
}

/**
 * For admins: whether OpenAI answers the coach's model, with OpenAI's own status and error. One word is sent and
 * nothing of any member's. Not counted as a use.
 */
async function setup(admin: Admin, me: Me): Promise<Response> {
  const { data } = await admin.from("admins").select("user_id").eq("user_id", me.id).maybeSingle();
  if (!data) return json({ error: t("errors:server.notAllowed") }, 403);
  const res = await chatCompletion({ messages: [{ role: "user", content: "Say OK." }], max_completion_tokens: 5 }, { fake: false });
  const detail = res.ok ? null : ((await res.json().catch(() => null)) as { error?: { message?: string; code?: string } } | null)?.error ?? null;
  return json({ ok: res.ok, status: res.status, model: COACH_MODEL, keySet: openAiConfigured(), error: detail });
}

Deno.serve(speaks(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const me = await signedIn(req);
  if (!me) return json({ error: t("errors:server.signInProgress") }, 401);
  try {
    const body = (await req.json().catch(() => ({}))) as Body;
    const admin = adminClient();
    const who = await member(admin, me.id);
    const action = body["action"];
    if (action === "status") return await status(admin, me, who);
    if (action === "setup") return await setup(admin, me);
    if (!who.consent) return refuse("consent", t("errors:coach.noConsent"));
    if (action === "ask") return await ask(admin, me, who, body);
    if (action === "describe") return await describe(admin, me, who, body);
    if (action === "photo") return await photo(admin, me, body);
    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    console.error(error);
    return refuse("unavailable", t("errors:coach.unavailable"));
  }
}));
