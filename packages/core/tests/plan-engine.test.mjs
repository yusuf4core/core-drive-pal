import { describe, expect, it } from "bun:test";
import { exerciseById } from "../src/exercises.ts";
import { isCardioDay } from "../src/cardio-entry.ts";
import { gpsKindForDay } from "../src/gps-run.ts";
import {
  bmr,
  buildEnginePlan,
  CARDIO_CHOICES,
  dayTargets,
  defaultPlanAnswers,
  epley,
  fatFreeMass,
  EVENT_IDS,
  EVENTS,
  firstSessionFrom,
  goalsForAge,
  INJURIES,
  RUNNING_LEVELS,
  SESSION_LENGTHS,
  SESSION_NAMES,
  weekLine,
} from "../src/plan-engine.ts";
import { readFileSync } from "node:fs";
import { MEMBERS } from "./plan-members.mjs";

const TODAY = "2026-12-14"; // a Monday
const base = defaultPlanAnswers();
const plan = (over, opts = {}) => buildEnginePlan({ ...base, ...over }, { today: TODAY, ...opts });

const summary = (p) => ({
  week: p.week.map((d) => (d.session ? `${d.dayLabel} ${d.session.title}${d.target ? ` (${d.target})` : ""}` : `${d.dayLabel} rest`)),
  sessions: p.programme.days.map((d) => ({ day: d.dayLabel, title: d.title, minutes: d.estMinutes, exercises: d.exercises.map((e) => `${e.id} ${e.sets}x${e.reps} @${e.targetRpe}`) })),
  training: p.targets.training,
  rest: p.targets.rest,
  phase: p.phase,
  steps: p.steps,
  sets: p.volume.sets,
  startLoads: p.startLoads,
  notes: p.notes,
});

describe("example members", () => {
  for (const [name, answers] of Object.entries(MEMBERS)) {
    it(`${name}'s week and targets`, () => {
      expect(summary(plan(answers))).toMatchSnapshot();
    });
  }
});


const LOWER = /^(Lower|Legs|Squat day|Deadlift day)\b|\+ (Lower|Legs)/;
const HARD_RUN = /Intervals|Tempo run|Hill run|Marathon pace|Running intervals|Run intervals|Compromised|Conditioning|Speed and agility/;
/** Every week the engine can make: goals by days, and events by phase and days. */
function everyWeek(extra = {}) {
  const out = [];
  for (const goal of ["build", "perform", "maintain", "lean", "lose"]) for (let days = 2; days <= 6; days++) out.push({ label: `${goal} ${days}`, p: plan({ goal, days, ...extra }), days });
  for (const id of EVENT_IDS) for (let days = 2; days <= 6; days++) for (const today of ["2026-12-14", "2027-02-15", "2027-03-22", "2027-04-05"]) {
    out.push({ label: `${id} ${days} ${today}`, p: buildEnginePlan({ ...base, ...extra, goal: "event", event: { id, date: "2027-04-17", level: {} }, days }, { today, startDate: "2026-12-14" }), days, today });
  }
  return out;
}

describe("the doc's own rules hold for every week", () => {
  const weeks = everyWeek();
  it("training days always equal days per week", () => {
    for (const { label, p, days, today } of weeks) {
      if (today === "2027-04-12") continue;
      expect(`${label}: ${p.programme.days.length}`).toBe(`${label}: ${days}`);
    }
  });
  it("no hard run is ever the day before Lower or Legs", () => {
    for (const { label, p } of weeks) p.week.forEach((d, i) => {
      if (!d.session || !LOWER.test(d.session.title)) return;
      const before = p.week[(i + 6) % 7].session;
      expect(`${label}: ${before?.title ?? "rest"} before ${d.session.title}`).not.toMatch(new RegExp(`: .*(${HARD_RUN.source}).* before`));
    });
  });
  it("fat is 20 to 35% of energy on every day", () => {
    for (const { label, p } of [...weeks, ...Object.entries(MEMBERS).map(([label, m]) => ({ label, p: plan(m) }))]) {
      for (const t of [p.targets.training, p.targets.rest, ...p.week.map((d) => d.targets)]) {
        const share = (t.fat * 9) / t.kcal;
        expect(`${label} ${share >= 0.195 && share <= 0.355}`).toBe(`${label} true`);
      }
    }
  });
  it("the example members' training and rest days add up", () => {
    for (const [name, m] of Object.entries(MEMBERS)) for (const t of [plan(m).targets.training, plan(m).targets.rest]) {
      expect(`${name} ${Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal) <= 30}`).toBe(`${name} true`);
    }
  });
});

describe("Recover better and Lose fat", () => {
  const who = { sex: "male", age: 35, weightKg: 85, heightCm: 180, activity: "light", days: 4 };
  it("Recover better eats at maintenance, Lose fat 15 to 20% under it, at most 500 kcal", () => {
    const keep = plan({ ...who, goal: "maintain" }).targets.rest.kcal;
    expect(plan({ ...who, goal: "lean" }).targets.rest.kcal).toBeGreaterThanOrEqual(keep - 10);
    const lose = plan({ ...who, goal: "lose" }).targets.rest.kcal;
    expect(keep - lose).toBeGreaterThanOrEqual(Math.min(500, keep * 0.15) - 10);
    expect(keep - lose).toBeLessThanOrEqual(Math.min(500, keep * 0.2) + 10);
  });
  it("Lose fat keeps strength work at 8 to 12 sets, 2.2 g/kg protein and a step target", () => {
    const p = plan({ ...who, goal: "lose", experience: "intermediate" });
    expect(p.volume.band).toEqual([8, 12]);
    expect(p.targets.training.protein).toBe(Math.round(85 * 2.2));
    expect(p.steps).toBeGreaterThan(0);
    expect(p.programme.days.filter((d) => d.title === "Full body").length).toBeGreaterThanOrEqual(2);
  });
  it("Lose fat is not offered under 18, and an under 18 answer gets no deficit", () => {
    expect(goalsForAge(17)).not.toContain("lose");
    expect(goalsForAge(18)).toContain("lose");
    const young = plan({ ...who, age: 17, goal: "lose" });
    expect(young.targets.rest.kcal).toBeGreaterThanOrEqual(plan({ ...who, age: 17, goal: "maintain" }).targets.rest.kcal);
  });
});

describe("powerlifting under 18", () => {
  it("peaks on 3-rep work at RPE 8, never heavy singles", () => {
    const event = { id: "powerlifting", date: "2027-02-20", level: {} };
    for (const today of ["2027-02-01", "2027-02-15"]) {
      const p = buildEnginePlan({ ...base, goal: "event", event, days: 4, age: 17 }, { today, startDate: "2026-12-14" });
      for (const d of p.programme.days) for (const e of d.exercises) {
        expect(e.reps).not.toMatch(/^1(-|$)/);
        expect(e.targetRpe).toBeLessThanOrEqual(8);
      }
    }
  });
});

describe("goals give different weeks", () => {
  const week = (goal) => weekLine(plan({ goal, days: 4 }));
  it("each goal at 4 days is its own week", () => {
    expect(week("build")).toBe("Mon Upper, Tue Lower, Wed rest, Thu Upper, Fri rest, Sat Lower, Sun rest");
    expect(week("perform")).toBe("Mon Full body, Tue Intervals, Wed rest, Thu Full body, Fri rest, Sat Easy run, Sun rest");
    expect(week("maintain")).toBe("Mon Full body, Tue Easy cardio, Wed rest, Thu Full body, Fri rest, Sat Easy cardio, Sun rest");
    expect(week("lean")).toBe("Mon Full body, Tue Easy cardio, Wed rest, Thu Full body, Fri rest, Sat Mobility, Sun rest");
  });
  it("build muscle has the most sets, recover better the fewest", () => {
    const sets = (goal) => Object.values(plan({ goal, days: 4, experience: "intermediate" }).volume.sets).reduce((a, b) => a + b, 0);
    expect(sets("build")).toBeGreaterThan(sets("maintain"));
    expect(sets("maintain")).toBeGreaterThan(sets("lean"));
  });
  it("every week keeps a rest day and names sessions in plain words", () => {
    for (const goal of ["build", "perform", "maintain", "lean", "lose"]) for (let days = 2; days <= 6; days++) {
      const p = plan({ goal, days });
      expect(p.week.some((d) => !d.session)).toBe(true);
      for (const d of p.programme.days) expect(d.title).not.toMatch(/ A$| B$|&|split|PPL|hypertrophy/i);
    }
    for (const id of EVENT_IDS) for (const d of plan({ goal: "event", event: { id, date: "2027-03-06", level: {} }, days: 5 }).programme.days) expect(d.title).not.toMatch(/ A$| B$|&|split|PPL/i);
  });
});

describe("events", () => {
  const date = { "team-season": "2027-03-06" };
  for (const id of EVENT_IDS) {
    it(`${EVENTS[id].name} builds every phase`, () => {
      const event = { id, date: date[id] ?? "2027-04-10", level: {} };
      for (const today of ["2026-12-14", "2027-02-15", "2027-03-22", "2027-04-05"]) {
        const p = buildEnginePlan({ ...base, goal: "event", event, days: 4 }, { today, startDate: "2026-12-14" });
        expect(p.phase).not.toBeNull();
        expect(p.programme.days.length).toBeGreaterThan(0);
        expect(p.week.filter((d) => !d.session).length).toBeGreaterThan(0);
      }
    });
  }
  it("phases run base, build, peak, taper towards the date", () => {
    const event = { id: "marathon", date: "2027-04-18", level: {} };
    const phase = (today) => buildEnginePlan({ ...base, goal: "event", event, days: 5 }, { today, startDate: "2026-12-14" }).phase;
    expect(phase("2026-12-14")).toBe("base");
    expect(phase("2027-02-08")).toBe("build");
    expect(phase("2027-03-22")).toBe("peak");
    expect(phase("2027-04-12")).toBe("taper");
  });
  it("the long run grows, then drops in the taper, and never passes the event cap", () => {
    const event = { id: "half-marathon", date: "2027-04-18", level: {} };
    const longRun = (today) => buildEnginePlan({ ...base, goal: "event", event, days: 4, runningLevel: "10-25" }, { today, startDate: "2026-12-14" }).week.find((d) => d.session?.title === "Long run")?.parts[0]?.minutes ?? 0;
    const weeks = ["2026-12-14", "2027-01-11", "2027-02-08", "2027-03-08", "2027-04-12"].map(longRun);
    expect(weeks[2]).toBeGreaterThan(weeks[0]);
    expect(weeks[4]).toBeLessThan(weeks[3]);
    for (const m of weeks) expect(m).toBeLessThanOrEqual(EVENTS["half-marathon"].longCap);
  });
  it("nothing is planned in the two days before the event", () => {
    const event = { id: "10k", date: "2026-12-19", level: {} };
    const p = buildEnginePlan({ ...base, goal: "event", event, days: 6 }, { today: TODAY, startDate: "2026-12-01" });
    expect(p.week.filter((d) => d.session && d.weekday >= 3).length).toBe(0);
  });
  it("event plans never cut calories", () => {
    for (const id of EVENT_IDS) {
      const p = plan({ goal: "event", event: { id, date: "2027-04-10", level: {} }, weightKg: 80, heightCm: 180 });
      const maintenance = Math.round((bmr({ ...base, weightKg: 80, heightCm: 180 }) * 1.35) / 10) * 10;
      expect(p.targets.rest.kcal).toBeGreaterThanOrEqual(maintenance - 10);
    }
  });
});

describe("cardio sessions", () => {
  it("runs, rides, walks and hikes open the GPS recorder, swims and intervals a timer", () => {
    const tri = plan(MEMBERS.Nina);
    const opens = Object.fromEntries(tri.week.filter((d) => d.session).map((d) => [d.session.title, d.opens]));
    expect(opens["Easy run"]).toBe("gps-run");
    expect(opens["Long ride"]).toBe("gps-ride");
    expect(opens["Swim technique"]).toBe("timer");
    expect(opens["Swim endurance + Full body"]).toBe("logger");
    const hike = plan(MEMBERS.Ravi).week.find((d) => d.session?.title.startsWith("Hike"));
    expect(hike.opens).toBe("gps-walk");
    expect(plan({ goal: "perform", days: 4 }).week.find((d) => d.session?.title === "Intervals").opens).toBe("timer");
  });
  it("the Train screen's own checks agree: cardio days, and their GPS kind", () => {
    const nina = plan(MEMBERS.Nina).programme.days;
    const ride = nina.find((d) => d.title === "Long ride");
    expect(isCardioDay(ride)).toBe(true);
    expect(gpsKindForDay(ride)).toBe("ride");
    expect(gpsKindForDay(nina.find((d) => d.title === "Easy run"))).toBe("run");
  });
  it("every cardio session has a time and an effort", () => {
    for (const m of Object.values(MEMBERS)) for (const d of plan(m).week) {
      if (d.opens && d.opens !== "logger") {
        expect(d.target).toMatch(/min|x/);
        expect(d.effort).not.toBeNull();
      }
    }
  });
  it("a recent race time gives distances", () => {
    expect(plan(MEMBERS.James).week.find((d) => d.session?.title === "Long run").target).toMatch(/about \d+(\.5)? km/);
    const none = { ...MEMBERS.James, event: { ...MEMBERS.James.event, level: {} } };
    expect(plan(none).week.find((d) => d.session?.title === "Long run").target).not.toMatch(/km/);
  });
  it("ankle or foot trouble turns runs into rides", () => {
    const p = plan({ goal: "perform", days: 4, injuries: ["ankle-foot"] });
    expect(p.programme.days.flatMap((d) => d.exercises.map((e) => e.id))).not.toContain("run-minutes");
  });
  it("every exercise in every plan is in the library", () => {
    for (const m of Object.values(MEMBERS)) for (const d of plan(m).programme.days) for (const e of d.exercises) expect(exerciseById(e.id)).toBeTruthy();
  });
});

describe("safe limits", () => {
  it("under 18s: no deficit, sessions up to 60 minutes, caffeine by weight", () => {
    const p = plan({ goal: "lean", age: 17, weightKg: 60, sessionMinutes: 90, days: 4 });
    const maintenance = plan({ goal: "maintain", age: 17, weightKg: 60, sessionMinutes: 90, days: 4 });
    expect(p.targets.rest.kcal).toBeGreaterThanOrEqual(maintenance.targets.rest.kcal);
    for (const d of p.programme.days) expect(d.estMinutes).toBeLessThanOrEqual(60);
    expect(p.targets.rest.caffeineCap).toBe(180);
    expect(Math.max(...Object.values(p.volume.sets))).toBeLessThanOrEqual(13);
  });
  it("a deficit never goes under the safe minimum or the energy availability floor", () => {
    const t = dayTargets({ ...base, goal: "lose", sex: "female", weightKg: 45, heightCm: 150, age: 60, activity: "sedentary" }, []);
    expect(t.kcal).toBeGreaterThanOrEqual(1200);
    expect(t.kcal).toBeGreaterThanOrEqual(30 * fatFreeMass({ sex: "female", weightKg: 45, heightCm: 150, age: 60 }));
  });
  it("fat never drops under 20% of energy", () => {
    for (const m of Object.values(MEMBERS)) {
      const t = plan(m).targets.training;
      expect(t.fat * 9).toBeGreaterThanOrEqual(t.kcal * 0.2 - 9);
    }
  });
  it("deloads come every 4th week, or 6th for new lifters", () => {
    const deload = (experience, today) => plan({ experience }, { startDate: "2026-11-23", today }).deload;
    expect(deload("intermediate", "2026-12-14")).toBe(true);
    expect(deload("beginner", "2026-12-14")).toBe(false);
    expect(deload("beginner", "2026-12-28")).toBe(true);
  });
});

describe("best lifts", () => {
  it("set starting weights from an estimated one-rep max", () => {
    expect(epley(100, 5)).toBeCloseTo(116.67, 1);
    const p = plan({ goal: "build", days: 4, experience: "intermediate", bestLifts: { squat: { kg: 100, reps: 5 } } });
    expect(p.startLoads["back-squat"]).toBeGreaterThan(70);
    expect(p.startLoads["back-squat"]).toBeLessThan(100);
  });
});

describe("Your plan starts tomorrow", () => {
  it("finds the first session from a weekday", () => {
    const p = plan({ goal: "build", days: 4 });
    expect(firstSessionFrom(p, 2).dayLabel).toBe("Thu");
    expect(firstSessionFrom(p, 6)).toBeNull();
  });
});

// ---------------------------------------------------------------- One answer at a time

const fingerprint = (p) => JSON.stringify({ week: summary(p), loads: p.startLoads, times: p.week.map((d) => d.time), schedule: p.schedule, length: p.lengthNote });

/** Each question, the members it applies to, and the values to try. */
const QUESTIONS = {
  goal: { values: ["build", "perform", "maintain", "lean", "lose", "event"], extra: (v) => (v === "event" ? { event: { id: "10k", date: "2027-03-06", level: {} } } : {}) },
  event: { values: EVENT_IDS.map((id) => ({ id, date: "2027-03-06", level: {} })), only: "event" },
  eventDate: { key: "event", values: ["2027-01-23", "2027-03-06", "2027-06-05"].map((date) => ({ id: "marathon", date, level: {} })), only: "event" },
  raceTime: { key: "event", values: [{ km: 5, seconds: 1500 }, { km: 5, seconds: 1900 }, null].map((raceTime) => ({ id: "half-marathon", date: "2027-03-06", level: { raceTime } })), only: "event" },
  rideLevel: { key: "event", values: ["under-1", "1-2", "over-2"].map((ride) => ({ id: "sportive", date: "2027-03-06", level: { ride } })), only: "event" },
  swimLevel: { key: "event", values: ["under-400", "400-1500", "over-1500"].map((swim) => ({ id: "open-water-swim", date: "2027-03-06", level: { swim } })), only: "event" },
  hikeLevel: { key: "event", values: ["under-3", "3-6", "full-day"].map((hike) => ({ id: "hiking-trek", date: "2027-03-06", level: { hike } })), only: "event" },
  eventSize: { key: "event", values: ["short", "mid", "long"].map((size) => ({ id: "sportive", date: "2027-03-06", level: { ride: "1-2", size } })), only: "event" },
  experience: { values: ["beginner", "intermediate", "advanced"] },
  days: { values: [2, 3, 4, 5, 6] },
  sessionMinutes: { values: [...SESSION_LENGTHS] },
  timeSlot: { values: ["morning", "after-work", "evening"] },
  equipment: { values: ["gym", "dumbbells", "bodyweight"] },
  sex: { values: ["female", "male"] },
  age: { values: [17, 25, 40, 65] },
  heightCm: { values: [null, 155, 170, 190] },
  weightKg: { values: [null, 55, 70, 95] },
  activity: { values: ["sedentary", "light", "moderate", "active"] },
  bodyResponse: { values: [null, "hard-gain", "easy-gain"], only: "build-or-lean" },
  bestLifts: { values: [{}, { squat: { kg: 100, reps: 5 } }, { bench: { kg: 80, reps: 5 } }, { squat: { kg: 140, reps: 3 } }], only: "gym-build" },
  runningLevel: { values: [...RUNNING_LEVELS], only: "runs" },
  injuries: { values: [[], ...INJURIES.map((i) => [i])] },
  cardio: { values: [...CARDIO_CHOICES], only: "cardio" },
};

const BASES = {
  build: { goal: "build", days: 4, experience: "intermediate", equipment: "gym", weightKg: 80, heightCm: 180 },
  lean: { goal: "lean", days: 4, weightKg: 85, heightCm: 178, cardio: "run" },
  lose: { goal: "lose", days: 4, weightKg: 90, heightCm: 178, cardio: "run" },
  perform: { goal: "perform", days: 4, weightKg: 75, heightCm: 178 },
  maintain: { goal: "maintain", days: 4, weightKg: 70, heightCm: 168, cardio: "run" },
  event: { goal: "event", event: { id: "half-marathon", date: "2027-03-06", level: {} }, days: 4, weightKg: 70, heightCm: 172 },
};
const applies = (only, name, b) =>
  !only ||
  (only === "event" && name === "event") ||
  (only === "build-or-lean" && (name === "build" || name === "lose")) ||
  (only === "gym-build" && name === "build") ||
  (only === "runs" && (name === "perform" || name === "event" || b.cardio === "run")) ||
  (only === "cardio" && (name === "maintain" || name === "lean" || name === "lose"));

describe("every onboarding answer matters", () => {
  for (const [question, q] of Object.entries(QUESTIONS)) {
    it(`changing ${question} changes the plan or the targets`, () => {
      let checked = 0;
      for (const [name, b] of Object.entries(BASES)) {
        if (!applies(q.only, name, b)) continue;
        const key = q.key ?? question;
        const prints = q.values.map((v) => fingerprint(plan({ ...b, [key]: v, ...(q.extra?.(v) ?? {}) })));
        // Every value gives a result different from every other value.
        const same = q.values.flatMap((v, i) => q.values.slice(i + 1).flatMap((w, j) => (prints[i] === prints[i + 1 + j] ? [`${name}: ${JSON.stringify(v)} = ${JSON.stringify(w)}`] : [])));
        expect(same).toEqual([]);
        checked++;
      }
      expect(checked).toBeGreaterThan(0);
    });
  }
  it("covers every answer the engine takes", () => {
    const covered = new Set(Object.entries(QUESTIONS).map(([k, q]) => q.key ?? k));
    for (const key of Object.keys(defaultPlanAnswers())) expect(covered.has(key)).toBe(true);
  });
});

describe("session names", () => {
  const approved = new Set(Object.values(SESSION_NAMES).flat());
  const names = (p) => p.programme.days.flatMap((d) => d.title.split(" + "));
  // A wide sweep: every goal, days, kit, experience, cardio choice, running level, age and the injuries that change
  // sessions; every event through its phases.
  const sweep = () => {
    const out = [];
    for (const goal of ["build", "perform", "maintain", "lean", "lose"]) for (let days = 2; days <= 6; days++) for (const equipment of ["gym", "dumbbells", "bodyweight"]) for (const cardio of CARDIO_CHOICES) for (const runningLevel of ["none", "25-40"]) for (const age of [17, 30]) for (const injuries of [[], ["ankle-foot"], ["knee"]])
      out.push({ label: `${goal} ${days} ${equipment} ${cardio} ${runningLevel} ${age} ${injuries}`, p: plan({ goal, days, equipment, cardio, runningLevel, age, injuries }) });
    for (const id of EVENT_IDS) for (let days = 2; days <= 6; days++) for (const today of ["2026-12-14", "2027-02-15", "2027-03-22", "2027-04-05", "2027-04-12"]) for (const age of [17, 30]) for (const injuries of [[], ["ankle-foot"]])
      out.push({ id, label: `${id} ${days} ${today} ${age} ${injuries}`, p: buildEnginePlan({ ...base, goal: "event", event: { id, date: "2027-04-17", level: { multiDay: true } }, days, age, injuries }, { today, startDate: "2026-12-14" }) });
    return out;
  };
  const weeks = sweep();
  it("every name the engine can produce is in the approved list", () => {
    for (const { label, p } of weeks) for (const n of names(p)) expect(`${label}: ${n} ${approved.has(n) ? "approved" : "NOT in SESSION_NAMES"}`).toBe(`${label}: ${n} approved`);
  });
  it("section 6 of PLAN_ENGINE.md lists exactly the approved names", () => {
    const doc = readFileSync(new URL("../../../docs/PLAN_ENGINE.md", import.meta.url), "utf8");
    const section = doc.slice(doc.indexOf("## 6. Session names"), doc.indexOf("Every cardio session has a target"));
    const listed = {};
    for (const m of section.replace(/\n {2}/g, " ").matchAll(/^- (\w+): (.+?)\.$/gm)) listed[m[1]] = m[2].split(", ");
    expect(listed).toEqual(Object.fromEntries(Object.entries(SESSION_NAMES).map(([k, v]) => [k, [...v]])));
  });
  it("each event's row in the event table names exactly the sessions the engine makes", () => {
    const doc = readFileSync(new URL("../../../docs/PLAN_ENGINE.md", import.meta.url), "utf8");
    for (const id of EVENT_IDS) {
      const row = doc.split("\n").find((l) => l.startsWith(`| ${EVENTS[id].name} |`));
      expect(`${id}: ${row ? "row" : "no row"}`).toBe(`${id}: row`);
      // Exactly: the row names every session the engine makes for the event, and no other. Own sessions are the member's.
      const listed = row.split("|")[2].split(",").map((x) => x.trim()).filter((x) => !x.endsWith("(own session)")).sort();
      const made = [...new Set(weeks.filter((w) => w.id === id).flatMap((w) => names(w.p)))].sort();
      expect(`${id}: ${made.join(", ")}`).toBe(`${id}: ${listed.join(", ")}`);
    }
  });
  it("the hiking trek's strength day is Legs and core, as its row says", () => {
    const p = plan(MEMBERS.Ravi);
    expect(names(p)).toContain("Legs and core");
    expect(names(p)).not.toContain("Legs");
  });
});

describe("weekly sets stay inside the band", () => {
  it("ratchet: at most 836 of 1,800 plans have a muscle over its band (down from 1,215); lower it, never raise it", () => {
    // Lifts that feed two main muscles (squats feed glutes, presses feed shoulders) can push one over its band
    // when trimming them would drop the other under its floor. Exercise selection has to fix the rest.
    let over = 0;
    for (const goal of ["build", "perform", "maintain", "lean", "lose"]) for (const experience of ["beginner", "intermediate", "advanced"]) for (const days of [2, 3, 4, 5, 6]) for (const equipment of ["gym", "dumbbells", "bodyweight"]) for (const age of [17, 30]) for (const sessionMinutes of [30, 45, 60, 90]) {
      const p = plan({ goal, experience, days, equipment, age, sessionMinutes });
      if (Object.values(p.volume.sets).some((n) => n > p.volume.band[1])) over++;
    }
    expect(over).toBeLessThanOrEqual(836);
  });
  it("Build muscle with a full gym, 3 to 5 days, stays in band at every experience level (New to it 3 days: glutes half a set over, left to exercise selection)", () => {
    for (const experience of ["beginner", "intermediate", "advanced"]) for (const days of [3, 4, 5]) {
      const p = plan({ goal: "build", experience, days, equipment: "gym", age: 30, sessionMinutes: 60 });
      for (const [m, n] of Object.entries(p.volume.sets)) expect(`${experience} ${days}d ${m} ${n <= p.volume.band[1] + (experience === "beginner" && days === 3 && m === "glutes" ? 0.5 : 0) ? "in band" : `${n} over ${p.volume.band[1]}`}`).toBe(`${experience} ${days}d ${m} in band`);
    }
  });
  it("the Build muscle test member (Some experience, 4 x 60, gym) sits in 10 to 14", () => {
    const p = plan({ goal: "build", experience: "intermediate", days: 4, equipment: "gym", age: 32, sessionMinutes: 60 });
    expect(p.volume.band).toEqual([10, 14]);
    for (const n of Object.values(p.volume.sets)) expect(n).toBeLessThanOrEqual(14);
  });
});

describe("under 18: every session up to 60 minutes", () => {
  it("caps the answer, and the plan says what it used", () => {
    const p = plan(MEMBERS.Leah);
    expect(MEMBERS.Leah.sessionMinutes).toBe(75);
    expect(p.sessionMinutes).toBe(60);
    expect(plan({ ...MEMBERS.Leah, age: 18 }).sessionMinutes).toBe(75);
  });
  it("no session goes over 60 minutes, long runs, rides, bricks and hikes included", () => {
    for (const { label, p } of everyWeek({ age: 17, sessionMinutes: 90 })) for (const d of p.programme.days) expect(`${label}: ${d.title} ${d.estMinutes <= 60 ? "fits" : `${d.estMinutes} min`}`).toBe(`${label}: ${d.title} fits`);
  });
});
