// Follow-ups 14 wiring: the rules are in core (packages/core/tests/follow-ups-14.test.mjs) and the take-back behaviour
// is in fuel-take-back.test.ts; these pin that the app uses them.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = join(import.meta.dir, "../src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
  });

describe("one line for a glass of water that did not save", () => {
  test("+ Log, Fuel's water card and Today's Getting started card all say waterNotAdded", () => {
    const fuel = read("data/fuel.ts");
    expect(fuel).toContain('export const waterNotAdded = () => t("errors:data.fuel.couldNotTryAgain", { what: t("screens:data.fuel.addWater") });');
    expect(fuel).toContain('saveOrSay(addWaterM.mutateAsync, { uid, row }, () => toast(waterNotAdded(), "error"));');
    expect(read("components/today/GettingStartedCard.tsx")).toContain('toast(waterNotAdded(), "error");');
  });

  test("the other line is gone, from the code and the language file", () => {
    const all = files(SRC).map((f) => readFileSync(f, "utf8")).join("\n");
    expect(all).not.toContain("couldNotLogThatCheck");
    expect(readFileSync(join(import.meta.dir, "../../../packages/core/languages/en-GB/errors.json"), "utf8")).not.toContain("Could not log that.");
  });
});

describe("no two spaces where JSX joins pieces of copy", () => {
  // A literal space beside {" "} between two pieces shows two spaces. The words belong in one sentence in the
  // language file; this catches the join anywhere in the app, not only in the three lines fixed here.
  test("no {\" \"} has a space or another {\" \"} beside it", () => {
    const found: string[] = [];
    for (const f of files(SRC)) {
      readFileSync(f, "utf8").split("\n").forEach((line, i) => {
        if (/[}>] \{" "\}|\{" "\} [{<]|\{" "\}\s*\{" "\}/.test(line)) found.push(`${relative(SRC, f)}:${i + 1}`);
      });
    }
    expect(found).toEqual([]);
  });

  test("the three lines are one sentence each", () => {
    expect(read("app/logger/index.tsx")).toContain('tx("screens:logger.index.warmUpsNotCounted", { count: summary.warmups })');
    expect(read("app/settings/subscription.tsx")).toContain('Platform.OS === "ios" ? t("screens:settings.subscription.billedThroughAppStore") : t("screens:settings.subscription.billedThroughGooglePlay")');
    expect(read("app/progress/muscle/[region].tsx")).toContain('t(Number.isInteger(r.weeklySets) ? "screens:progress.muscleRegion.setsAWeek" : "screens:progress.muscleRegion.aboutSetsAWeek", { count: Math.round(r.weeklySets) })');
  });
});

describe("History numbers sets as the logger does", () => {
  test("a past workout's rows use pastSetLabels, which leaves warm-ups out of the count", () => {
    expect(read("app/workout/[id].tsx")).toContain("pastSetLabels(e.exerciseId, done.map((d) => d.setType))[n]");
  });
});

describe("a ring or macro bar is progress only when its label says how far", () => {
  test("both take the role from saysHowFar and still give no value of their own", () => {
    expect(read("components/HexRing.tsx")).toContain('accessibilityRole={saysHowFar(label) ? "progressbar" : undefined}');
    expect(read("components/fuel/Visuals.tsx")).toContain('accessibilityRole={saysHowFar(spoken) ? "progressbar" : undefined}');
    expect(read("components/fuel/Visuals.tsx")).toContain("accessibilityLabel={spoken}");
    for (const f of files(SRC)) {
      const src = readFileSync(f, "utf8");
      // A fixed progress role only where it is known to be right: two loading states (no amount to say), and the
      // challenge bar and onboarding steps, which give their own value. A new one has to be looked at and added.
      if (/accessibilityRole="progressbar"/.test(src)) expect(relative(SRC, f)).toMatch(/^(ui\/Skeleton|app\/coach\/consent|components\/squad\/ChallengeCard|components\/onboarding\/parts)\.tsx$/);
    }
  });
});
