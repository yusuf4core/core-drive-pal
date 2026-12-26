import { t, locale } from "./i18n.ts";
import type { LogEntry } from "./log.ts";
import { recoveryStatus } from "./simple.ts";
import { energyValue, type EnergyUnit, type LiquidUnit } from "./units.ts";
import { formatWater, formatWaterProgress, shownWaterSum } from "./water-units.ts";

export const SLEEP_GOAL_HOURS = 8;
export const CAN_FLUID_ML = 330;
/** Recovery closes with enough sleep and at least this readiness. */
export const RECOVERY_READY = 60;
/** How the Recovery ring fills before it closes: sleep against its goal, and readiness. */
export const RECOVERY_SHARE = { sleep: 0.65, readiness: 0.35 } as const;

/** What fills the Energy core, as the Fuel card and the Energy sheet both say it. */
export const ENERGY_FILLS = () => t("fuel:cores.energyFills");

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
  /** The member's Units setting for water, so the Hydration line reads as every other water amount (water-units.ts). */
  liquidUnit?: LiquidUnit;
  /**
   * The day's water as the member sees it listed, in ml: each glass, and the 4Core cans as one amount (hydrationPartsMl).
   * Words only: in fl oz the Hydration line's total is their shown sum (flOzShownSum). Nothing that closes or scores
   * the core reads it.
   */
  hydrationPartsMl?: ReadonlyArray<number>;
};

const cap = (value: number) => Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
const ratio = (value: number, target: number) => cap(target > 0 ? (value / target) * 100 : 0);

/** A core's whole percent, rounded down: 75.6% shows 75%, so a core never reads 100% before it closes. */
export function clampCorePct(value: number): number {
  return Math.floor(cap(value));
}

export function canFluidMl(log: Pick<LogEntry, "kind" | "qty">[]): number {
  return log.filter((entry) => entry.kind === "4core").reduce((total, entry) => total + entry.qty * CAN_FLUID_ML, 0);
}

/** The glasses logged on a day, in millilitres, as the app sums its water rows. */
export function waterTotalMl(water: ReadonlyArray<{ amount_ml: number }>): number {
  return water.reduce((total, w) => total + w.amount_ml, 0);
}

/** How many 4Core cans a day's entries hold (quantities summed), as liveCores counts them for the Hydration core. */
export function canCountOf(log: ReadonlyArray<Pick<LogEntry, "kind" | "qty">>): number {
  return log.filter((e) => e.kind === "4core").reduce((n, e) => n + e.qty, 0);
}

/** The Hydration core's water: the glasses plus the water in the cans. buildCores closes the core on this figure. */
export function hydrationTotalMl(waterMl: number, canCount: number): number {
  return waterMl + canCount * CAN_FLUID_ML;
}

/**
 * The day's water as the Hydration core counts it (hydrationTotalMl): every glass logged plus the water in that day's
 * 4Core cans, in millilitres. `log` is that day's food entries only. Summed before any rounding: this is the amount
 * that closes the core. In fl oz the total a member sees is the sum of the amounts listed with it (hydrationPartsMl,
 * flOzShownSum), so the glasses always add up to it.
 */
export function dayHydrationMl(water: ReadonlyArray<{ amount_ml: number }>, log: ReadonlyArray<Pick<LogEntry, "kind" | "qty">>): number {
  return hydrationTotalMl(waterTotalMl(water), canCountOf(log));
}

/**
 * The day's water as a member sees it listed, in ml: each glass in the order given, then the 4Core cans as the one
 * amount Fuel and the water sheet write for them. Pass it with the total to the water words (formatWaterProgress,
 * waterPercent and the rest), so in fl oz the total is the sum of these as shown. Display only.
 */
export function hydrationPartsMl(water: ReadonlyArray<{ amount_ml: number }>, log: ReadonlyArray<Pick<LogEntry, "kind" | "qty">>): number[] {
  return [...water.map((w) => w.amount_ml), canCountOf(log) * CAN_FLUID_ML];
}

export function formatSleep(hours: number): string {
  const mins = Math.max(0, Math.round(hours * 60));
  return t("fuel:cores.sleep", { hours: Math.floor(mins / 60), minutes: mins % 60 });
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

/** Calories more than this share over target earn a note on Fuel and the Energy sheet. The ring stays closed. */
export const ENERGY_OVER_SHARE = 0.1;

export type EnergyPart = { value: number; target: number; /** Capped at 100, so going over adds nothing. */ pct: number };
export type EnergyParts = {
  calories: EnergyPart;
  protein: EnergyPart;
  /** The ring: the two parts averaged, each capped at 100 first, so neither can make up for the other. */
  ring: number;
  closed: boolean;
  /** kcal over target, once it is more than ENERGY_OVER_SHARE over; 0 otherwise. */
  overKcal: number;
};

/** The two parts of the Energy core and how the ring is made from them. */
export function energyParts(input: Pick<CoreInputs, "kcal" | "kcalTarget" | "protein" | "proteinTarget" | "forceClosed">): EnergyParts {
  const calories = { value: input.kcal, target: input.kcalTarget, pct: ratio(input.kcal, input.kcalTarget) };
  const protein = { value: input.protein, target: input.proteinTarget, pct: ratio(input.protein, input.proteinTarget) };
  const closed = input.forceClosed === true || (calories.pct >= 100 && protein.pct >= 100);
  const over = input.kcal - input.kcalTarget;
  return {
    calories,
    protein,
    ring: closed ? 100 : Math.min(99, clampCorePct((calories.pct + protein.pct) / 2)),
    closed,
    overKcal: input.kcalTarget > 0 && over > input.kcalTarget * ENERGY_OVER_SHARE ? Math.round(over) : 0,
  };
}

/** “Over by 450 kcal”, in the member’s energy unit. Null when not far enough over to say. */
export function energyOverNote(overKcal: number, unit: EnergyUnit): string | null {
  if (!(overKcal > 0)) return null;
  return (unit === "kj" ? t("fuel:cores.overByKj", { energyValue: energyValue(overKcal, unit).toLocaleString(locale()) }) : t("fuel:cores.overByKcal", { energyValue: energyValue(overKcal, unit).toLocaleString(locale()) }));
}

export function buildCores(input: CoreInputs): CoreDatum[] {
  const energyNow = energyParts(input);
  const hydrationMl = hydrationTotalMl(input.waterMl, input.canCount);
  const sleepPct = ratio(input.sleepHours, SLEEP_GOAL_HOURS);

  const energyClosed = energyNow.closed;
  const performanceClosed = input.forceClosed || input.workoutLoggedToday || (!input.trainingDay && input.restDayLogged);
  const hydrationClosed = input.forceClosed || ratio(hydrationMl, input.waterTargetMl) >= 100;
  const recoveryClosed = input.forceClosed || (input.sleepHours >= SLEEP_GOAL_HOURS && input.readinessScore >= RECOVERY_READY);

  const energy = energyNow.ring;
  const performance = performanceClosed ? 100 : Math.min(99, clampCorePct((input.performanceShare ?? 0) * 100));
  const hydration = hydrationClosed ? 100 : Math.min(99, clampCorePct(ratio(hydrationMl, input.waterTargetMl)));
  const recovery = recoveryClosed ? 100 : Math.min(92, clampCorePct(sleepPct * RECOVERY_SHARE.sleep + cap(input.readinessScore) * RECOVERY_SHARE.readiness));

  const performanceDetail = input.forceClosed
    ? t("fuel:cores.sessionDone")
    : input.workoutLoggedToday
      ? t("fuel:cores.sessionDone")
      : performance > 0
        ? t("fuel:cores.ofASession", { performance })
        : input.trainingDay
        ? input.sessionTime
          ? t("fuel:cores.sessionAt", { sessionTime: input.sessionTime })
          : t("fuel:cores.sessionTimeNotSet")
        : input.restDayLogged
          ? t("fuel:cores.restDayLogged")
          : t("fuel:cores.logYourRestDay");

  const recWord = recoveryStatus(input.readinessScore);
  const recoveryDetail = recoveryClosed
    ? input.simpleMode
      ? t("fuel:cores.recoveryGood")
      : t("fuel:cores.closedSleep", { sleep: formatSleep(input.forceClosed ? SLEEP_GOAL_HOURS : input.sleepHours) })
    : input.simpleMode
      ? t("fuel:cores.recovery", { recWord })
      : t("fuel:cores.readiness", { sleep: formatSleep(input.sleepHours), readinessScore: input.readinessScore });

  return [
    {
      id: "energy",
      name: t("fuel:cores.energy"),
      value: energy,
      closed: energyClosed,
      detail: input.forceClosed ? t("fuel:cores.caloriesAndProteinClosed") : t("fuel:cores.ofKcal", { kcal: Math.round(input.kcal).toLocaleString(locale()), kcalTarget: input.kcalTarget.toLocaleString(locale()) }),
      shortStatus: energyClosed ? t("fuel:cores.status.done") : `${energy}%`,
    },
    {
      id: "performance",
      name: t("fuel:cores.performance"),
      value: performance,
      closed: performanceClosed,
      detail: performanceDetail,
      shortStatus: performanceClosed ? t("fuel:cores.status.done") : performance > 0 ? `${performance}%` : input.trainingDay ? (input.sessionTime ?? t("fuel:cores.status.planned")) : t("fuel:cores.status.rest"),
    },
    {
      id: "hydration",
      name: t("fuel:cores.hydration"),
      value: hydration,
      closed: hydrationClosed,
      detail: input.forceClosed ? t("fuel:cores.waterTargetClosed") : formatWaterProgress(hydrationMl, input.waterTargetMl, input.liquidUnit, input.hydrationPartsMl),
      shortStatus: hydrationClosed ? t("fuel:cores.status.done") : formatWater(shownWaterSum(hydrationMl, input.liquidUnit, input.hydrationPartsMl), input.liquidUnit),
    },
    {
      id: "recovery",
      name: t("fuel:cores.recovery2"),
      value: recovery,
      closed: recoveryClosed,
      detail: recoveryDetail,
      shortStatus: recoveryClosed ? t("fuel:cores.status.good") : input.simpleMode ? recWord.charAt(0).toUpperCase() + recWord.slice(1) : `${recovery}%`,
    },
  ];
}
