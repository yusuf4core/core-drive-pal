import { describe, expect, it } from "bun:test";
import { goalsForAge } from "@4core/core/plan-engine";
import { regenerateEnginePlan, rebuildPlanWithAnswers } from "../src/onboarding";
import type { Db } from "../src/client";

/**
 * Plan answers > Rebuild, against a stubbed database client: what the profile is given for each goal. The local-stack
 * check (tests/onboarding.ts) proves the same on a real database, but CI does not run it, so this one runs in root bun test.
 */

type Row = Record<string, unknown>;

/** A client that answers like Supabase for the tables a rebuild touches and records every profile write. */
function fakeDb(dateOfBirth: string) {
  const profileWrites: Row[] = [];
  const planInserts: Row[] = [];
  let profile: Row = {
    id: "member",
    date_of_birth: dateOfBirth,
    goal: "maintain",
    experience: "beginner",
    equipment: "gym",
    training_days: 4,
    sex: "male",
    activity: "light",
    body_response: null,
    height_cm: 180,
    weight_kg: 80,
  };
  const builder = (table: string) => {
    let op: "select" | "insert" | "update" = "select";
    let payload: Row | Row[] | null = null;
    let isActive = false;
    const result = () => {
      if (table === "profiles") {
        if (op === "update") {
          profileWrites.push(payload as Row);
          profile = { ...profile, ...(payload as Row) };
        }
        return { data: profile, error: null };
      }
      if (table === "settings") return { data: { user_id: "member", training_time_slot: "evening" }, error: null };
      if (table === "plans") {
        if (op === "insert") {
          planInserts.push(payload as Row);
          return { data: { ...(payload as Row), id: `plan-${planInserts.length}` }, error: null };
        }
        if (op === "update") return { data: null, error: null };
        return { data: isActive ? null : [], error: null };
      }
      return { data: op === "select" ? [] : null, error: null };
    };
    const q = {
      select: () => q,
      insert: (rows: Row | Row[]) => ((op = "insert"), (payload = rows), q),
      update: (changes: Row) => ((op = "update"), (payload = changes), q),
      eq: (column: string) => (column === "is_active" && op === "select" && (isActive = true), q),
      order: () => q,
      limit: () => q,
      single: () => q,
      maybeSingle: () => q,
      then: (done: (r: unknown) => unknown, fail?: (e: unknown) => unknown) => Promise.resolve(result()).then(done, fail),
    };
    return q;
  };
  const db = { from: builder, auth: { getUser: async () => ({ data: { user: { id: "member" } }, error: null }) } } as unknown as Db;
  return { db, profileWrites, planInserts };
}

const today = new Date(2026, 11, 9);
const eventChange = { id: "marathon", date: { d: "18", m: "04", y: "2027" }, level: {} };
const changeFor = (goal: string) => (goal === "event" ? { goal, event: eventChange } : { goal }) as never;

/** The profile goal sign-up saves for each goal, written out: an adult keeps Lose fat; an event is Get fitter for sport. */
const ADULT = { build: "build", perform: "perform", maintain: "maintain", lean: "lean", lose: "lose", event: "perform" } as const;
const AGE_16 = { build: "build", perform: "perform", maintain: "maintain", lean: "lean", event: "perform" } as const;

describe("Plan answers > Rebuild saves the goal on the profile as sign-up does", () => {
  for (const [label, dob, age, expected] of [
    ["an adult", "1994-03-14", 32, ADULT],
    ["a 16 year old", "2010-10-23", 16, AGE_16],
  ] as const) {
    it(`${label}: every goal on offer is covered`, () => {
      expect([...goalsForAge(age)].map(String).sort()).toEqual(Object.keys(expected).sort());
    });
    for (const [goal, profileGoal] of Object.entries(expected)) {
      it(`${label}: ${goal} is saved on the profile as ${profileGoal}`, async () => {
        const { db, profileWrites, planInserts } = fakeDb(dob);
        const outcome = await rebuildPlanWithAnswers(db, changeFor(goal), { today });
        expect(outcome.kind).toBe("saved");
        if (outcome.kind === "saved") expect(outcome.goal).toBe(profileGoal);
        expect(planInserts).toHaveLength(1);
        expect(profileWrites).toEqual([{ goal: profileGoal }]);
      });
    }
  }

  it("a 16 year old given Lose fat is saved as More energy", async () => {
    const { db, profileWrites } = fakeDb("2010-10-23");
    await rebuildPlanWithAnswers(db, changeFor("lose"), { today });
    expect(profileWrites).toEqual([{ goal: "maintain" }]);
  });

  it("a rebuild that does not change the goal leaves the profile's goal alone", async () => {
    const { db, profileWrites } = fakeDb("1994-03-14");
    await rebuildPlanWithAnswers(db, { trainingDays: 3 } as never, { today });
    expect(profileWrites).toEqual([{ training_days: 3 }]);
  });
});

describe("regenerateEnginePlan gives the profile's goal, not the plan row's", () => {
  for (const [goal, profileGoal] of Object.entries(ADULT)) {
    it(`an adult on ${goal} gets ${profileGoal}`, async () => {
      const { db, profileWrites } = fakeDb("1994-03-14");
      const outcome = await regenerateEnginePlan(db, { today, change: changeFor(goal) });
      expect(outcome.kind === "saved" && outcome.goal).toBe(profileGoal);
      expect(profileWrites).toEqual([]);
    });
  }
});
