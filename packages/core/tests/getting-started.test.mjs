import { describe, expect, it } from "bun:test";
import { dismissItems, gettingStarted, readGettingStartedState, sessionLengthLabel } from "../src/getting-started.ts";
import { defaultOnboardingAnswers, engineAnswersToSave, savedEngineAnswers, skipStep } from "../src/onboarding-flow.ts";

const base = () => ({ ...defaultOnboardingAnswers(), dob: { d: "14", m: "03", y: "2000" }, goal: "build", experience: "intermediate", equipment: "gym", sex: "male", injuryAnswer: "no", runningLevel: "none" });
const saved = (a) => savedEngineAnswers(JSON.parse(JSON.stringify(engineAnswersToSave(a))));
const skipAll = () => {
  let a = base();
  for (const s of ["goal", "training", "experience", "cardio", "body", "lifts"]) a = { ...a, ...skipStep(s, a) };
  return a;
};
const none = { dismissed: [], usernameLater: false };

describe("session length shows what the plan does", () => {
  it("the planned length with the most it may take", () => {
    // The plan's own figure, to the minute, as Train and each session show it: never rounded up to the cap.
    expect(sessionLengthLabel(43, 60)).toBe("About 43 min (up to 60)");
    expect(sessionLengthLabel(57, 60)).toBe("About 57 min (up to 60)");
    expect(sessionLengthLabel(43, 45)).toBe("About 43 min (up to 45)");
    expect(sessionLengthLabel(60, 60)).toBe("About 60 min");
    expect(sessionLengthLabel(62, 60)).toBe("About 60 min");
    expect(sessionLengthLabel(null, 60)).toBe("Up to 60 min");
    expect(sessionLengthLabel(30, 45)).toBe("About 30 min (up to 45)");
  });
});

describe("Getting started", () => {
  it("everything skipped: water, each skipped question, then session length, in order", () => {
    const g = gettingStarted({ answers: saved(skipAll()), age: 26, plannedMinutes: 43, waterLogged: false, state: none });
    expect(g.show).toBe(true);
    expect(g.items.map((i) => i.id)).toEqual(["water", "goal", "training", "experience", "cardio", "body", "lifts", "session-length"]);
    expect(g.items.find((i) => i.id === "session-length").value).toBe("About 43 min (up to 45)");
    expect(g.items.filter((i) => !i.plan).map((i) => i.id)).toEqual(["water"]);
  });
  it("nothing skipped: water and session length only", () => {
    const g = gettingStarted({ answers: saved(base()), age: 26, plannedMinutes: 43, waterLogged: false, state: none });
    expect(g.items.map((i) => i.id)).toEqual(["water", "session-length"]);
    expect(g.items[1].value).toBe("About 43 min (up to 60)");
  });
  it("a skipped username is the second item, until one is picked", () => {
    const g = gettingStarted({ answers: saved(base()), age: 26, plannedMinutes: 50, waterLogged: false, hasUsername: false, state: { dismissed: [], usernameLater: true } });
    expect(g.items.map((i) => i.id)).toEqual(["water", "username", "session-length"]);
    expect(gettingStarted({ answers: saved(base()), age: 26, plannedMinutes: 50, waterLogged: false, hasUsername: true, state: none }).items.map((i) => i.id)).toEqual(["water", "session-length"]);
  });
  it("injuries after Yes with none picked", () => {
    const g = gettingStarted({ answers: saved({ ...base(), injuryAnswer: "yes" }), age: 26, plannedMinutes: 50, waterLogged: true, state: none });
    expect(g.items.map((i) => i.id)).toEqual(["injuries", "session-length"]);
  });
  it("done and dismissed items leave the card, and the card goes when none are left", () => {
    const answers = saved({ ...base(), sessionMinutesChosen: true });
    expect(gettingStarted({ answers, age: 26, plannedMinutes: 50, waterLogged: true, state: none }).show).toBe(false);
    const g = gettingStarted({ answers: saved(base()), age: 26, plannedMinutes: 50, waterLogged: false, state: { dismissed: ["water"], usernameLater: false } });
    expect(g.items.map((i) => i.id)).toEqual(["session-length"]);
    const all = dismissItems(none, g.items.map((i) => i.id).concat("water"));
    expect(gettingStarted({ answers: saved(base()), age: 26, plannedMinutes: 50, waterLogged: false, state: all }).show).toBe(false);
  });
  it("plan items stay listed for Train settings after the card goes", () => {
    const g = gettingStarted({ answers: saved(skipAll()), age: 26, plannedMinutes: 43, waterLogged: true, state: dismissItems(none, ["goal", "training", "experience", "cardio", "body", "lifts", "session-length"]) });
    expect(g.show).toBe(false);
    expect(g.planItems.map((i) => i.id)).toEqual(["goal", "training", "experience", "cardio", "body", "lifts", "session-length"]);
  });
  it("under 18 the length is capped at 60", () => {
    const g = gettingStarted({ answers: saved({ ...base(), sessionMinutes: 90, sessionMinutesChosen: false }), age: 17, plannedMinutes: 40, waterLogged: true, state: none });
    expect(g.items.at(-1).value).toBe("About 40 min (up to 60)");
  });
  it("no card for a plan saved before Skip, or no plan", () => {
    const old = { goal: "build", sessionMinutes: 45, sessionMinutesChosen: false, injuries: [], bestLifts: {} };
    expect(gettingStarted({ answers: savedEngineAnswers(old), age: 26, plannedMinutes: 40, waterLogged: false, state: none }).show).toBe(false);
    expect(gettingStarted({ answers: null, age: 26, plannedMinutes: 40, waterLogged: false, state: none }).show).toBe(false);
  });
  it("reads saved state safely", () => {
    expect(readGettingStartedState({ dismissed: ["water", "nope", 3] })).toEqual({ dismissed: ["water"], usernameLater: false });
    expect(readGettingStartedState({ usernameLater: true })).toEqual({ dismissed: [], usernameLater: true });
    expect(readGettingStartedState(null)).toEqual({ dismissed: [], usernameLater: false });
    expect(dismissItems({ dismissed: ["lifts"], usernameLater: true }, ["water", "lifts"])).toEqual({ dismissed: ["water", "lifts"], usernameLater: true });
  });
});
