// The “How this is worked out” sheets: a few plain sentences and a small table for each rule. Every number is read
// from the rule itself, so a sheet can never say something the app does not do. tests/how-worked-out.test.mjs checks
// the claims that are words rather than numbers.
import { CAN_FLUID_ML, ENERGY_FILLS, formatLitres, RECOVERY_READY, SLEEP_GOAL_HOURS } from "./cores.ts";
import { READINESS_PER_QUALITY, READINESS_UNRATED } from "./fuel.ts";
import { FREEZE_EVERY_DAYS, LEAGUE_PROMOTED, LEAGUE_RELEGATED, LEAGUE_TIERS, LEVEL_TITLES, levelFromXp, MAX_FREEZES, xpForLevel } from "./game.ts";
import type { DailyTargets, Sex } from "./goals.ts";
import { formatRatio, MAX_REPS_FOR_1RM, MIN_TRAINING_DAYS, STRENGTH_WINDOW_DAYS, VOLUME_REGIONS, VOLUME_STEPS } from "./muscle-map.ts";
import { REGION_LABELS, SECONDARY_WEIGHT } from "./muscle-regions.ts";
import { currentScoring } from "./scoring.ts";
import { fmtInt } from "./simple.ts";
import { isEstimatedLift, LEVEL_LABELS, LIFT_LABELS, STANDARD_LIFTS, STANDARD_SOURCES, standardFor, STRENGTH_LEVELS } from "./strength-standards.ts";
import { CLOSE_SHARE } from "./workout-credit.ts";

export const HOW_TOPICS = ["energy", "performance", "hydration", "recovery", "xp", "streak", "leagues", "muscles", "week"] as const;
export type HowTopic = (typeof HOW_TOPICS)[number];

export const HOW_TITLE = "How this is worked out";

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
};

const pct = (share: number) => (share === 0.5 ? "half" : `${Math.round(share * 100)}%`);
const sets = (n: number) => `${n} ${n === 1 ? "set" : "sets"}`;
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : (xs[0] ?? ""));
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const ABOUT: Record<HowTopic, string> = {
  energy: "Energy",
  performance: "Performance",
  hydration: "Hydration",
  recovery: "Recovery",
  xp: "XP and levels",
  streak: "Streak",
  leagues: "Leagues",
  muscles: "Muscle levels",
  week: "This week",
};

export function howWorkedOut(topic: HowTopic, me: HowMember = {}): HowSheet {
  const sheet = (s: Partial<HowSheet>): HowSheet => ({ about: ABOUT[topic], lines: [], tables: [], notes: [], sources: [], ...s });
  const t = me.targets;
  const rules = currentScoring();

  switch (topic) {
    case "energy":
      return sheet({
        lines: [ENERGY_FILLS, "The ring is the two averaged. Each counts only up to its target, so one cannot make up for the other.", "It closes when you reach both."],
        tables: t ? [{ title: "Your targets today", rows: [["Calories", `${fmtInt(t.kcal)} kcal`], ["Protein", `${fmtInt(t.protein)} g`]] }] : [],
        notes: ["Your targets come from your body, goal and activity, and whether you train today."],
      });

    case "performance":
      return sheet({
        lines: [`It closes when you finish a workout with at least ${pct(CLOSE_SHARE)} of its planned sets done.`, "A workout with no plan closes it with one set."],
        tables: [{ title: "For example", head: ["Planned", "Closes at"], rows: [12, 18, 24].map((n) => [sets(n), sets(Math.ceil(n * CLOSE_SHARE))]) }],
        notes: ["Warm-up sets do not count."],
      });

    case "hydration":
      return sheet({
        lines: ["The water you log, plus the fluid in your 4Core cans, against your target.", "It closes when you reach it."],
        tables: [{ rows: [...(t ? [["Your target today", `${formatLitres(t.waterMl)} L`]] : []), ["Each 4Core can", `${CAN_FLUID_ML} ml`]] }],
        notes: ["Your target comes from your bodyweight, with more on training days."],
      });

    case "recovery":
      return sheet({
        lines: [
          `It closes with ${SLEEP_GOAL_HOURS} hours of sleep and a readiness of ${RECOVERY_READY} or more.`,
          "Readiness comes from how well you say you slept.",
        ],
        tables: [
          {
            head: ["How you slept", "Readiness"],
            rows: [...[1, 2, 3, 4, 5].map((q) => [`${q} of 5`, String(q * READINESS_PER_QUALITY)]), ["Not rated", String(READINESS_UNRATED)]],
          },
        ],
      });

    case "xp": {
      const xp = rules.xp;
      const limit = (n: number, scope: string) => (n > 1 ? `, up to ${n} a ${scope}` : ` a ${scope}`);
      const row = (label: string, key: "meal_logged" | "protein_target_hit" | "food_log_complete" | "water_target_hit" | "workout_finished" | "new_pr" | "core_closed" | "perfect_day") => [
        label,
        `${key === "workout_finished" ? "Up to " : ""}${xp[key].xp}${limit(xp[key].limit, xp[key].scope)}`,
      ];
      const l = me.xp === undefined ? null : levelFromXp(me.xp);
      return sheet({
        lines: [
          `You earn XP for logging, training and personal bests, up to ${rules.dailyCap} a day. Streaks, muscle levels and closing all 4 Cores are on top.`,
          "Each level needs a little more XP than the last.",
          ...(l ? [`You have ${fmtInt(me.xp!)} XP. Level ${l.level + 1} starts at ${fmtInt(l.nextLevelXp)}.`] : []),
        ],
        tables: [
          {
            title: "What earns XP",
            rows: [
              row("Meal logged", "meal_logged"),
              row("Three meals in a day", "food_log_complete"),
              row("Protein target hit", "protein_target_hit"),
              row("Water target hit", "water_target_hit"),
              row("Workout finished", "workout_finished"),
              row("Personal best", "new_pr"),
              row("A core closed", "core_closed"),
              row("All 4 Cores closed", "perfect_day"),
              ...rules.milestones.filter((m) => m.xp > 0).map((m) => [`${m.days}-day streak`, String(m.xp)]),
              ...(["intermediate", "advanced", "elite"] as const).map((lv) => [`A muscle reaches ${LEVEL_LABELS[lv]}`, String(rules.levelUpXp[lv])]),
            ],
          },
          { title: "Levels", head: ["Level", "XP"], rows: [2, ...LEVEL_TITLES.slice(1).map((x) => x.from)].map((n) => [`${n}${LEVEL_TITLES.some((x) => x.from === n) ? `, ${levelFromXp(xpForLevel(n)).title}` : ""}`, fmtInt(xpForLevel(n))]) },
        ],
        notes: ["A workout earns the share of its planned sets you finish.", "Logs for more than a day ago earn none, and neither do 4Core cans.", "XP you have earned stays, even if these rules change."],
      });
    }

    case "streak":
      return sheet({
        lines: [
          "Your streak counts the days in a row you log. A log before 3am can count for the day before.",
          `Miss a day and a freeze covers it. With no freeze left, your streak goes back to 0.`,
          `You earn a freeze every ${FREEZE_EVERY_DAYS} streak days and can hold ${MAX_FREEZES}.`,
        ],
        tables: [
          { title: "Keeps it going", rows: [["Logging a meal today"], ["Hitting your water target today"], ["Finishing a workout today"]] },
          { title: "Does not count", rows: [["Logging for an earlier day"], ["A 4Core can on its own"], ["Water below your target"], ["Logging sleep"]] },
          { title: "Milestones", rows: rules.milestones.filter((m) => m.xp > 0).map((m) => [`${m.days} days`, `${m.xp} XP`]) },
        ],
      });

    case "leagues": {
      const counts = (type: (typeof rules.notInLeague)[number]) => (rules.notInLeague.includes(type) ? "No" : "Yes");
      return sheet({
        lines: [
          "You’re with up to 30 members at your level, placed by the XP you earn from Monday to Sunday.",
          `The top ${LEAGUE_PROMOTED} move up a league and the bottom ${LEAGUE_RELEGATED} move down.`,
          "Turning up and beating your own bests count. How much you lift never does.",
        ],
        tables: [
          {
            head: ["XP from", "Counts"],
            rows: [["Meals and targets", counts("meal_logged")], ["Cores closed", counts("core_closed")], ["Workouts finished", counts("workout_finished")], ["Your personal bests", counts("new_pr")], ["Streak milestones", counts("streak_milestone")], ["Muscle levels", counts("muscle_level_up")]],
          },
          { title: "Leagues, lowest first", rows: LEAGUE_TIERS.map((x) => [x]) },
        ],
      });
    }

    case "muscles": {
      const s = me.strength;
      const rows = s ? STANDARD_LIFTS.flatMap((lift) => {
        const th = standardFor(lift, s.sex, s.age, s.bodyweightKg);
        const est = isEstimatedLift(lift) ? " *" : "";
        return th ? [[`${LIFT_LABELS[lift]}${est}`, ...[th.intermediate, th.advanced, th.elite].map((r) => `${formatRatio(r)}x`)]] : [];
      }) : [];
      const names = VOLUME_REGIONS.map((r) => REGION_LABELS[r]);
      return sheet({
        lines: [
          `A muscle’s level is your best lift for it in the last ${STRENGTH_WINDOW_DAYS} days, next to your bodyweight, set against your sex and age.`,
          "It can go up or down as your lifts do. XP and badges you have earned stay.",
          `It starts after ${MIN_TRAINING_DAYS / 7} weeks of logged training, or straight away with lifts you add.`,
        ],
        tables: [
          ...(rows.length ? [{ title: "Your strength table, times bodyweight", head: ["Lift", ...STRENGTH_LEVELS.slice(1).map((x) => LEVEL_LABELS[x])], rows }] : []),
          {
            title: list(names.map((n, i) => (i ? lower(n) : n))),
            head: ["Level", "Sets a week"],
            rows: [
              [LEVEL_LABELS.intermediate, String(VOLUME_STEPS.intermediate)],
              [LEVEL_LABELS.advanced, `${VOLUME_STEPS.advanced}, and progressing`],
              [LEVEL_LABELS.elite, `${VOLUME_STEPS.elite}, progressing for 8 weeks`],
            ],
          },
        ],
        notes: [
          ...(rows.length ? ["* Our own estimate. No large study covers these lifts yet. Pull-ups count your bodyweight too."] : []),
          `Your best is an estimated one-rep max, from sets of ${MAX_REPS_FOR_1RM} reps or fewer.`,
          "The levels are our own steps, built on the studies below.",
        ],
        sources: STANDARD_SOURCES.map((x) => ({ label: x.used, text: x.cite, url: x.url })),
      });
    }

    case "week":
      return sheet({
        lines: ["The working sets you have ticked since Monday, against your plan for the week.", "Behind means a planned session was missed. Sessions still ahead show as “Still to come”."],
        tables: [{ title: "One set counts as", rows: [["The main muscle", sets(1)], ["A helping muscle", SECONDARY_WEIGHT === 0.5 ? "Half a set" : `${SECONDARY_WEIGHT} sets`], ["A warm-up", "Not counted"]] }],
        notes: ["Half sets are rounded, so you may see “about”."],
      });
  }
}
