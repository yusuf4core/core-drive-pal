import type { LogEntry } from "./log.ts";
import { recoveryStatus } from "./simple.ts";

export const SLEEP_GOAL_HOURS = 8;
export const CAN_FLUID_ML = 330;
/** Recovery closes with enough sleep and at least this readiness. */
export const RECOVERY_READY = 60;
/** How the Recovery ring fills before it closes: sleep against its goal, and readiness. */
export const RECOVERY_SHARE = { sleep: 0.65, readiness: 0.35 } as const;

/** What fills the Energy core, as the Fuel card and the Energy sheet both say it. */
export const ENERGY_FILLS = "Calories and protein fill your Energy core.";

export type CoreId = "energy" | "performance" | "hydration" | "recovery";

export type CoreDatum = {
  id: CoreId;
  name: string;
  value: number;
  closed: boolean;
  detail: string;
  shortStatus: string;
};

export type CoreInputs = {
  kcal: number;
  kcalTarget: number;
  protein: number;
  proteinTarget: number;
  waterMl: number;
  waterTargetMl: number;
  canCount: number;
  trainingDay: boolean;
  workoutLoggedToday: boolean;
  /** The most of Performance a workout today earned without closing it, 0 to 1 (a GPS session short of the plan). */
  performanceShare?: number;
  restDayLogged: boolean;
  sessionTime: string | null;
  sleepHours: number;
  readinessScore: number;
  forceClosed?: boolean;
  simpleMode?: boolean;
};

const cap = (value: number) => Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
const ratio = (value: number, target: number) => cap(target > 0 ? (value / target) * 100 : 0);

export function clampCorePct(value: number): number {
  return Math.round(cap(value));
}

export function canFluidMl(log: Pick<LogEntry, "kind" | "qty">[]): number {
  return log.filter((entry) => entry.kind === "4core").reduce((total, entry) => total + entry.qty * CAN_FLUID_ML, 0);
}

export function formatSleep(hours: number): string {
  const mins = Math.max(0, Math.round(hours * 60));
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export function formatLitres(ml: number): string {
  const safe = Math.max(0, Number.isFinite(ml) ? ml : 0);
  const rounded = (safe / 1000).toFixed(1).replace(/\.0$/, "");
  return rounded === "-0" ? "0" : rounded;
}

export function summarizeCores(cores: CoreDatum[]): { closedCount: number; allClosed: boolean } {
  const closedCount = cores.filter((core) => core.closed).length;
  return { closedCount, allClosed: closedCount === 4 };
}

export function buildCores(input: CoreInputs): CoreDatum[] {
  const kcalPct = ratio(input.kcal, input.kcalTarget);
  const proteinPct = ratio(input.protein, input.proteinTarget);
  const hydrationMl = input.waterMl + input.canCount * CAN_FLUID_ML;
  const sleepPct = ratio(input.sleepHours, SLEEP_GOAL_HOURS);

  const energyClosed = input.forceClosed || (kcalPct >= 100 && proteinPct >= 100);
  const performanceClosed = input.forceClosed || input.workoutLoggedToday || (!input.trainingDay && input.restDayLogged);
  const hydrationClosed = input.forceClosed || ratio(hydrationMl, input.waterTargetMl) >= 100;
  const recoveryClosed = input.forceClosed || (input.sleepHours >= SLEEP_GOAL_HOURS && input.readinessScore >= RECOVERY_READY);

  const energy = energyClosed ? 100 : Math.min(99, clampCorePct((kcalPct + proteinPct) / 2));
  const performance = performanceClosed ? 100 : Math.min(99, clampCorePct((input.performanceShare ?? 0) * 100));
  const hydration = hydrationClosed ? 100 : Math.min(99, clampCorePct(ratio(hydrationMl, input.waterTargetMl)));
  const recovery = recoveryClosed ? 100 : Math.min(92, clampCorePct(sleepPct * RECOVERY_SHARE.sleep + cap(input.readinessScore) * RECOVERY_SHARE.readiness));

  const performanceDetail = input.forceClosed
    ? "Session done"
    : input.workoutLoggedToday
      ? "Session done"
      : performance > 0
        ? `${performance}% of a session`
        : input.trainingDay
        ? input.sessionTime
          ? `Session at ${input.sessionTime}`
          : "Session time not set"
        : input.restDayLogged
          ? "Rest day logged"
          : "Log your rest day";

  const recWord = recoveryStatus(input.readinessScore);
  const recoveryDetail = recoveryClosed
    ? input.simpleMode
      ? "Recovery: good"
      : `Closed · ${formatSleep(input.forceClosed ? SLEEP_GOAL_HOURS : input.sleepHours)} sleep`
    : input.simpleMode
      ? `Recovery: ${recWord}`
      : `${formatSleep(input.sleepHours)} · ${input.readinessScore} readiness`;

  return [
    {
      id: "energy",
      name: "Energy",
      value: energy,
      closed: energyClosed,
      detail: input.forceClosed ? "Calories and protein closed" : `${Math.round(input.kcal).toLocaleString("en-GB")} of ${input.kcalTarget.toLocaleString("en-GB")} kcal`,
      shortStatus: energyClosed ? "Done" : `${energy}%`,
    },
    {
      id: "performance",
      name: "Performance",
      value: performance,
      closed: performanceClosed,
      detail: performanceDetail,
      shortStatus: performanceClosed ? "Done" : performance > 0 ? `${performance}%` : input.trainingDay ? (input.sessionTime ?? "Planned") : "Rest",
    },
    {
      id: "hydration",
      name: "Hydration",
      value: hydration,
      closed: hydrationClosed,
      detail: input.forceClosed ? "Water target closed" : `${formatLitres(hydrationMl)} of ${formatLitres(input.waterTargetMl)} L`,
      shortStatus: hydrationClosed ? "Done" : `${formatLitres(hydrationMl)} L`,
    },
    {
      id: "recovery",
      name: "Recovery",
      value: recovery,
      closed: recoveryClosed,
      detail: recoveryDetail,
      shortStatus: recoveryClosed ? "Good" : input.simpleMode ? recWord.charAt(0).toUpperCase() + recWord.slice(1) : `${recovery}%`,
    },
  ];
}
