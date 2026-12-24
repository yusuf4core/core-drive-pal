// The intervals timer is a proposal behind FEATURES.cardioIntervals, off. Off, the app must behave exactly as without
// it: no Intervals timer tile on + Log, the planned session keeps Start timer and Record run as they were, a past
// workout shows no zones card, and the route itself sends anyone who reaches it home. Each way in is checked to sit
// behind the flag, so turning it off really turns all of it off.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FEATURES } from "../src/lib/features";

const src = (path: string) => readFileSync(join(import.meta.dir, "..", path), "utf8");

// The two checks the code review beat, as pure functions over a file's text, so the mutants below can prove them.
const TIMER_IMPORT = 'import { todaysIntervalsDay } from "@4core/core/intervals";';
const TIMER_DAY = "  const timerDay = FEATURES.cardioIntervals && programme ? todaysIntervalsDay(programme, week.data ?? [], new Date(), plan.data?.plan.created_at ?? null, weekSetting) : null;";
const count = (text: string, word: string) => text.split(word).length - 1;

/** + Log: the import, the flagged timerDay line and one flagged tile with nothing in its else branch. */
export function logIndexProblems(log: string): string[] {
  const problems: string[] = [];
  const code = log.split("\n").filter((l) => !l.trim().startsWith("//"));
  const lines = code.filter((l) => /\/intervals\b|intervals:|timerDay|todaysIntervalsDay|Repeat\b.*size/.test(l));
  if (lines.length !== 3) problems.push(`expected 3 intervals lines, found ${lines.length}`);
  if (lines[0] !== TIMER_IMPORT) problems.push("the import line changed");
  if (lines[1] !== TIMER_DAY) problems.push("the timerDay line changed");
  const tile = lines[2] ?? "";
  if (!/^\s*\{FEATURES\.cardioIntervals \? <Tile [^\n]*\/> : null\}$/.test(tile)) problems.push("the tile is not flagged with null when off");
  if (count(tile, "<Tile") !== 1) problems.push("more than one tile on the flagged line");
  if (count(tile, " ? ") !== 2) problems.push("the tile line has another branch"); // the flag, and timerDay's words
  if (count(log, "todaysIntervalsDay") !== 2) problems.push("todaysIntervalsDay used outside the flagged line");
  if (count(log, "timerDay") !== 3) problems.push("timerDay used outside the tile");
  if (count(log, '"/intervals"') !== 1) problems.push("/intervals opened from more than the tile");
  return problems;
}

/** A past workout: zones worked out only with the flag on, and drawn only from that. */
export function workoutProblems(workout: string): string[] {
  const problems: string[] = [];
  if (!workout.includes("\n  const zones = FEATURES.cardioIntervals ? zoneRows(w.cardio) : null;\n")) problems.push("the zones line changed");
  if (count(workout, "zoneRows(") !== 1) problems.push("zoneRows used outside the flagged line");
  if (count(workout, "<ZonesCard") !== 1 || !workout.includes("{zones ? <ZonesCard rows={zones} /> : null}")) problems.push("the zones card is not drawn only from zones");
  if (count(workout, "ZonesCard") !== 3) problems.push("ZonesCard used outside its import (name and path) and its one line");
  if (count(workout, "zones") !== 4) problems.push("zones used elsewhere"); // the comment's word, the const, the test and the rows
  return problems;
}

describe("intervals timer flag", () => {
  test("is off", () => {
    expect(FEATURES.cardioIntervals).toBe(false);
  });

  test("the route redirects home while off, before anything else runs", () => {
    const route = src("src/app/intervals/index.tsx");
    expect(route).toMatch(/export default function IntervalsScreen\(\) \{\n  if \(!FEATURES\.cardioIntervals\) return <Redirect href="\/" \/>;/);
  });

  test("+ Log shows the tile only with the flag on", () => {
    // The core import, today's planned intervals (computed only with the flag on), and one tile, null when off.
    expect(logIndexProblems(src("src/app/log/index.tsx"))).toEqual([]);
  });

  test("+ Log's check catches the ways the review got past it", () => {
    const log = src("src/app/log/index.tsx");
    const tile = log.split("\n").find((l) => l.includes('t("intervals:entry.logTile")'))!;
    const mutants: Array<[string, string]> = [
      ["an unflagged use of todaysIntervalsDay", log.replace(TIMER_DAY, `${TIMER_DAY}\n  const sneaky = programme ? todaysIntervalsDay(programme, [], new Date(), null) : null;`)],
      ["a second tile in the else branch", log.replace(tile, tile.replace(/ : null\}$/, ' : true ? <Tile icon={null} title="x" detail="y" onPress={() => router.push("/intervals")} /> : null}'))],
      ["a second unflagged tile line", log.replace(tile, `${tile}\n            <Tile icon={null} title="x" detail="y" onPress={() => router.push("/intervals")} />`)],
      ["timerDay without the flag", log.replace(TIMER_DAY, TIMER_DAY.replace("FEATURES.cardioIntervals && ", ""))],
      ["the flag widened", log.replace(tile, tile.replace("{FEATURES.cardioIntervals ? ", "{FEATURES.cardioIntervals || true ? "))],
    ];
    for (const [name, mutant] of mutants) {
      expect(mutant).not.toBe(log);
      expect(`${name}: ${logIndexProblems(mutant).length > 0}`).toBe(`${name}: true`);
    }
  });

  test("Settings words change only with the flag on", () => {
    const appearance = src("src/app/settings/appearance.tsx");
    const lines = appearance.split("\n").filter((l) => l.includes("intervals:"));
    expect(lines).toHaveLength(2);
    // Off, each row's words are main's, and the hints are cut at 2 lines as before (detailWhole is false).
    expect(lines[0]).toContain('detail={FEATURES.cardioIntervals ? tx("intervals:settings.celebrationSoundsHint") : tx("screens:settings.appearance.forLevelsStreaksBadgesAnd")} detailWhole={FEATURES.cardioIntervals} ');
    expect(lines[1]).toContain('detailWhole={FEATURES.cardioIntervals} detail={FEATURES.cardioIntervals ? tx(miles ? "intervals:settings.spokenSplitsHintMiles" : "intervals:settings.spokenSplitsHint") : tx(miles ? "train:runCues.settingHintMiles" : "train:runCues.settingHint")}');
    expect(appearance.split("detailWhole").length - 1).toBe(2);
    expect(appearance.split("detailWhole={FEATURES.cardioIntervals}").length - 1).toBe(2);
    // The rows use main's own detailWhole (ListRow), which with false draws the detail exactly as before.
    const row = src("src/ui/ListGroup.tsx");
    expect(row).toContain("detailWhole = false,");
    // #131 (Diet setting) put its optional `error` in front of the detail. Only its Diet picker passes one, and that
    // screen is reached only with FEATURES.dietSetting on (diet-setting.test.ts), so with no error the detail is as before.
    expect(row).toContain('{error ? <Text variant="caption" tone="danger">{error}</Text> : detail ? <Text variant="caption" tone="muted" numberOfLines={stacked || detailWhole ? undefined : 2}>{detail}</Text> : null}');
    const errorRows = [...new Bun.Glob("src/**/*.tsx").scanSync(join(import.meta.dir, ".."))].filter((f) => /\berror=\{/.test(src(f)) && /<ListRow\b/.test(src(f)));
    expect(errorRows).toEqual(["src/components/diet/DietPicker.tsx"]);
    expect(row).not.toContain("wrapDetail");
  });

  test("a planned session changes only with the flag on", () => {
    const session = src("src/app/session/[dayId].tsx");
    // The whole condition, so nothing can be added after the flag (an `|| ...` would turn it on with the flag off).
    expect(session).toContain("\n  const intervals = FEATURES.cardioIntervals && cardio && !isOwnDay(day) && intervalsForDay(day) !== null;\n");
    expect(session.split("\n").filter((l) => /\bconst intervals\b|\bintervals =/.test(l)).length).toBe(1);
    // Every use of the timer is behind `intervals`, and with it false the original Start timer button is kept.
    const uses = session.split("\n").filter((l) => l.includes("openIntervals") && !l.includes("const openIntervals"));
    expect(uses.length).toBe(2);
    for (const l of uses) expect(l).toMatch(/\{?intervals \? |<Button label=\{tx\("intervals:entry\.startPlanned"\)\}/);
    expect(session).toMatch(/\{intervals \? \(\n\s*<Button label=\{tx\("intervals:entry\.startPlanned"\)\}[^\n]*\n\s*\) : \(\n\s*<Button label=\{tx\("screens:session\.dayId\.startTimer"\)\}/);
    // The GPS block's extra button, whole, with nothing in its place when off.
    expect(session).toContain('{intervals ? <Button label={tx("intervals:entry.usePlanned")} variant="secondary" onPress={openIntervals} /> : null}');
    expect(session).toContain('{intervals ? <Text variant="caption" tone="muted">{tx(gps === "ride" ? "intervals:entry.gpsChoiceRide" : gps === "walk" ? "intervals:entry.gpsChoiceWalk" : "intervals:entry.gpsChoiceRun")}</Text> : null}');
    // The card line says rounds only with `intervals` true; otherwise it is main's line, untouched after the colon.
    expect(session).toContain('{intervals && detail ? plannedRoundsLine(day, detail.estMinutes, loadLabel(day.load, true)) : detail && !isOwnDay(day) && cardio ? tx("screens:session.dayId.aboutMinLoad", ');
    expect(session.split("plannedRoundsLine").length - 1).toBe(2); // the import and the flagged line
    // The timer is opened from one place only: openIntervals, whose uses are counted above.
    expect(session.split('"/intervals"').length - 1).toBe(1);
    expect(session).toContain('const openIntervals = () => router.push({ pathname: "/intervals", params: { dayId: day.id } });');
    expect(session.split("\n").filter((l) => l.includes("intervals:")).every((l) => /\{?intervals \? |<Button label=\{tx\("intervals:entry\.startPlanned"\)\}/.test(l))).toBe(true);
  });

  test("the preview route is for development builds only", () => {
    expect(src("src/app/dev/intervals.tsx")).toMatch(/\n  if \(!__DEV__\) return <Redirect href="\/" \/>;\n/);
    expect(src("src/app/_layout.tsx")).toContain('{__DEV__ && <Stack.Screen name="dev/intervals" />}');
  });

  test("Log a session is unchanged unless the intervals timer fills it in", () => {
    const sheet = src("src/app/log/session.tsx");
    // With no kind, effort or title in the route, it starts exactly as before: Club run (Boxing class on a fight camp),
    // Steady, and the kind's own name as the title. sessionPrefill (core, tested) gives null for anything not sent.
    expect(sheet).toContain('useState<OwnKind>(prefill.kind ?? (plan.data?.plan.goal_type === "boxing-camp" ? "boxing" : "run"))');
    // Effort: the timer's, else main's planned effort (Steady when nothing is planned).
    expect(sheet).toContain("useState<Effort | null>(prefill.effort);\n  const effort: Effort = picked ?? plannedEffort(planned);");
    expect(sheet).toContain("title: (kind === prefill.kind ? prefill.title : null) ?? OWN_KINDS.find((k) => k.id === kind)!.label,");
    // Only the intervals timer, behind the flag, sends them.
    const { readdirSync, statSync } = require("node:fs") as typeof import("node:fs");
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
    const root = join(import.meta.dir, "..", "src");
    const senders = walk(root).filter((f) => /\.tsx?$/.test(f)).filter((f) => /pathname: "\/log\/session", params: (\{[^\n]*\b(kind|effort|title):|intervalsLogParams\()/.test(readFileSync(f, "utf8"))).map((f) => f.slice(root.length + 1));
    expect(senders).toEqual(["app/intervals/index.tsx"]);
    // With the flag off the route's kind, effort and title are not read at all: the sheet is exactly main.
    expect(sheet).toContain("\n  const prefill = sessionPrefill(FEATURES.cardioIntervals ? { kind: askedKind, effort: askedEffort, title: askedTitle, from: askedFrom } : {});\n");
    expect(sheet.split("\n").filter((l) => /\bsessionPrefill\(/.test(l))).toHaveLength(1);
    for (const name of ["askedKind", "askedEffort", "askedTitle", "askedFrom"]) expect(sheet.split(name).length - 1).toBe(2);
    // The minutes as saved, the line about them, the exercise name and the toast hang only on what sessionPrefill gave,
    // which is all null or false with the flag off (core tests): so off, the minutes, name and toast are main's.
    expect(sheet).toContain("\n  const timedAs = prefill.fromIntervals ? timedSessionMinutes(timed) : null;\n");
    expect(sheet).toContain("useState(timedAs?.minutes ?? (Number(timed) > 0 ? Math.round(Number(timed)) : (planned?.estMinutes ?? 60)))");
    expect(sheet).toContain("exerciseName: planned ? null : kind === prefill.kind ? prefill.title : null,");
    expect(sheet).toContain('if (prefill.fromIntervals) logged(tx("intervals:log.logged", { title: entry.title, minutes: entry.durationMin }), [entry]);\n    else logged(tx("screens:log.session.logged", { title: entry.title }), [entry]);');
    expect(sheet).toContain("{timedAs?.raised && minutes === timedAs.minutes ? <Text");
    expect(sheet.split("\n").filter((l) => l.includes("intervals:")).every((l) => l.includes("if (prefill.fromIntervals) ") || l.includes("timedAs?.raised &&"))).toBe(true);
    // The timer sends a title key, never words.
    expect(src("src/app/intervals/index.tsx")).toContain("params: intervalsLogParams(");
  });

  test("the running screen keeps its session rules", () => {
    const screen = src("src/app/intervals/index.tsx");
    // The setup is fixed when Start is tapped, and used from then on.
    expect(screen).toContain("\n  const setup = started ?? clampSetup(edited ?? (day && intervalsForDay(day)) ?? lastSetup ?? INTERVAL_DEFAULTS, age);\n");
    // However it was opened, today's open intervals day is the day it logs for (todaysIntervalsDay, tested in core).
    expect(screen).toContain("\n  const day = planned ?? today;\n");
    // A planned day starts at the plan's effort, none at Hard (intervalsLogParams, tested in core).
    expect(screen).toContain('router.replace({ pathname: "/log/session", params: intervalsLogParams(day ? day.id : null, summary.minutes) });');
    expect(screen).toMatch(/const start = \(\) => \{[^}]*\n    setStarted\(setup\);\n/);
    // Finish early pauses at the tap (askToFinish, tested in core), Keep going resumes, Finish ends at the tap.
    expect(screen).toContain("const question = askToFinish(run, asked);\n    setRun(question.run);");
    expect(screen).toContain("setRun(keepGoing(question, at));");
    expect(screen).toContain("setEndedAt(asked);");
    expect(screen.split("\n").filter((l) => l.includes("setEndedAt(")).length).toBe(2);
    // Skip shows only where core's canSkip allows it (never in the last part).
    const live = src("src/components/intervals/IntervalsLive.tsx");
    expect(live).toContain("const skippable = canSkip(moment);");
    expect(live).toContain('{skippable ? <Button label={t("intervals:run.skip")}');
    expect(live.split("\n").filter((l) => l.includes('t("intervals:run.skip")'))).toHaveLength(1);
  });

  test("a past workout shows zones only with the flag on", () => {
    expect(workoutProblems(src("src/app/workout/[id].tsx"))).toEqual([]);
  });

  test("the past workout's check catches the ways the review got past it", () => {
    const workout = src("src/app/workout/[id].tsx");
    const card = "{zones ? <ZonesCard rows={zones} /> : null}";
    const mutants: Array<[string, string]> = [
      ["zones worked out again when off", workout.replace(card, "{zones ?? zoneRows(w.cardio) ? <ZonesCard rows={zones ?? zoneRows(w.cardio) ?? []} /> : null}")],
      ["a second card", workout.replace(card, `${card}\n        <ZonesCard rows={zoneRows(w.cardio) ?? []} />`)],
      ["the flag dropped", workout.replace("FEATURES.cardioIntervals ? zoneRows(w.cardio) : null", "zoneRows(w.cardio)")],
      ["drawn from something else", workout.replace(card, "{zones ? <ZonesCard rows={zones} /> : <ZonesCard rows={[]} />}")],
    ];
    for (const [name, mutant] of mutants) {
      expect(mutant).not.toBe(workout);
      expect(`${name}: ${workoutProblems(mutant).length > 0}`).toBe(`${name}: true`);
    }
  });

  test("nothing else in the app opens it", () => {
    const { readdirSync, statSync } = require("node:fs") as typeof import("node:fs");
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
    const root = join(import.meta.dir, "..", "src");
    const allowed = ["app/intervals/index.tsx", "app/dev/intervals.tsx", "app/log/index.tsx", "app/session/[dayId].tsx", "app/_layout.tsx"];
    const openers = walk(root).filter((f) => /\.tsx?$/.test(f) && /["'`]\/intervals["'`?]/.test(readFileSync(f, "utf8"))).map((f) => f.slice(root.length + 1));
    for (const f of openers) expect(allowed).toContain(f);
  });
});
