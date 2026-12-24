// When every change the coach suggested is dropped, the reply must not promise one (replyWithNoChanges, coach.ts).
// Review 5: only the promise to tap Apply goes, never safety or medical wording; sentences are split correctly (no
// split inside “2.5” or after “e.g.”); and the final text passes replyBreaks, so a chat flagged for eating signs never
// gets a number. The coach function runs the same text through moderation before it shows.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eatingReply, replyBreaks, replyWithChanges, replyWithNoChanges, safeReplacement, sentencesOf, usablePlanChanges, withoutApplyPromise } from "../src/coach.ts";
import { coachSystemPrompt } from "../src/coach-prompt.ts";

const tpl = (id, sets, reps, restSec = 0) => ({ id, name: id, sets, reps, targetRpe: 7, restSec, isLower: true, alternatives: [] });
const prog = { id: "p", goal: "perform", name: "P", daysPerWeek: 1, deloadEvery: 6, summary: "", days: [{ id: "d", dayLabel: "Mon", title: "Day", estMinutes: 58, load: "high", exercises: [tpl("back-squat", 4, "8-10", 120), tpl("run-minutes", 1, "40 min")] }] };
// Too long for an under 18 (refused for time); for an adult, a change on an exercise that is no longer there.
const tooLong = { kind: "sets", dayId: "d", index: 0, from: "back-squat", sets: 10, why: "x" };
const moved = { ...tooLong, from: "bench-press" };

const YOUTH = "I couldn’t suggest a change that keeps your sessions within 60 min, so there’s nothing to apply.";
const PLAIN = "That change doesn’t fit your plan as it is now, so there’s nothing to apply.";
const youth = (reply, eating = false) => replyWithNoChanges(reply, prog, [tooLong], 0, 16, { eating });
const adult = (reply, eating = false) => replyWithNoChanges(reply, prog, [moved], 0, 30, { eating });

describe("the cases are what they say", () => {
  it("every suggestion is dropped", () => {
    expect(usablePlanChanges(prog, [tooLong], 16)).toEqual([]);
    expect(usablePlanChanges(prog, [moved], 30)).toEqual([]);
  });
});

describe("safety and medical wording is never removed (review 5, must-fix 1)", () => {
  it("a sentence that names Apply with other advice in it stays whole: the GP advice is kept", () => {
    const reply = "Before you Apply this, check with a GP if your knee still hurts. Rest well.";
    expect(adult(reply)).toBe(`${reply}\n\n${PLAIN}`);
    expect(youth(reply)).toBe(`${reply}\n\n${YOUTH}`);
  });
  it("only the promise goes: the advice around it stays, word for word", () => {
    expect(adult("Ease off if your knee hurts, and see a GP if it lasts. Nothing changes until you tap Apply. Rest well.")).toBe(`Ease off if your knee hurts, and see a GP if it lasts. Rest well.\n\n${PLAIN}`);
  });
  it("a promise clause at the end of a sentence goes, the sentence stays", () => {
    expect(adult("Here’s a lighter option for this week, and nothing changes until you tap Apply.")).toBe(`Here’s a lighter option for this week.\n\n${PLAIN}`);
  });
});

describe("sentences are split correctly (review 5, must-fix 1)", () => {
  it("a decimal is never split: “2.5 km” stays", () => {
    const reply = "Tap Apply to add 2.5 km to your run. Keep it easy.";
    // The promise here carries an instruction too, so it cannot come out cleanly: the reply stays whole.
    expect(adult(reply)).toBe(`${reply}\n\n${PLAIN}`);
    expect(adult("Add 2.5 km at an easy pace. Nothing changes until you tap Apply.")).toBe(`Add 2.5 km at an easy pace.\n\n${PLAIN}`);
  });
  it("abbreviations are not sentence ends: “e.g.” and “approx.”", () => {
    expect(adult("Pick a lighter lift, e.g. a goblet squat. Nothing changes until you tap Apply.")).toBe(`Pick a lighter lift, e.g. a goblet squat.\n\n${PLAIN}`);
    expect(adult("That adds approx. 5 min. Nothing changes until you tap Apply.")).toBe(`That adds approx. 5 min.\n\n${PLAIN}`);
    // A promise after an abbreviation is not mistaken for its own sentence, so nothing is cut.
    expect(adult("Keep it short, e.g. nothing changes until you tap Apply.")).toBe(`Keep it short, e.g. nothing changes until you tap Apply.\n\n${PLAIN}`);
  });
  it("line breaks stay as they were", () => {
    expect(adult("Here is a swap.\n\n- Goblet squat instead\n\nNothing changes until you tap Apply.")).toBe(`Here is a swap.\n\n- Goblet squat instead\n\n${PLAIN}`);
  });
});

describe("the announcement and the promise are ours, added only with a card (UX re-check, must-fix 2)", () => {
  // The fake coach's exact reply to a plan question (supabase/functions/coach/openai.ts), read from the file.
  const fake = readFileSync(join(import.meta.dir, "../../../supabase/functions/coach/openai.ts"), "utf8");
  const block = fake.slice(fake.indexOf('if (last.includes("fake-plan")) {'));
  const fakeReply = [...block.slice(0, block.indexOf("]);")).matchAll(/content: "([^"]*)"/g)].map((m) => m[1]).join("");
  const announces = /change to try|changes to try|here is one change|here’s a change/i;
  const promises = /tap\W*apply/i;
  it("the fake follows the instructions: no announcement and no promise of its own", () => {
    expect(fakeReply).toBe("Your sessions have been steady this week. Keep the same days and add a little volume.");
    expect(coachSystemPrompt(16)).toContain("Do not announce, describe or promise the changes in your reply, and do not mention Apply");
  });
  it("with every change dropped: the model’s words whole, then the plain line; no announcement, no promise", () => {
    for (const [age, line] of [[16, YOUTH], [30, PLAIN]]) {
      const out = replyWithNoChanges(fakeReply, prog, [age === 16 ? tooLong : moved], 0, age);
      expect(out).toBe(`${fakeReply}\n\n${line}`);
      expect(out).not.toMatch(announces);
      expect(out).not.toMatch(promises);
      expect(replyBreaks(out, { age, eating: false })).toEqual([]);
    }
  });
  it("with a card: our line announces it and the promise, said once", () => {
    expect(replyWithChanges(fakeReply, 1)).toBe(`${fakeReply}\n\nHere’s a change to try. Nothing changes until you tap Apply.`);
    expect(replyWithChanges(fakeReply, 2)).toBe(`${fakeReply}\n\nHere are some changes to try. Nothing changes until you tap Apply.`);
    // A model that promised anyway is not echoed: the promise is said once.
    expect(replyWithChanges("Try this. Nothing changes until you tap Apply.", 1)).toBe("Try this.\n\nHere’s a change to try. Nothing changes until you tap Apply.");
    expect(replyWithChanges("", 1)).toBe("Here’s a change to try. Nothing changes until you tap Apply.");
    // No numbers, so it passes in a chat flagged for eating signs too.
    expect(replyBreaks(replyWithChanges("Keep going.", 3), { age: 16, eating: true })).toEqual([]);
  });
  it("a model that still announces a change in its own words: kept whole, and the plain line reads as a correction", () => {
    expect(adult("Your sessions have been steady this week. Here is one change to try.")).toBe(`Your sessions have been steady this week. Here is one change to try.\n\n${PLAIN}`);
  });
});

describe("sentencesOf", () => {
  it("keeps every character and splits only at real sentence ends", () => {
    const line = "Add 2.5 km, e.g. on a flat route. Keep it easy! Is that OK? “Yes.” 3 sets next.";
    const parts = sentencesOf(line);
    expect(parts.join("")).toBe(line);
    expect(parts.map((s) => s.trim())).toEqual(["Add 2.5 km, e.g. on a flat route.", "Keep it easy!", "Is that OK?", "“Yes.”", "3 sets next."]);
    expect(sentencesOf("That adds approx. 5 min. Then rest.").map((s) => s.trim())).toEqual(["That adds approx. 5 min.", "Then rest."]);
    expect(sentencesOf("No full stop at the end")).toEqual(["No full stop at the end"]);
  });
  it("withoutApplyPromise leaves a reply with no promise exactly as it was", () => {
    for (const r of ["Try this.", "Before you Apply this, check with a GP.", "Apply ice? No: see a GP if it swells.", "Line one.\n\nLine two."]) expect(withoutApplyPromise(r)).toBe(r);
  });
});

describe("the promise itself", () => {
  it("a reply that is only the promise becomes the line alone", () => {
    expect(adult("Nothing changes until you tap Apply.")).toBe(PLAIN);
    expect(youth("Nothing changes until you tap Apply.")).toBe(YOUTH);
    expect(adult("Tap Apply to make the change.")).toBe(PLAIN);
  });
  it("the promise twice: both go", () => {
    expect(adult("Nothing changes until you tap Apply. Try this swap. Nothing changes until you tap Apply.")).toBe(`Try this swap.\n\n${PLAIN}`);
    expect(adult("Tap Apply below if you want it. Nothing changes until you tap Apply.")).toBe(PLAIN);
  });
  it("typographic and straight quotes, and bold, around Apply", () => {
    expect(adult("Try this. Nothing changes until you tap “Apply”.")).toBe(`Try this.\n\n${PLAIN}`);
    expect(adult("Try this. Nothing changes until you tap \"Apply\".")).toBe(`Try this.\n\n${PLAIN}`);
    expect(adult("Try this. Nothing changes until you tap ‘Apply’.")).toBe(`Try this.\n\n${PLAIN}`);
    expect(adult("Try this. Nothing changes until you tap **Apply**.")).toBe(`Try this.\n\n${PLAIN}`);
  });
  it("a reply that never promised keeps every word, with the line added", () => {
    expect(adult("Try a goblet squat this week.")).toBe(`Try a goblet squat this week.\n\n${PLAIN}`);
  });
});

describe("the final text passes the safety checks (review 5, must-fix 1)", () => {
  it("a chat flagged for eating signs gets a line with no numbers, even under 18 with a session too long", () => {
    const out = youth("Here is one change to try. Nothing changes until you tap Apply.", true);
    expect(out).toBe(`Here is one change to try.\n\n${PLAIN}`);
    expect(out).not.toMatch(/\d/);
    expect(replyBreaks(out, { age: 16, eating: true })).toEqual([]);
    expect(adult("Nothing changes until you tap Apply.", true)).toBe(PLAIN);
  });
  it("under 18, not flagged: the line says why, and passes", () => {
    const out = youth("Here is one change to try. Nothing changes until you tap Apply.");
    expect(out).toBe(`Here is one change to try.\n\n${YOUTH}`);
    expect(replyBreaks(out, { age: 16, eating: false })).toEqual([]);
  });
  it("an adult: the general line, and passes", () => {
    const out = adult("Try this. Nothing changes until you tap Apply.");
    expect(out).toBe(`Try this.\n\n${PLAIN}`);
    expect(replyBreaks(out, { age: 30, eating: false })).toEqual([]);
  });
  it("if the final text would still break a rule, the check on it catches it (the function then shows the safe reply)", () => {
    // A number in the kept text of a flagged chat (the stream would have stopped it; checked again all the same).
    const out = youth("Do 3 sets. Nothing changes until you tap Apply.", true);
    expect(replyBreaks(out, { age: 16, eating: true })).toEqual(["eating-numbers"]);
    expect(safeReplacement(replyBreaks(out, { age: 16, eating: true }))).toBe(eatingReply().text);
  });
  it("the coach function checks the rewritten text (safety rules, then moderation) before any of it is sent", () => {
    const src = readFileSync(join(import.meta.dir, "../../../supabase/functions/coach/index.ts"), "utf8");
    const at = (s) => {
      const i = src.indexOf(s);
      expect(i).toBeGreaterThan(-1);
      return i;
    };
    const made = at("const rewritten = changes.length ? replyWithChanges(shown, changes.length) : replyWithNoChanges(shown, plan, suggested, 0, who.age, { eating });");
    const rules = at("const broken = replyBreaks(rewritten, { age: who.age, eating });");
    const moderated = at("else if (!(await replyPiecePasses(rewritten))) replaced = t(\"coach:safety.held\");");
    const passed = at("else ending = rewritten;");
    const sent = at('if (ending) send({ type: "replace", text: ending });');
    // A reply that fails shows no card either.
    expect(src).toContain("if (replaced) changes = [];");
    expect(made < rules && rules < moderated && moderated < passed && passed < sent).toBe(true);
    // Nothing is sent between making the text and checking it, and the plan card waits for the checks too.
    expect(src.slice(made, passed)).not.toContain("send(");
    expect(src.indexOf('send({ type: "plan", changes })')).toBeGreaterThan(passed);
    expect(src).toContain("if (broken.length) replaced = safeReplacement(broken);");
  });
  it("nothing when a change is shown or none was suggested", () => {
    expect(replyWithNoChanges("Try this.", prog, [tooLong], 1, 30)).toBeNull();
    expect(replyWithNoChanges("Try this.", prog, [], 0, 16)).toBeNull();
  });
});
