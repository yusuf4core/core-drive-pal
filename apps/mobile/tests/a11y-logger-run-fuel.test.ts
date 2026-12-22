// Accessibility fix PR 2 of 5 (docs/ux-audit.md): the workout logger, the GPS run screens and Fuel. Source scans,
// one per finding, so a later change cannot quietly undo the fix.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const logger = read("src/app/logger/index.tsx");
const run = read("src/app/run/index.tsx");
const fuel = read("src/app/(tabs)/fuel/index.tsx");

/** The JSX element that starts at the `<` before `at`, up to its closing tag (or `/>`). */
function elementAt(src: string, at: number): string {
  const open = src.lastIndexOf("<", at);
  const name = /^<([\w.]+)/.exec(src.slice(open))?.[1] ?? "";
  const tag = new RegExp(`<${name}[\\s>]|</${name}>|/>`, "g");
  tag.lastIndex = open;
  let depth = 0;
  for (let m = tag.exec(src); m; m = tag.exec(src)) {
    if (m[0] === "/>") {
      if (depth === 1 && !src.slice(open, m.index).includes(">")) return src.slice(open, m.index + 2);
      continue;
    }
    depth += m[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return src.slice(open, m.index + m[0].length);
  }
  return src.slice(open);
}

/** The source of a top-level function, from its declaration to the next one. */
function fn(src: string, name: string): string {
  const start = src.indexOf(`function ${name}(`);
  expect(start).toBeGreaterThan(-1);
  const next = src.indexOf("\nfunction ", start + 1);
  return src.slice(start, next < 0 ? undefined : next);
}

function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((n) => files(join(path, n)));
}

describe("A-022: the set row's Start and tick can be reached on their own", () => {
  const row = fn(logger, "SetRow");
  const opener = elementAt(row, row.indexOf('accessibilityHint={tx("screens:logger.index.opensTheSetLongPress")}'));

  test("the row's own button holds only the text, not Start or the tick", () => {
    expect(opener.startsWith("<Pressable")).toBe(true);
    expect(opener).not.toContain('accessibilityRole="checkbox"');
    expect(opener).not.toContain("startSet(");
  });

  test("the tick and Start name their set and exercise", () => {
    expect(row).toContain("accessibilityLabel={tickLabel(e, index, s.done)}");
    expect(row).toContain("accessibilityLabel={startLabel(e, index)}");
  });

  test("focus after a rest still lands on the row's own button", () => {
    expect(opener).toContain("setRows.set(s.id, node)");
  });
});

describe("A-024: Finish and the rest chips are full-size targets", () => {
  test("nothing in the logger header or rest bar is 40 pt", () => {
    const finish = elementAt(logger, logger.indexOf('accessibilityLabel={tx("screens:logger.index.finishWorkout")} style'));
    expect(finish).toContain("minHeight: touch");
    expect(fn(logger, "RestBar")).toContain("minHeight: touch");
    expect(fn(logger, "RestBar")).not.toContain("minHeight: 40");
  });
});

describe("A-011: logger, run and action sheet words come from the language files", () => {
  test("no hard-coded Cancel in any action sheet", () => {
    const offenders = files("src").filter((f) => /\.tsx?$/.test(f) && read(f).includes('"Cancel"'));
    expect(offenders).toEqual([]);
  });

  test("the rest chips and the logger summary", () => {
    for (const word of ['"-15 s"', '"+15 s"', '"Skip"', '"Duration"', '"Sets"', '"Volume"']) expect(logger).not.toContain(word);
  });

  test("the run clock and the cardio summary", () => {
    for (const word of ['"Time"', '"Distance"', '"Climb"', "} m`"]) expect(run).not.toContain(word);
  });
});

describe("A-025 and the run figures' spoken labels", () => {
  const live = fn(run, "Live");

  test("the figures fit the room they have, never cover the controls and never grow with text size", () => {
    expect(live).toContain("runFigureSizes((room ?? 0) - 4,");
    expect(live).toContain("onLayout={(e) => setRoom(e.nativeEvent.layout.height)}");
    expect(live).toContain('minHeight: 0, overflow: "hidden"');
    expect(live).toContain("maxFontSizeMultiplier={1}");
    expect(live).not.toMatch(/, (96|80|44)\)\}/);
    // The live screen never scrolls.
    expect(live).not.toContain("ScrollView");
  });

  test("time and pace are timers read in words, never live regions", () => {
    expect(live).toContain('accessibilityRole={timer ? "timer" : "text"}');
    expect(live).toContain("spokenRunTime(sec), true)");
    expect(live).toContain("spokenRunPace(pace, run.unit), true)");
    expect(live).toContain("spokenRunPace(avg, run.unit, true), true)");
    expect(live).not.toContain("`${label}: ${value}`");
  });
});

describe("A-002: switches on the always-dark screens use the immersive purple", () => {
  test("the spoken splits switch on the run screen", () => {
    expect(fn(run, "CuesRow")).toContain("trackColor={{ true: immersive.accent }}");
  });

  test("the together strip's switch follows its ground", () => {
    expect(read("src/components/together/TogetherStrip.tsx")).toContain("trackColor={{ true: tone.accent }}");
  });
});

describe("A-018 and A-019: the Fuel meal cards", () => {
  test("Copy from yesterday is a full-size target", () => {
    const copy = elementAt(fuel, fuel.indexOf("onPress={() => copyYesterday(s)}"));
    expect(copy).toContain("minHeight: touch");
  });

  test("the meal heading is a heading with its summary, not a second Add button", () => {
    const heading = elementAt(fuel, fuel.indexOf('accessibilityRole="header"'));
    expect(heading.startsWith("<View")).toBe(true);
    expect(heading).toContain("screens:tabs.fuel.mealHeading");
    expect(heading).not.toContain("onPress");
  });

  test("the meal menu picks by position, not by matching English words", () => {
    expect(fuel).not.toMatch(/options\[i\] === "/);
  });
});

describe("A-020: the Train hero card says what is on it", () => {
  test("its label has the length and load, and the hint says what it does", () => {
    const train = read("src/app/(tabs)/train/index.tsx");
    expect(train).toContain('t("screens:tabs.train.todaySSessionSpoken", { title: day.title, duration: spokenDuration(day.estMinutes * 60)');
    expect(train).toContain('accessibilityHint={t("screens:tabs.train.opensTheSession")}');
  });
});

describe("A-010: the profile photo never shows a raw error", () => {
  test("only our own words reach the toast", () => {
    expect(read("src/lib/profile-photo.ts")).not.toContain('toast(e instanceof Error ? e.message :');
  });
});
