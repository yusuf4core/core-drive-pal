// The AI coach and AI logging, through the coach edge function (supabase/functions/coach). The app never holds the
// OpenAI key, and the cap, consent and safety rules are all enforced there. Rules: packages/core/src/coach.ts.
import { sseReader, type CoachEvent, type CoachRefusal, type PlanChange, type SupportKind } from "@4core/core/coach";
import type { FoodMatch, WorkoutMatch } from "@4core/core/ai-logging";
import { currentLanguage, LANGUAGE_HEADER, t } from "@4core/core/i18n";
import { currentUserId, MemberError, unwrap, unwrapMaybe, type Db } from "./client";

export type CoachStatus = { consent: boolean; used: number; left: number; cap: number; resetsAt: number };
export type CoachRefusalBody = { ok: false; code: CoachRefusal; message: string; resetsAt?: number; support?: SupportKind | null };

/**
 * A refusal the member should read: the cap, the minute limit, no consent, words, or the service being down. A
 * MemberError, so memberMessage shows its words.
 */
export class CoachRefused extends MemberError {
  constructor(override readonly code: CoachRefusal, message: string, readonly resetsAt?: number) {
    super(message, code);
  }
}

const unavailable = () => new CoachRefused("unavailable", t("errors:coach.unavailable"));

async function call<T>(db: Db, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.functions.invoke<T | CoachRefusalBody>("coach", { body });
  if (error || !data) throw unavailable();
  const refusal = data as CoachRefusalBody;
  if (refusal.ok === false) throw new CoachRefused(refusal.code, refusal.message, refusal.resetsAt);
  return data as T;
}

export async function coachStatus(db: Db): Promise<CoachStatus> {
  return call<CoachStatus>(db, { action: "status" });
}

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

/**
 * Asks the coach, calling onEvent as the reply arrives a piece at a time. Pass a fetch that can stream a response
 * body (expo/fetch on the phone). Throws CoachRefused before any event when the question cannot be asked.
 */
export async function askCoach(db: Db, message: string, opts: { fetch: Fetch; onEvent: (e: CoachEvent) => void; signal?: AbortSignal }): Promise<void> {
  const inner = db as unknown as { supabaseUrl: string; supabaseKey: string };
  const { data } = await db.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw unavailable();
  let res: Response;
  try {
    res = await opts.fetch(`${inner.supabaseUrl.replace(/\/$/, "")}/functions/v1/coach`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, apikey: inner.supabaseKey, "Content-Type": "application/json", Accept: "text/event-stream", [LANGUAGE_HEADER]: currentLanguage() },
      body: JSON.stringify({ action: "ask", message }),
      ...(opts.signal ? { signal: opts.signal } : {}),
    });
  } catch {
    throw unavailable();
  }
  if (!res.ok) throw unavailable();
  if (!(res.headers.get("content-type") ?? "").includes("text/event-stream")) {
    const refusal = (await res.json().catch(() => null)) as CoachRefusalBody | null;
    throw refusal && refusal.ok === false ? new CoachRefused(refusal.code, refusal.message, refusal.resetsAt) : unavailable();
  }
  const read = sseReader();
  if (!res.body) {
    for (const e of read(await res.text())) opts.onEvent(e);
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    for (const e of read(decoder.decode(value, { stream: true }))) opts.onEvent(e);
  }
  for (const e of read(decoder.decode() + "\n\n")) opts.onEvent(e);
}

export type DescribedMeal = { kind: "meal"; items: FoodMatch[]; left: number; support?: SupportKind; message?: string };
export type DescribedWorkout = { kind: "workout"; items: Array<WorkoutMatch & { exercise?: { id: string; name: string } | null; activity?: { id: string; label: string } | null }>; left: number; support?: SupportKind; message?: string };

/** A meal or workout in the member's words, as items to check before saving. Foods come matched to our database. */
export async function describeLog(db: Db, kind: "meal", text: string): Promise<DescribedMeal>;
export async function describeLog(db: Db, kind: "workout", text: string): Promise<DescribedWorkout>;
export async function describeLog(db: Db, kind: "meal" | "workout", text: string): Promise<DescribedMeal | DescribedWorkout> {
  const out = await call<DescribedMeal | DescribedWorkout>(db, { action: "describe", kind, text });
  return { ...out, kind, items: out.items ?? [] } as DescribedMeal | DescribedWorkout;
}

/** A meal photo (a JPEG, as base64). It is checked and read on the server, and never stored. */
export async function photoLog(db: Db, jpegBase64: string): Promise<DescribedMeal> {
  const out = await call<DescribedMeal>(db, { action: "photo", image: jpegBase64 });
  return { ...out, kind: "meal", items: out.items ?? [] };
}

export type CoachMessage = { id: string; role: "member" | "coach"; body: string; planChanges: PlanChange[]; applied: number[]; support: SupportKind | null; createdAt: string };

/** The newest messages, oldest first. */
export async function listCoachMessages(db: Db, limit = 50): Promise<CoachMessage[]> {
  const rows = unwrap(await db.from("coach_messages").select("id, role, body, plan_changes, applied, support, created_at").order("created_at", { ascending: false }).limit(limit));
  return rows.reverse().map((r) => ({
    id: r.id,
    role: r.role === "coach" ? "coach" : "member",
    body: r.body,
    planChanges: Array.isArray(r.plan_changes) ? (r.plan_changes as unknown as PlanChange[]) : [],
    applied: Array.isArray(r.applied) ? (r.applied as number[]).filter((n) => typeof n === "number") : [],
    support: r.support === "eating" || r.support === "self-harm" ? r.support : null,
    createdAt: r.created_at,
  }));
}

/** Records which of a reply's plan changes the member applied. */
export async function markPlanChangesApplied(db: Db, messageId: string, applied: number[]): Promise<void> {
  unwrapMaybe(await db.from("coach_messages").update({ applied }).eq("id", messageId));
}

/** Deletes the whole chat. Uses already spent today stay spent. */
export async function clearCoachMessages(db: Db): Promise<void> {
  unwrapMaybe(await db.from("coach_messages").delete().eq("user_id", await currentUserId(db)));
}

/** The member's latest answer to the AI consent, with when it was given. */
export async function getAiConsent(db: Db): Promise<{ granted: boolean; at: string | null }> {
  const row = unwrapMaybe(await db.from("consents").select("granted, created_at").eq("kind", "ai_coach").order("created_at", { ascending: false }).limit(1).maybeSingle());
  return row ? { granted: row.granted, at: row.created_at } : { granted: false, at: null };
}
