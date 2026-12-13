// Compile-time check that database enums match the types in packages/core. Run by tsc (bun run --filter @4core/api typecheck).
import type { Enums } from "../src/client";
import type { ActivityLevel, DietType, ProfileGoalType, Sex } from "@4core/core/goals";
import type { LogSource, MealType } from "@4core/core/log";
import type { PlanPreferences, Split } from "@4core/core/training-plan";
import type { ProgrammeDay, LoggedSet } from "@4core/core/programmes";
import type { CardioSummary } from "@4core/core/tracking";
import type { ProgressMetric } from "@4core/core/exercise-progress";
import type { SessionFeeling } from "@4core/core/session-feedback";
import type { BadgeFamily, LeagueTier, PrivacySettings, SundayResult, XpEventType } from "@4core/core/game";
import type { EventGoal } from "@4core/core/goal-plans";
import type { Phase } from "@4core/core/goal-phases";
import type { TrainingTimeSlot } from "@4core/core/onboarding";

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const agree = <T extends true>(): T => true as T;

export const checks = [
  agree<Same<Enums<"sex">, Sex>>(),
  agree<Same<Enums<"goal_type">, ProfileGoalType>>(),
  agree<Same<Enums<"activity_level">, ActivityLevel>>(),
  agree<Same<Enums<"diet_type">, DietType>>(),
  agree<Same<Enums<"experience_level">, PlanPreferences["experience"]>>(),
  agree<Same<Enums<"equipment_access">, PlanPreferences["equipment"]>>(),
  agree<Same<Enums<"plan_split">, Split>>(),
  agree<Same<Enums<"meal_type">, MealType>>(),
  agree<Same<Enums<"log_source">, LogSource>>(),
  agree<Same<Enums<"session_load">, ProgrammeDay["load"]>>(),
  agree<Same<Enums<"set_type">, NonNullable<LoggedSet["setType"]>>>(),
  agree<Same<Enums<"cardio_tracking_type">, CardioSummary["trackingType"]>>(),
  agree<Same<Enums<"cardio_source">, CardioSummary["source"]>>(),
  agree<Same<Enums<"progress_metric">, ProgressMetric>>(),
  agree<Same<Enums<"session_feeling">, SessionFeeling>>(),
  agree<Same<Enums<"xp_event_type">, XpEventType>>(),
  agree<Same<Enums<"badge_family">, BadgeFamily>>(),
  agree<Same<Enums<"league_tier">, LeagueTier>>(),
  agree<Same<Enums<"league_outcome">, SundayResult["outcome"]>>(),
  agree<Same<Enums<"profile_visibility">, PrivacySettings["visibility"]>>(),
  agree<Same<Enums<"event_goal">, EventGoal>>(),
  agree<Same<Enums<"plan_phase">, Phase>>(),
  agree<Same<Enums<"training_time_slot">, TrainingTimeSlot>>(),
];
