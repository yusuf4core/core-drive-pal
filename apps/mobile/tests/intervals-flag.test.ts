// The intervals timer is a proposal behind FEATURES.cardioIntervals, off. Off, the app must behave exactly as without
// it: no Intervals timer tile on + Log, the planned session keeps Start timer and Record run as they were, a past
// workout shows no zones card, and the route itself sends anyone who reaches it home. Each way in is checked to sit
// behind the flag, so turning it off really turns all of it off.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FEATURES } from "../src/lib/features";

const src = (path: string) => readFileSync(join(import.meta.dir, "..", path), "utf8");

describe("intervals timer flag", () => {
  test("is off", () => {
    expect(FEATURES.cardioIntervals).toBe(false);
  });

  test("the route redirects home while off, before anything else runs", () => {
    const route = src("src/app/intervals/index.tsx");
    expect(route).toMatch(/export default function IntervalsScreen\(\) \{\n  if \(!FEATURES\.cardioIntervals\) return <Redirect href="\/" \/>;/);
  });

  test("+ Log shows the tile only with the flag on", () => {
    const log = src("src/app/log/index.tsx");
    const lines = log.split("\n").filter((l) => (l.includes("/intervals") || l.includes("intervals:") || l.includes("timerDay")) && !l.trim().startsWith("//"));
    // The core import, today's planned intervals (computed only with the flag on), and the tile.
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe('import { todaysIntervalsDay } from "@4core/core/intervals";');
    expect(lines[1]).toBe("  const timerDay = FEATURES.cardioIntervals && programme ? todaysIntervalsDay(programme, week.data ?? [], new Date(), plan.data?.plan.created_at ?? null, weekSetting) : null;");
    expect(lines[2]).toMatch(/^\s*\{FEATURES\.cardioIntervals \? <Tile .* : null\}$/);
  });

  test("Settings words change only with the flag on", () => {
    const appearance = src("src/app/settings/appearance.tsx");
    const lines = appearance.split("\n").filter((l) => l.includes("intervals:"));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('detail={FEATURES.cardioIntervals ? tx(miles ? "intervals:settings.spokenSplitsHintMiles" : "intervals:settings.spokenSplitsHint") : tx(miles ? "train:runCues.settingHintMiles" : "train:runCues.settingHint")}');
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
    expect(session).toContain('{intervals ? <Text variant="caption" tone="muted">{tx("intervals:entry.gpsChoice")}</Text> : null}');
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
    expect(sheet).toContain('useState<Effort>(prefill.effort ?? "steady")');
    expect(sheet).toContain("title: (kind === prefill.kind ? prefill.title : null) ?? OWN_KINDS.find((k) => k.id === kind)!.label,");
    // Only the intervals timer, behind the flag, sends them.
    const { readdirSync, statSync } = require("node:fs") as typeof import("node:fs");
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
    const root = join(import.meta.dir, "..", "src");
    const senders = walk(root).filter((f) => /\.tsx?$/.test(f)).filter((f) => /pathname: "\/log\/session", params: \{[^\n]*\b(kind|effort|title):/.test(readFileSync(f, "utf8"))).map((f) => f.slice(root.length + 1));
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
    expect(sheet).toContain('toast(prefill.fromIntervals ? tx("intervals:log.logged", { title: entry.title, minutes: entry.durationMin }) : tx("screens:log.session.logged", { title: entry.title }));');
    expect(sheet).toContain("{timedAs?.raised && minutes === timedAs.minutes ? <Text");
    expect(sheet.split("\n").filter((l) => l.includes("intervals:")).every((l) => l.includes("prefill.fromIntervals ?") || l.includes("timedAs?.raised &&"))).toBe(true);
    // The timer sends a title key, never words.
    expect(src("src/app/intervals/index.tsx")).toContain('{ kind: "other", title: "intervals" }');
  });

  test("the running screen keeps its session rules", () => {
    const screen = src("src/app/intervals/index.tsx");
    // The setup is fixed when Start is tapped, and used from then on.
    expect(screen).toContain("\n  const setup = started ?? clampSetup(edited ?? (day && intervalsForDay(day)) ?? lastSetup ?? INTERVAL_DEFAULTS, age);\n");
    // However it was opened, today's open intervals day is the day it logs for (todaysIntervalsDay, tested in core).
    expect(screen).toContain("\n  const day = planned ?? today;\n");
    expect(screen).toContain("{ ...(day ? { dayId: day.id } : { kind: \"other\", title: \"intervals\" }), effort: \"hard\", minutes: String(summary.minutes), from: \"intervals\" }");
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
    const workout = src("src/app/workout/[id].tsx");
    expect(workout).toContain("const zones = FEATURES.cardioIntervals ? zoneRows(w.cardio) : null;");
    expect(workout.split("\n").filter((l) => l.includes("<ZonesCard")).every((l) => l.includes("{zones ?"))).toBe(true);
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
