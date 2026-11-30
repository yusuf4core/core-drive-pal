import type { LogEntry } from "./store";

export const SLEEP_GOAL_HOURS = 8;
export const CAN_FLUID_ML = 330;

export type CoreId = "energy" | "performance" | "hydration" | "recovery";

export type CoreDatum = {
  id: CoreId;
  name: string;
  value: number;
  closed: boolean;
  detail: string;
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
  restDayLogged: boolean;
  sessionTime: string | null;
  sleepHours: number;
  readinessScore: number;
  forceClosed?: boolean;
};

const cap = (value: number) => Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
const ratio = (value: number, target: number) => cap(target > 0 ? (value / target) * 100 : 0);

export function canFluidMl(log: Pick<LogEntry, "kind" | "qty">[]): number {
  return log.filter((entry) => entry.kind === "4core").reduce((total, entry) => total + entry.qty * CAN_FLUID_ML, 0);
}

export function formatSleep(hours: number): string {
  const mins = Math.max(0, Math.round(hours * 60));
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export function buildCores(input: CoreInputs): CoreDatum[] {
  const kcalPct = ratio(input.kcal, input.kcalTarget);
  const proteinPct = ratio(input.protein, input.proteinTarget);
  const hydrationMl = input.waterMl + input.canCount * CAN_FLUID_ML;
  const sleepPct = ratio(input.sleepHours, SLEEP_GOAL_HOURS);
  const recoveryClosed = input.sleepHours >= SLEEP_GOAL_HOURS && input.readinessScore >= 60;

  let energy = Math.round((kcalPct + proteinPct) / 2);
  let performance = input.workoutLoggedToday || (!input.trainingDay && input.restDayLogged) ? 100 : 0;
  let hydration = Math.round(ratio(hydrationMl, input.waterTargetMl));
  let recovery = recoveryClosed ? 100 : Math.round(sleepPct * 0.65 + cap(input.readinessScore) * 0.35);

  if (input.forceClosed) {
    energy = 100;
    performance = 100;
    hydration = 100;
    recovery = 100;
  }

  const performanceDetail = input.forceClosed
    ? "Session done"
    : input.workoutLoggedToday
      ? "Session done"
      : input.trainingDay
        ? input.sessionTime
          ? `Session at ${input.sessionTime}`
          : "Session time not set"
        : input.restDayLogged
          ? "Rest day logged"
          : "Log your rest day";

  const recoveryDetail = recovery === 100
    ? `Closed · ${formatSleep(input.forceClosed ? SLEEP_GOAL_HOURS : input.sleepHours)} sleep`
    : `${formatSleep(input.sleepHours)} · ${input.readinessScore} readiness`;

  return [
    {
      id: "energy",
      name: "Energy",
      value: energy,
      closed: energy >= 100,
      detail: input.forceClosed ? "Calories and protein closed" : `${Math.round(input.kcal).toLocaleString("en-GB")} of ${input.kcalTarget.toLocaleString("en-GB")} kcal`,
    },
    {
      id: "performance",
      name: "Performance",
      value: performance,
      closed: performance >= 100,
      detail: performanceDetail,
    },
    {
      id: "hydration",
      name: "Hydration",
      value: hydration,
      closed: hydration >= 100,
      detail: input.forceClosed ? "Water target closed" : `${(hydrationMl / 1000).toFixed(1)} of ${(input.waterTargetMl / 1000).toFixed(1)} L`,
    },
    {
      id: "recovery",
      name: "Recovery",
      value: recovery,
      closed: recovery >= 100,
      detail: recoveryDetail,
    },
  ];
}
