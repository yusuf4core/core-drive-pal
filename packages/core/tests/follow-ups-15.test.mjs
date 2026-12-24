// Follow-ups 15: no line breaks at the edges of a string (a paragraph is laid out, not typed), store names kept on one
// line, the run screen's “Fastest” without padding spaces, and what History shows after a skipped set.
import { describe, expect, it } from "bun:test";
import { RESOURCES } from "../src/language-files.ts";
import { t } from "../src/i18n.ts";
import { pastSetLabels } from "../src/cardio-entry.ts";
import { workingSetNumber } from "../src/set-row-labels.ts";
import { finishLiveWorkout, startWorkout, tickSet } from "../src/workout-session.ts";

const leaves = (node, path = []) =>
  typeof node === "string" ? [[path.join("."), node]] : Array.isArray(node) ? [] : Object.entries(node).flatMap(([k, v]) => leaves(v, [...path, k]));
const all = () => Object.entries(RESOURCES).flatMap(([lang, files]) => Object.entries(files).flatMap(([ns, tree]) => leaves(tree).map(([k, v]) => [`${lang}/${ns}/${k}`, v])));

describe("paragraphs are laid out, not typed into the words", () => {
  it("no string starts or ends with a line break", () => {
    // “\n\nSessions from Strava…” was joined onto the sentence before it in Profile > Nutrition.
    expect(all().filter(([, v]) => /^\n|\n$/.test(v)).map(([k]) => k)).toEqual([]);
  });

  it("the Nutrition note's two paragraphs are whole on their own", () => {
    expect(t("screens:settings.nutrition.sessionsYouLogIn4core", { energy: "1,000 kcal" })).toMatch(/^Sessions you log in 4Core .* a day\.$/);
    expect(t("screens:settings.nutrition.sessionsFromStravaGoogleHealth", { energy: "1,000 kcal" })).toMatch(/^Sessions from Strava, .* a day\.$/);
  });
});

describe("a store's name stays on one line", () => {
  it("every “App Store” and “Google Play” has a no-break space", () => {
    const plain = all().filter(([, v]) => /App Store|Google Play/.test(v)).map(([k]) => k);
    expect(plain).toEqual([]);
    const named = all().filter(([, v]) => /App Store|Google Play/.test(v)).map(([k]) => k);
    expect(named.sort()).toEqual([
      // Google sign-in on a phone without Google Play services (#116).
      "en-GB/errors/socialSignIn.needsPlayServices",
      "en-GB/screens/settings.account.thisDeletesYourWorkoutsFood",
      "en-GB/screens/settings.subscription.billedThroughAppStore",
      "en-GB/screens/settings.subscription.billedThroughGooglePlay",
      // 4Core Plus (behind FEATURES.plus): where to cancel, and which store a plan was bought on.
      "en-GB/plus/store.play",
      "en-GB/plus/store.appStore",
      "en-GB/plus/subscription.otherStorePlay",
      "en-GB/plus/subscription.otherStoreAppStore",
      "en-GB/plus/subscription.otherStorePlayEnding",
      "en-GB/plus/subscription.otherStoreAppStoreEnding",
      "en-GB/plus/key.cancelPlay",
      "en-GB/plus/key.cancelAppStore",
      "en-GB/screens/settings.healthConnect.needsInstall",
      "en-GB/screens/settings.healthConnect.needsUpdate",
    ].sort());
  });
});

describe("the fastest split", () => {
  it("is read with one space; the gap on screen is the layout's", () => {
    expect(t("screens:run.index.timeFastest", { time: "5:02" })).toBe("5:02 Fastest");
    expect(t("screens:run.index.fastest")).toBe("Fastest");
  });
});

describe("History after a skipped set (pinned as it is today, for the owner to decide)", () => {
  const T = Date.parse("2026-12-24T18:00:00Z");
  const defaults = { restCompoundSec: 150, restIsolationSec: 75, warmupSets: false, autoStartRest: true };
  const ctx = { history: [], feedback: [], age: 30, equipment: ["barbell"], week: 1, deloadEvery: 4, defaults };
  const bench = { id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] };

  it("3 sets, set 2 skipped: the logger numbers 1, 2, 3; History keeps sets 1 and 3 and labels them Set 1 and Set 2", () => {
    const w0 = startWorkout({ id: "w", programme: { id: "p", deloadEvery: 4 }, day: { id: "d1", title: "Push", exercises: [bench] }, date: "2026-12-24", week: 1, now: T, ctx });
    const e0 = w0.exercises[0];
    expect(e0.sets).toHaveLength(3);
    const w1 = tickSet(w0, e0.sets[0].id, T + 60_000);
    const w2 = tickSet(w1, e0.sets[2].id, T + 300_000);
    // The logger: every row keeps its place, done or not (its row label and “Set n of 3” come from this count).
    expect([0, 1, 2].map((i) => workingSetNumber(w2.exercises[0], i))).toEqual([1, 2, 3]);
    expect(w2.exercises[0].sets.map((s) => s.done)).toEqual([true, false, true]);
    // The finished workout keeps done sets only, so the skipped set is not saved at all.
    const { entry, summary } = finishLiveWorkout(w2, { history: [], age: 30, now: T + 600_000 });
    expect(entry.exercises[0].sets).toHaveLength(2);
    expect(summary.sets).toBe(2);
    // History numbers what was saved: the set done third in the logger reads “Set 2”.
    expect(pastSetLabels("bench-press", entry.exercises[0].sets.map((s) => s.setType))).toEqual(["Set 1", "Set 2"]);
  });
});
