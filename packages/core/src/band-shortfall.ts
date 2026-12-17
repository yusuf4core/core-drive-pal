// When a main muscle gets fewer weekly sets than research suggests for the member's goal, say so in plain words, with
// the simplest change that gets there: 15 more minutes a session, one more day, or both. Each fix is checked by
// building the plan again with it, so the app only offers a change that works. Pure.
import { t } from "./i18n.ts";
import { buildEnginePlan, SESSION_LENGTHS, YOUTH_MAX_MINUTES, type EnginePlan, type PlanAnswers, type SessionLength } from "./plan-engine.ts";
import { MUSCLE_LABEL } from "./train.ts";
import { PRIMARY_GROUPS, type PlanMuscle } from "./training-plan.ts";

export type ShortMuscle = { muscle: PlanMuscle; label: string; sets: number; floor: number; text: string };
/** A one-tap change to the member's answers. */
export type PlanFix = { sessionMinutes?: SessionLength; days?: number; label: string };
/** upgrade: for bodyweight plans, the cheapest kit that adds more. */
export type BandShortfall = { muscles: ShortMuscle[]; fixes: PlanFix[]; fixText: string; upgrade?: string };
export const BAND_UPGRADE = "A resistance band is the cheapest upgrade. It costs a few pounds and gives you real rows and curls.";

const setsText = (n: number) => t("fuel:bandShortfall.sets", { value: Math.round(n * 2) / 2 });
/** Shoulders get, back gets. */
const verb = (label: string) => (/s$/.test(label) ? "get" : "gets");

/** Main muscles under the bottom of their band, biggest gap first. */
export function shortMuscles(plan: Pick<EnginePlan, "volume">): ShortMuscle[] {
  const [floor] = plan.volume.band;
  return PRIMARY_GROUPS.flatMap((muscle) => {
    const sets = plan.volume.sets[muscle] ?? 0;
    if (sets <= 0 || sets >= floor) return [];
    const label = MUSCLE_LABEL[muscle];
    return [{ muscle, label, sets, floor, text: t("fuel:bandShortfall.aWeekResearchSuggestsOr", { label, verb: verb(label), setsText: setsText(sets), floor }) }];
  }).sort((a, b) => a.sets - a.floor - (b.sets - b.floor));
}

const allReach = (plan: EnginePlan, muscles: readonly ShortMuscle[]) => muscles.every((m) => (plan.volume.sets[m.muscle] ?? 0) >= plan.volume.band[0]);

/**
 * What the member could change, tried in order: 15 more minutes a session, one more day, both. Null when nothing is
 * short. Event plans are left out: their sets follow the training phase.
 */
export function bandShortfall(a: PlanAnswers, opts: { today: string; startDate?: string }): BandShortfall | null {
  if (a.goal === "event") return null;
  const build = (b: PlanAnswers) => buildEnginePlan(b, opts);
  const now = build(a);
  if (now.deload) return null;
  const muscles = shortMuscles(now);
  if (!muscles.length) return null;
  const cap = a.age < 18 ? YOUTH_MAX_MINUTES : Math.max(...SESSION_LENGTHS);
  const longer = SESSION_LENGTHS.find((m) => m >= now.sessionMinutes + 15 && m <= cap);
  const moreDays = a.days < 6 ? a.days + 1 : null;
  const tries: PlanFix[] = [
    ...(longer ? [{ sessionMinutes: longer, label: t("fuel:bandShortfall.makeSessionsMin", { longer }) }] : []),
    ...(moreDays ? [{ days: moreDays, label: t("fuel:bandShortfall.trainDaysAWeek", { moreDays }) }] : []),
  ];
  const fixes = tries.filter((f) => allReach(build({ ...a, ...f }), muscles));
  if (!fixes.length && longer && moreDays && allReach(build({ ...a, sessionMinutes: longer, days: moreDays }), muscles)) {
    fixes.push({ sessionMinutes: longer, days: moreDays, label: t("fuel:bandShortfall.minDaysAWeek", { longer, moreDays }) });
  }
  const minutes = fixes.some((f) => f.sessionMinutes && !f.days);
  const day = fixes.some((f) => f.days && !f.sessionMinutes);
  const fixText =
    minutes && day ? t("fuel:bandShortfall.addingMinutesASessionOr", { value: longer! - now.sessionMinutes })
    : minutes ? t("fuel:bandShortfall.addingMinutesASessionGets", { value: longer! - now.sessionMinutes })
    : day ? t("fuel:bandShortfall.oneMoreDayAWeek")
    : fixes.length ? t("fuel:bandShortfall.moreMinutesASessionAnd", { value: longer! - now.sessionMinutes })
    : a.equipment === "bodyweight" ? t("fuel:bandShortfall.thisIsAsMuchAs")
    : a.age < 18 ? t("fuel:bandShortfall.sessionsStopAt60Minutes")
    : t("fuel:bandShortfall.yourWeekIsAsFull");
  return { muscles, fixes, fixText, ...(a.equipment === "bodyweight" ? { upgrade: BAND_UPGRADE } : {}) };
}
