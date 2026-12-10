import type { Programme } from "@4core/core/programmes";
import type { TailoredPlan } from "@4core/core/training-plan";
import { currentUserId, unwrap, unwrapMaybe, type Db, type Enums, type Tables } from "./client";
import type { Json } from "./database.types";
import { programmeToRows, rowsToProgramme } from "./mappers";

export type SavedPlan = { plan: Tables<"plans">; programme: Programme };

/**
 * Saves a plan as a new version. When it is active, the user's other plans are switched off first
 * (the database allows one active plan per user).
 */
/** `preferences` carries the member's setup (equipment and so on) over to a custom plan, which has none of its own. */
export async function savePlan(db: Db, programme: Programme | TailoredPlan, opts: { source: Enums<"plan_source">; active?: boolean; preferences?: Json | null } = { source: "generated" }): Promise<SavedPlan> {
  const userId = await currentUserId(db);
  const active = opts.active ?? true;
  const previous = unwrap(await db.from("plans").select("version").eq("programme_id", programme.id).order("version", { ascending: false }).limit(1));
  const rows = programmeToRows(programme, userId, { source: opts.source, version: (previous[0]?.version ?? 0) + 1, active });
  if (opts.preferences !== undefined && rows.plan.preferences === null) rows.plan.preferences = opts.preferences;
  if (active) unwrapMaybe(await db.from("plans").update({ is_active: false }).eq("user_id", userId).eq("is_active", true));
  const plan = unwrap(await db.from("plans").insert(rows.plan).select("*").single());
  if (rows.sessions.length) unwrapMaybe(await db.from("plan_sessions").insert(rows.sessions.map((s) => s.row)));
  const exercises = rows.sessions.flatMap((s) => s.exercises);
  if (exercises.length) unwrapMaybe(await db.from("plan_exercises").insert(exercises));
  return { plan, programme: { ...programme } };
}

export async function getActivePlan(db: Db): Promise<SavedPlan | null> {
  const plan = unwrapMaybe(await db.from("plans").select("*").eq("is_active", true).maybeSingle());
  return plan ? loadPlan(db, plan) : null;
}

export async function getPlan(db: Db, planId: string): Promise<SavedPlan> {
  return loadPlan(db, unwrap(await db.from("plans").select("*").eq("id", planId).single()));
}

export async function listPlans(db: Db): Promise<Array<Tables<"plans">>> {
  return unwrap(await db.from("plans").select("*").order("created_at", { ascending: false }));
}

export async function activatePlan(db: Db, planId: string): Promise<void> {
  const userId = await currentUserId(db);
  unwrapMaybe(await db.from("plans").update({ is_active: false }).eq("user_id", userId).eq("is_active", true));
  unwrapMaybe(await db.from("plans").update({ is_active: true }).eq("id", planId));
}

async function loadPlan(db: Db, plan: Tables<"plans">): Promise<SavedPlan> {
  const sessions = unwrap(await db.from("plan_sessions").select("*, plan_exercises(*)").eq("plan_id", plan.id));
  return { plan, programme: rowsToProgramme(plan, sessions) };
}
