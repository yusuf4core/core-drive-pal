// Follow-ups 17: a planned amount says its unit once, spoken labels end each sentence once, and waiting words are
// written one way.
import { describe, expect, it } from "bun:test";
import { DEMO_CARDIO_DAY } from "../src/cardio-entry.ts";
import { RESOURCES } from "../src/language-files.ts";
import { chatRowLabel } from "../src/messages.ts";
import { PROGRAMMES } from "../src/programmes.ts";
import { asSentence, spokenLine, stackLines } from "../src/spoken-text.ts";
import { targetText } from "../src/workout-session.ts";

const leaves = (node, path = []) =>
  typeof node === "string" ? [[path.join("."), node]] : Array.isArray(node) ? [] : Object.entries(node).flatMap(([k, v]) => leaves(v, [...path, k]));
const all = () => Object.entries(RESOURCES).flatMap(([lang, files]) => Object.entries(files).flatMap(([ns, tree]) => leaves(tree).map(([k, v]) => [`${lang}/${ns}:${k}`, v])));
const UNIT_TWICE = /\b(min|mins|sec|s|km|m|reps?)\s+(sec|reps?|min)$/;

describe("a planned amount says its unit once", () => {
  it("the planned easy run reads “30 min”, not “30 min sec”", () => {
    const [run] = DEMO_CARDIO_DAY.exercises;
    expect(targetText(run.reps, run.id, run.name)).toBe("30 min");
  });

  it("runs, rides, intervals and holds: an amount with its unit is said as written, a bare number gets one", () => {
    const cases = [["run-z2", "Easy run"], ["zone2-bike", "Zone 2 bike"], ["run-thresh", "Threshold intervals"], ["front-plank", "Plank"]];
    for (const [id, name] of cases) {
      expect(targetText("30 min", id, name)).toBe("30 min");
      expect(targetText("20-30 min", id, name)).toBe("20-30 min");
      expect(targetText("4 x 3 min", id, name)).toBe("4 x 3 min");
      expect(targetText("45 sec", id, name)).toBe("45 sec");
      expect(targetText("2 min 30 sec", id, name)).toBe("2 min 30 sec");
      expect(targetText("1:30", id, name)).toBe("1:30");
      expect(targetText("12km", id, name)).toBe("12km");
      expect(targetText("45", id, name)).toBe("45 sec");
    }
  });

  it("reps read as before", () => {
    expect(targetText("8-12", "back-squat", "Back squat")).toBe("8-12 reps");
    expect(targetText("1", "back-squat", "Back squat")).toBe("1 rep");
    expect(targetText("5", "back-squat", "Back squat")).toBe("5 reps");
  });

  it("no plan in the app says a unit twice", () => {
    for (const p of PROGRAMMES) for (const d of p.days) for (const e of d.exercises) expect(targetText(e.reps, e.id, e.name)).not.toMatch(UNIT_TWICE);
  });
});

describe("spoken labels end each sentence once", () => {
  const row = (preview, extra = {}) => chatRowLabel({ title: "Sam", preview, unread: 0, muted: false, ...extra });

  it("a preview ending “?”, “!” or “…” gets no full stop after it", () => {
    expect(row("See you at 6")).toBe("Sam. See you at 6.");
    expect(row("Coming tonight?")).toBe("Sam. Coming tonight?");
    expect(row("Done!", { unread: 2, muted: true })).toBe("Sam. Done! 2 unread. Muted.");
    expect(row("Wait…", { unread: 1 })).toBe("Sam. Wait… 1 unread.");
    expect(row("Sure.", { muted: true })).toBe("Sam. Sure. Muted.");
    expect(chatRowLabel({ title: "Leg day?", preview: "Yes", unread: 0, muted: false })).toBe("Leg day? Yes.");
  });

  it("asSentence, spokenLine and stackLines", () => {
    expect(asSentence("Coming soon")).toBe("Coming soon.");
    expect(asSentence("“Ready?”")).toBe("“Ready?”");
    expect(asSentence("")).toBe("");
    // Other scripts’ own sentence ends count as ended.
    for (const ended of ["هل أنت قادم؟", "今日は。", "本当？", "やった！", "क्या आप आ रहे हैं।", "ٹھیک ہے۔", "«Готово.»", "「はい。」"]) expect(asSentence(ended)).toBe(ended);
    expect(asSentence("Leg day;")).toBe("Leg day;.");
    expect(spokenLine("Streak", "3 days")).toBe("Streak. 3 days");
    expect(spokenLine("Ready?", "Go")).toBe("Ready? Go");
    expect(spokenLine("Food", null, "Logged")).toBe("Food. Logged");
    // A description and its status (Connected apps): a space before the break, so VoiceOver pauses after “sleep.”.
    expect(stackLines(["Workouts, steps, heart rate and sleep.", "Coming soon"])).toBe("Workouts, steps, heart rate and sleep. \nComing soon");
    expect(stackLines(["Body.", "Line one \nLine two"], true)).toBe("Body. \n\nLine one \nLine two");
  });
});

describe("waiting words are written one way", () => {
  // The app's pattern: “Loading”, “Saving your plan”, “Syncing”: no ellipsis, and never three full stops.
  it("no language string has three full stops in a row", () => {
    expect(all().filter(([, v]) => v.includes("...")).map(([k]) => k)).toEqual([]);
  });

  // A waiting word: a string that starts with an “-ing” word and holds no second sentence. It is off the pattern when it
  // ends with “…” or “...”, or, when it is that one word alone (“Checking.”), with a full stop. A sentence such as
  // “Saving to your training.” has more words and keeps its full stop.
  const isWaiting = (v) => /^[A-Z][a-z]+ing\b/.test(v) && !/[.!?]\s/.test(v);
  const offPattern = (entries) => entries.filter(([, v]) => isWaiting(v) && (/(…|\.\.\.)$/.test(v) || /^[A-Z][a-z]+ing\.$/.test(v))).map(([k]) => k);

  it("no waiting word ends with an ellipsis, or a full stop after one word", () => {
    expect(all().filter(([, v]) => isWaiting(v)).length).toBeGreaterThan(10);
    expect(offPattern(all())).toEqual([]);
  });

  it("the check catches waiting words off the pattern and leaves sentences alone", () => {
    const side = [
      ["sentence", "Saving to your training."],
      ["two sentences", "Saving to your training. Short of the plan."],
      ["waiting", "Saving"],
      ["waiting with words", "Saving your plan"],
      ["ellipsis", "Saving…"],
      ["dots", "Syncing..."],
      ["one word stopped", "Checking."],
    ];
    expect(offPattern(side)).toEqual(["ellipsis", "dots", "one word stopped"]);
  });

  it("Connected apps says “Syncing”, and the finish summaries say “Saving” with it", () => {
    const s = RESOURCES["en-GB"].screens;
    expect(s.settings.connected.syncing).toBe("Syncing");
    expect(s.logger.index.saving).toBe("Saving");
    expect(s.run.index.saving).toBe("Saving");
  });

  it("a sentence is not a waiting word: “Saving to your training.” is in the files and the check passes it", () => {
    const found = all().filter(([, v]) => v === "Saving to your training.");
    expect(found.length).toBeGreaterThan(0);
    expect(offPattern(found)).toEqual([]);
  });

  it("the username check says “Checking”, like every waiting word", () => {
    expect(RESOURCES["en-GB"].screens.squadCoachAccess.checking).toBe("Checking");
  });
});
