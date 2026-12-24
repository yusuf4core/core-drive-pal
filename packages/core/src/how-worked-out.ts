// The “How this is worked out” sheets: a few plain sentences and a small table for each rule. Every number is read
// from the rule itself, so a sheet can never say something the app does not do. tests/how-worked-out.test.mjs checks
// the claims that are words rather than numbers.
import { t as tx } from "./i18n.ts";
import { CAN_FLUID_ML, ENERGY_FILLS, RECOVERY_READY, SLEEP_GOAL_HOURS } from "./cores.ts";
import type { LiquidUnit } from "./units.ts";
import { formatWater } from "./water-units.ts";
import { READINESS_PER_QUALITY, READINESS_UNRATED } from "./fuel.ts";
import { FREEZE_EVERY_DAYS, LEAGUE_PROMOTED, LEAGUE_RELEGATED, LEAGUE_TIERS, LEVEL_TITLES, levelFromXp, MAX_FREEZES, xpForLevel } from "./game.ts";
import type { DailyTargets, Sex } from "./goals.ts";
import { formatRatio, MIN_TRAINING_DAYS, STRENGTH_WINDOW_DAYS, VOLUME_REGIONS, VOLUME_STEPS } from "./muscle-map.ts";
import { REGION_LABELS, SECONDARY_WEIGHT } from "./muscle-regions.ts";
import { currentScoring } from "./scoring.ts";
import { fmtInt } from "./simple.ts";
import { isEstimatedLift, LEVEL_LABELS, LIFT_LABELS, STANDARD_LIFTS, STANDARD_SOURCES, standardFor, STRENGTH_LEVELS } from "./strength-standards.ts";
import { CLOSE_SHARE } from "./workout-credit.ts";
import { muscleSheetForAge } from "./under-18-rules.ts";

export const HOW_TOPICS = ["energy", "performance", "hydration", "recovery", "xp", "streak", "leagues", "muscles", "week"] as const;
export type HowTopic = (typeof HOW_TOPICS)[number];

export const HOW_TITLE = () => tx("train:howWorkedOut.title");

export type HowTable = { title?: string; head?: string[]; rows: string[][] };
export type HowSheet = {
  /** What it is about, under the title. */
  about: string;
  lines: string[];
  tables: HowTable[];
  /** Small print under the tables. */
  notes: string[];
  sources: Array<{ label: string; text: string; url: string }>;
};

/** What the sheets know about the member. Anything missing is left out of the sheet. */
export type HowMember = {
  targets?: DailyTargets | null | undefined;
  xp?: number | undefined;
  strength?: { sex: Sex; age: number; bodyweightKg: number } | null | undefined;
  /** The member's Units setting for water (water-units.ts). */
  liquidUnit?: LiquidUnit | undefined;
  /** The member’s age, for the under-18 words (muscleSheetForAge). Unknown keeps the words from 18. */
  age?: number | null | undefined;
};

const pct = (share: number) => (share === 0.5 ? "half" : `${Math.round(share * 100)}%`);
const sets = (n: number) => tx("train:howWorkedOut.set", { count: n });
const list = (xs: string[]) => (xs.length > 1 ? tx("train:howWorkedOut.and", { xs: xs.slice(0, -1).join(", "), value: xs[xs.length - 1] }) : (xs[0] ?? ""));
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const ABOUT: Record<HowTopic, string> = {
  get energy() { return tx("train:howWorkedOut.energy"); },
  get performance() { return tx("train:howWorkedOut.performance"); },
  get hydration() { return tx("train:howWorkedOut.hydration"); },
  get recovery() { return tx("train:howWorkedOut.recovery"); },
  get xp() { return tx("train:howWorkedOut.xpAndLevels"); },
  get streak() { return tx("train:howWorkedOut.streak"); },
  get leagues() { return tx("train:howWorkedOut.leagues"); },
  get muscles() { return tx("train:howWorkedOut.muscleLevels"); },
  get week() { return tx("train:howWorkedOut.thisWeek"); },
};

export function howWorkedOut(topic: HowTopic, me: HowMember = {}): HowSheet {
  const sheet = (s: Partial<HowSheet>): HowSheet => ({ about: ABOUT[topic], lines: [], tables: [], notes: [], sources: [], ...s });
  const t = me.targets;
  const rules = currentScoring();

  switch (topic) {
    case "energy":
      return sheet({
        lines: [ENERGY_FILLS(), tx("train:howWorkedOut.theRingIsTheTwo"), tx("train:howWorkedOut.itClosesWhenYouReach")],
        tables: t ? [{ title: tx("train:howWorkedOut.yourTargetsToday"), rows: [["Calories", tx("train:howWorkedOut.kcal", { kcal: fmtInt(t.kcal) })], ["Protein", `${fmtInt(t.protein)} g`]] }] : [],
        notes: [tx("train:howWorkedOut.yourTargetsComeFromYour")],
      });

    case "performance":
      return sheet({
        lines: [tx("train:howWorkedOut.itClosesWhenYouFinish", { pct: pct(CLOSE_SHARE) }), tx("train:howWorkedOut.aWorkoutWithNoPlan")],
        tables: [{ title: tx("train:howWorkedOut.forExample"), head: ["Planned", tx("train:howWorkedOut.closesAt")], rows: [12, 18, 24].map((n) => [sets(n), sets(Math.ceil(n * CLOSE_SHARE))]) }],
        notes: [tx("train:howWorkedOut.warmUpSetsDoNot")],
      });

    case "hydration":
      return sheet({
        lines: [tx("train:howWorkedOut.theWaterYouLogPlus"), tx("train:howWorkedOut.itClosesWhenYouReach2")],
        tables: [{ rows: [...(t ? [[tx("train:howWorkedOut.yourTargetToday"), formatWater(t.waterMl, me.liquidUnit)]] : []), [tx("train:howWorkedOut.each4coreCan"), formatWater(CAN_FLUID_ML, me.liquidUnit)]] }],
        notes: [tx("train:howWorkedOut.yourTargetComesFromYour")],
      });

    case "recovery":
      return sheet({
        lines: [
          tx("train:howWorkedOut.itClosesWithHoursOf", { SLEEP_GOAL_HOURS, RECOVERY_READY }),
          tx("train:howWorkedOut.readinessComesFromHowWell"),
        ],
        tables: [
          {
            head: [tx("train:howWorkedOut.howYouSlept"), "Readiness"],
            rows: [...[1, 2, 3, 4, 5].map((q) => [tx("train:howWorkedOut.of5", { q }), String(q * READINESS_PER_QUALITY)]), [tx("train:howWorkedOut.notRated"), String(READINESS_UNRATED)]],
          },
        ],
      });

    case "xp": {
      const xp = rules.xp;
      // One whole phrase per shape: “10, up to 4 a day”, “Up to 50, up to 2 a day” (a workout can earn less).
      const row = (label: string, key: "meal_logged" | "protein_target_hit" | "food_log_complete" | "water_target_hit" | "workout_finished" | "new_pr" | "core_closed" | "perfect_day") => {
        const { xp: points, limit, scope } = xp[key];
        const upTo = key === "workout_finished";
        const capped = limit > 1;
        const phrase = upTo ? (capped ? "xpUpToCapped" : "xpUpTo") : capped ? "xpEachCapped" : "xpEach";
        return [label, tx(`train:howWorkedOut.${phrase}`, { xp: points, limit, scope })];
      };
      const l = me.xp === undefined ? null : levelFromXp(me.xp);
      return sheet({
        lines: [
          tx("train:howWorkedOut.youEarnXpForLogging", { dailyCap: rules.dailyCap }),
          tx("train:howWorkedOut.eachLevelNeedsALittle"),
          ...(l ? [tx("train:howWorkedOut.youHaveXpLevelStarts", { xp: fmtInt(me.xp!), value: l.level + 1, nextLevelXp: fmtInt(l.nextLevelXp) })] : []),
        ],
        tables: [
          {
            title: tx("train:howWorkedOut.whatEarnsXp"),
            rows: [
              row(tx("train:howWorkedOut.mealLogged"), "meal_logged"),
              row(tx("train:howWorkedOut.threeMealsInADay"), "food_log_complete"),
              row(tx("train:howWorkedOut.proteinTargetHit"), "protein_target_hit"),
              row(tx("train:howWorkedOut.waterTargetHit"), "water_target_hit"),
              row(tx("train:howWorkedOut.workoutFinished"), "workout_finished"),
              row(tx("train:howWorkedOut.personalBest"), "new_pr"),
              row(tx("train:howWorkedOut.aCoreClosed"), "core_closed"),
              row(tx("train:howWorkedOut.all4CoresClosed"), "perfect_day"),
              ...rules.milestones.filter((m) => m.xp > 0).map((m) => [tx("train:howWorkedOut.dayStreak", { days: m.days }), String(m.xp)]),
              ...(["intermediate", "advanced", "elite"] as const).map((lv) => [tx("train:howWorkedOut.aMuscleReaches", { value: LEVEL_LABELS[lv] }), String(rules.levelUpXp[lv])]),
            ],
          },
          { title: tx("train:howWorkedOut.levels"), head: ["Level", "XP"], rows: [2, ...LEVEL_TITLES.slice(1).map((x) => x.from)].map((n) => [`${n}${LEVEL_TITLES.some((x) => x.from === n) ? `, ${levelFromXp(xpForLevel(n)).title}` : ""}`, fmtInt(xpForLevel(n))]) },
        ],
        notes: [tx("train:howWorkedOut.aWorkoutEarnsTheShare"), tx("train:howWorkedOut.logsForMoreThanA"), tx("train:howWorkedOut.xpYouHaveEarnedStays")],
      });
    }

    case "streak":
      return sheet({
        lines: [
          tx("train:howWorkedOut.yourStreakCountsTheDays"),
          tx("train:howWorkedOut.missADayAndA"),
          tx("train:howWorkedOut.youEarnAFreezeEvery", { FREEZE_EVERY_DAYS, MAX_FREEZES }),
        ],
        tables: [
          { title: tx("train:howWorkedOut.keepsItGoing"), rows: [[tx("train:howWorkedOut.loggingAMealToday")], [tx("train:howWorkedOut.hittingYourWaterTargetToday")], [tx("train:howWorkedOut.finishingAWorkoutToday")]] },
          { title: tx("train:howWorkedOut.doesNotCount"), rows: [[tx("train:howWorkedOut.loggingForAnEarlierDay")], [tx("train:howWorkedOut.a4coreCanOnIts")], [tx("train:howWorkedOut.waterBelowYourTarget")], [tx("train:howWorkedOut.loggingSleep")]] },
          { title: tx("train:howWorkedOut.milestones"), rows: rules.milestones.filter((m) => m.xp > 0).map((m) => [tx("train:howWorkedOut.days", { days: m.days }), tx("train:howWorkedOut.xp", { xp: m.xp })]) },
        ],
      });

    case "leagues": {
      const counts = (type: (typeof rules.notInLeague)[number]) => (rules.notInLeague.includes(type) ? tx("train:howWorkedOut.no") : tx("train:howWorkedOut.yes"));
      return sheet({
        lines: [
          tx("train:howWorkedOut.youReWithUpTo"),
          tx("train:howWorkedOut.theTopMoveUpA", { LEAGUE_PROMOTED, LEAGUE_RELEGATED }),
          tx("train:howWorkedOut.turningUpAndBeatingYour"),
        ],
        tables: [
          {
            head: [tx("train:howWorkedOut.xpFrom"), "Counts"],
            rows: [[tx("train:howWorkedOut.mealsAndTargets"), counts("meal_logged")], [tx("train:howWorkedOut.coresClosed"), counts("core_closed")], [tx("train:howWorkedOut.workoutsFinished"), counts("workout_finished")], [tx("train:howWorkedOut.yourPersonalBests"), counts("new_pr")], [tx("train:howWorkedOut.streakMilestones"), counts("streak_milestone")], [tx("train:howWorkedOut.muscleLevels"), counts("muscle_level_up")]],
          },
          { title: tx("train:howWorkedOut.leaguesLowestFirst"), rows: LEAGUE_TIERS.map((x) => [x]) },
        ],
      });
    }

    case "muscles": {
      const s = me.strength;
      // Under 18: no bodyweight multiples and no one-rep max (under-18-rules.ts).
      const forAge = muscleSheetForAge(me.age ?? s?.age ?? null, STRENGTH_WINDOW_DAYS);
      const rows = s && forAge.strengthTable ? STANDARD_LIFTS.flatMap((lift) => {
        const th = standardFor(lift, s.sex, s.age, s.bodyweightKg);
        const est = isEstimatedLift(lift) ? " *" : "";
        return th ? [[`${LIFT_LABELS[lift]}${est}`, ...[th.intermediate, th.advanced, th.elite].map((r) => `${formatRatio(r)}x`)]] : [];
      }) : [];
      const names = VOLUME_REGIONS.map((r) => REGION_LABELS[r]);
      return sheet({
        lines: [
          forAge.firstLine,
          tx("train:howWorkedOut.itCanGoUpOr"),
          tx("train:howWorkedOut.itStartsAfterWeeksOf", { value: MIN_TRAINING_DAYS / 7 }),
        ],
        tables: [
          ...(rows.length ? [{ title: tx("train:howWorkedOut.yourStrengthTableTimesBodyweight"), head: ["Lift", ...STRENGTH_LEVELS.slice(1).map((x) => LEVEL_LABELS[x])], rows }] : []),
          {
            title: list(names.map((n, i) => (i ? lower(n) : n))),
            head: ["Level", tx("train:howWorkedOut.setsAWeek")],
            rows: [
              [LEVEL_LABELS.intermediate, String(VOLUME_STEPS.intermediate)],
              [LEVEL_LABELS.advanced, tx("train:howWorkedOut.andProgressing", { advanced: VOLUME_STEPS.advanced })],
              [LEVEL_LABELS.elite, tx("train:howWorkedOut.progressingFor8Weeks", { elite: VOLUME_STEPS.elite })],
            ],
          },
        ],
        notes: [
          ...(rows.length ? [tx("train:howWorkedOut.ourOwnEstimateNoLarge")] : []),
          forAge.bestNote,
          tx("train:howWorkedOut.theLevelsAreOurOwn"),
        ],
        // Under 18 the first two (competition lifts, bodyweight) are behind the table they are not shown.
        sources: STANDARD_SOURCES.filter((_x, i) => forAge.strengthTable || i >= 2).map((x) => ({ label: x.used, text: x.cite, url: x.url })),
      });
    }

    case "week":
      return sheet({
        lines: [tx("train:howWorkedOut.theWorkingSetsYouHave"), tx("train:howWorkedOut.behindMeansAPlannedSession")],
        tables: [{ title: tx("train:howWorkedOut.oneSetCountsAs"), rows: [[tx("train:howWorkedOut.theMainMuscle"), sets(1)], [tx("train:howWorkedOut.aHelpingMuscle"), SECONDARY_WEIGHT === 0.5 ? tx("train:howWorkedOut.halfASet") : tx("train:howWorkedOut.sets", { SECONDARY_WEIGHT })], [tx("train:howWorkedOut.aWarmUp"), tx("train:howWorkedOut.notCounted")]] }],
        notes: [tx("train:howWorkedOut.halfSetsAreRoundedSo")],
      });
  }
}
