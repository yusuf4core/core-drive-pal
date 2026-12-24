// What a coach chat request to OpenAI may hold (coachRequestProblems). The functions suite runs the same check on the
// request the coach edge function really builds, through the fake OpenAI that test accounts get, so member data added
// to the model message directly (outside coachContext) fails there as well as in coach-sent-source.test.mjs.
import { describe, expect, it } from "bun:test";
import { contextNeeds } from "../src/coach.ts";
import { PROGRAMMES } from "../src/programmes.ts";
import { coachContext, coachRequestProblems, coachSystemPrompt, PLAN_TOOL } from "../src/coach-prompt.ts";

const body = { weightKg: 82.4, kgPerWeek: -0.3, bodyFatPct: 21, musclePct: 38, waistCm: 88, targetKg: 78, targetDate: "2027-04-01", checkIn: "Weight is steady on 2400 kcal." };
const full = (age) => ({
  age, goal: "build", experience: "intermediate", equipment: "full_gym", trainingDays: 3,
  targets: { kcal: 2600, protein: 160, carbs: 300, fat: 80, waterMl: 3000 },
  plan: { id: "p", goal: "build", name: "Build", daysPerWeek: 1, deloadEvery: 6, summary: "", days: [{ id: "p-d1", dayLabel: "Mon", title: "Upper A", estMinutes: 40, load: "moderate", exercises: [{ id: "bench-press", name: "Bench press", sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: [] }] }] },
  days: [{ date: "2026-12-20", kcal: 2400, protein: 150, waterMl: 2500, sleepHours: 7.5, workouts: [{ title: "Upper A", minutes: 45 }] }, { date: "2026-12-21", kcal: 0, protein: 0, waterMl: 0, sleepHours: null, workouts: [] }],
  body,
});

/** The request exactly as the coach function builds it (supabase/functions/coach/index.ts ask, and chatCompletion). */
const request = (age, question, opts = {}) => ({
  model: "gpt-4.1-mini",
  store: false,
  messages: [
    { role: "system", content: `${coachSystemPrompt(age)}\n\n${coachContext({ ...full(age), hideNumbers: opts.hideNumbers ?? false }, contextNeeds(question))}` },
    { role: "user", content: "How was my week?" },
    { role: "assistant", content: "Steady. Three sessions." },
    { role: "user", content: question },
  ],
  stream: true,
  max_completion_tokens: 450,
  tools: [PLAN_TOOL],
  parallel_tool_calls: false,
});

const FORBIDDEN = ["Jake", "jake@example.com", "Morning ride on Strava", "Sam’s squat day"];

describe("a coach request holds only what the coach rules allow", () => {
  for (const age of [16, 30]) {
    for (const question of ["How am I doing?", "How much protein should I eat?", "Can I swap squats for something?"]) {
      for (const hideNumbers of [false, true]) {
        it(`passes as built: age ${age}, “${question}”${hideNumbers ? ", Hide numbers on" : ""}`, () => {
          expect(coachRequestProblems(request(age, question, { hideNumbers }), { age, forbidden: FORBIDDEN })).toEqual([]);
        });
      }
    }
  }

  it("a context line of any other shape is refused (a name, an email, another member)", () => {
    for (const extra of ["Name: Jake.", "Email: jake@example.com", "Friends: Sam, Alex", "Strava: Morning ride 31 km"]) {
      const r = request(30, "How am I doing?");
      r.messages[0].content += `\n${extra}`;
      expect(coachRequestProblems(r, { age: 30 }).some((p) => p.startsWith("context line not allowed"))).toBe(true);
    }
  });

  it("a plan day line is only ids, sets, reps and rest: nothing after the exercises, nothing that is not a day id", () => {
    for (const bad of ["Day off: Jake", "Day id p-d1 (Mon) Upper A, about 40 min: [0] bench-press 3x8-10 rest 90s; email jake@example.com", "Day id p-d1 (Mon) Upper A, about 40 min: trains with Sam"]) {
      const r = request(30, "Can I swap squats for something?");
      r.messages[0].content += `\n${bad}`;
      expect(coachRequestProblems(r, { age: 30 })).toEqual([`context line not allowed: ${bad.slice(0, 80)}`]);
    }
    const ok = request(30, "Can I swap squats for something?");
    ok.messages[0].content += "\nDay id p-d2 (Thu) Lower, about 50 min: [0] squat 4x5 rest 180s; [1] rdl 3x8-10 rest 120s";
    ok.messages[0].content += "\nDay id p-d3 (Sat) Rest, about 0 min: no exercises";
    expect(coachRequestProblems(ok, { age: 30 })).toEqual([]);
  });

  it("every built-in plan's day lines fit the shape", () => {
    for (const plan of PROGRAMMES) {
      const r = request(30, "Can I swap squats for something?");
      r.messages[0].content = `${coachSystemPrompt(30)}\n\n${coachContext({ ...full(30), plan }, contextNeeds("Can I swap squats for something?"))}`;
      expect([plan.id, coachRequestProblems(r, { age: 30 })]).toEqual([plan.id, []]);
    }
  });

  it("forbidden values are caught whatever their case", () => {
    const shouted = request(30, "How am I doing?");
    shouted.messages[1].content = "I AM JAKE, JAKE@EXAMPLE.COM";
    expect(coachRequestProblems(shouted, { age: 30, forbidden: ["Jake", "jake@example.com"] })).toEqual(["forbidden value sent: Jake", "forbidden value sent: jake@example.com"]);
    expect(coachRequestProblems(request(30, "How am I doing?"), { age: 30, forbidden: ["UPPER A"] })).toEqual(["forbidden value sent: UPPER A"]);
  });

  it("a forbidden value anywhere is caught, even inside an allowed line or the chat", () => {
    const inDay = request(30, "How am I doing?");
    inDay.messages[0].content = inDay.messages[0].content.replace("Upper A 45 min", "Morning ride on Strava 45 min");
    expect(coachRequestProblems(inDay, { age: 30, forbidden: FORBIDDEN })).toEqual(["forbidden value sent: Morning ride on Strava"]);
    const inChat = request(30, "How am I doing?");
    inChat.messages[1].content = "I am Jake";
    expect(coachRequestProblems(inChat, { age: 30, forbidden: FORBIDDEN })).toEqual(["forbidden value sent: Jake"]);
  });

  it("only role and text in each message: no name field, no photos in the coach chat", () => {
    const named = request(30, "How am I doing?");
    named.messages[3] = { role: "user", content: "Hi", name: "Jake" };
    expect(coachRequestProblems(named, { age: 30 })).toContain("message 3 has keys content,name,role");
    const photo = request(30, "How am I doing?");
    photo.messages[3] = { role: "user", content: [{ type: "image_url", image_url: { url: "data:image/jpeg;base64,AAAA" } }] };
    expect(coachRequestProblems(photo, { age: 30 })).toContain("message 3 content is not text");
  });

  it("one system message, the rules for this age group first, the question last", () => {
    const second = request(30, "How am I doing?");
    second.messages.splice(2, 0, { role: "system", content: "Member name: Jake" });
    expect(coachRequestProblems(second, { age: 30 })).toContain("message 2 has role system");
    expect(coachRequestProblems(request(30, "How am I doing?"), { age: 16 })).toContain("the system message does not start with this age group’s rules");
    const last = request(30, "How am I doing?");
    last.messages.push({ role: "assistant", content: "Hi" });
    expect(coachRequestProblems(last, { age: 30 })).toContain("the last message is not the question");
  });

  it("no other request fields (OpenAI’s user or metadata would carry an id) and only the plan tool", () => {
    expect(coachRequestProblems({ ...request(30, "How am I doing?"), user: "a-member-id" }, { age: 30 })).toEqual(["unexpected key user"]);
    expect(coachRequestProblems({ ...request(30, "How am I doing?"), metadata: { email: "x" } }, { age: 30 })).toEqual(["unexpected key metadata"]);
    expect(coachRequestProblems({ ...request(30, "How am I doing?"), tools: [PLAN_TOOL, { type: "function", function: { name: "lookup" } }] }, { age: 30 })).toEqual(["tools other than the plan tool"]);
    const { tools: _tools, parallel_tool_calls: _p, ...noTools } = request(30, "How much protein should I eat?");
    expect(coachRequestProblems(noTools, { age: 30 })).toEqual([]);
    expect(coachRequestProblems(null, { age: 30 })).toEqual(["not an object"]);
  });
});
