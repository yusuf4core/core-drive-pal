import { goalPlanState, readGoalConfig, type GoalPlanConfig, type GoalPlanState } from "@4core/core/goal-plans";
import type { Programme, WorkoutEntry } from "@4core/core/programmes";
import type { TailoredPlan } from "@4core/core/training-plan";
import { currentUserId, unwrap, unwrapMaybe, unwrapRpcMaybe, type Db, type Enums, type Tables } from "./client";
import type { Json } from "./database.types";
import { programmeToRows, rowsToProgramme } from "./mappers";

export type SavedPlan = { plan: Tables<"plans">; programme: Programme };

/**
 * Saves a plan as a new version. When it is active, the user's other plans are switched off first
 * (the database allows one active plan per user).
 */
/** `preferences` carries the member's setup (equipment and so on) over to a custom plan, which has none of its own. */
export async function savePlan(db: Db, programme: Programme | TailoredPlan, opts: { source: Enums<"plan_source">; active?: boolean; preferences?: Json | null; details?: Json; event?: GoalPlanState } = { source: "generated" }): Promise<SavedPlan> {
  const userId = await currentUserId(db);
  const active = opts.active ?? true;
  const previous = unwrap(await db.from("plans").select("version").eq("programme_id", programme.id).order("version", { ascending: false }).limit(1));
  const rows = programmeToRows(programme, userId, { source: opts.source, version: (previous[0]?.version ?? 0) + 1, active });
  if (opts.preferences !== undefined && rows.plan.preferences === null) rows.plan.preferences = opts.preferences;
  if (opts.details !== undefined && rows.plan.details === null) rows.plan.details = opts.details;
  if (opts.event) Object.assign(rows.plan, { goal_type: opts.event.config.goal, event_date: opts.event.config.eventDate, phase: opts.event.phase, details: goalDetails(opts.event) });
  if (active) unwrapMaybe(await db.from("plans").update({ is_active: false }).eq("user_id", userId).eq("is_active", true));
  const plan = unwrap(await db.from("plans").insert(rows.plan).select("*").single());
  if (rows.sessions.length) unwrapMaybe(await db.from("plan_sessions").insert(rows.sessions.map((s) => s.row)));
  const exercises = rows.sessions.flatMap((s) => s.exercises);
  if (exercises.length) unwrapMaybe(await db.from("plan_exercises").insert(exercises));
  return { plan, programme: { ...programme } };
}

// ---------------------------------------------------------------- Event plans

const goalDetails = (state: GoalPlanState): Json => ({ goal: state.config, stamp: state.stamp }) as unknown as Json;

/** An event plan's setup, or null for any other plan. */
export function goalConfigOf(plan: Tables<"plans">): GoalPlanConfig | null {
  return plan.goal_type ? readGoalConfig((plan.details as { goal?: unknown } | null)?.goal) : null;
}

/** Which week the saved sessions were built for. */
export function goalStampOf(plan: Tables<"plans">): string | null {
  return (plan.details as { stamp?: string } | null)?.stamp ?? null;
}

type Logged = Array<Pick<WorkoutEntry, "programmeId" | "date">>;

/** Saves an event plan and makes it the active one. The plan it replaces stays, to switch back to. */
export async function saveGoalPlan(db: Db, config: GoalPlanConfig, opts: { today: string; workouts: Logged; preferences: Json | null }): Promise<SavedPlan> {
  const state = goalPlanState(config, opts.workouts, opts.today);
  return savePlan(db, state.programme, { source: "generated", active: true, preferences: opts.preferences, event: state });
}

/** Brings an event plan's sessions up to this week: a new phase, a step on, or a change after a missed week. */
export async function refreshGoalPlan(db: Db, saved: SavedPlan, state: GoalPlanState): Promise<SavedPlan> {
  unwrapRpcMaybe(await db.rpc("apply_goal_week", { target_plan: saved.plan.id, new_phase: state.phase, new_summary: state.programme.summary, new_details: goalDetails(state)!, new_sessions: state.programme.days as unknown as NonNullable<Json> }));
  return getPlan(db, saved.plan.id);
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
