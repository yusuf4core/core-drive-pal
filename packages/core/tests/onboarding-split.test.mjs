// Does “How to split your week” change the plan? For every answer set in the grid (and the same sets at 16), each
// split the member could pick is compared with Recommended for me. Only the saved answer and the starting value for
// Train settings (preferences.split) differ: the week, the sessions, the engine and the targets never do, because the
// plan engine picks its own split. The same counts hold on main (run this file on 5aa1268 to see).
import { describe, expect, it } from "bun:test";
import { buildOnboardingResult } from "../src/onboarding-flow.ts";
import { availableSplits } from "../src/training-plan.ts";
import { gridAnswers, GRID_START, GRID_TODAY } from "./onboarding-plan-grid.mjs";

const build = (a) => buildOnboardingResult(a, GRID_TODAY, { startDate: GRID_START });
/** Everything a member trains from, leaving out the split as saved. */
const trained = (r) => (r ? JSON.stringify({ ...r, preferences: { ...r.preferences, split: null }, answers: { ...r.answers, split: null } }) : "none");

describe("the split choice and the plan", () => {
  it("never changes the week, the sessions or the targets, for any answer set or split", () => {
    let compared = 0;
    let changedPlan = 0;
    let changedPreferences = 0;
    for (const year of [null, "2010"]) {
      for (const a of gridAnswers(year)) {
        const auto = build({ ...a, split: "auto" });
        for (const s of availableSplits(a.trainingDays)) {
          if (s.id === "auto") continue;
          const picked = build({ ...a, split: s.id });
          compared++;
          if (trained(picked) !== trained(auto)) changedPlan++;
          if (picked && auto && picked.preferences.split !== auto.preferences.split) changedPreferences++;
        }
      }
    }
    // 2,520 answer sets, each with every split its days allow: 7,834 pairs, the same on main.
    expect(compared).toBe(7834);
    expect(changedPlan).toBe(0);
    // What it does change, every time: the split Train settings starts on.
    expect(changedPreferences).toBe(7834);
  }, 120_000);
});
