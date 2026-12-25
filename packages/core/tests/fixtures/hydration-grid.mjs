// The grid follow-ups 22 compares the Hydration core over: glasses and 4Core cans, both water units, a rest day and a
// training day. Its output on main (45e1323) is pinned by hash in tests/follow-ups-22.test.mjs.
import { createHash } from "node:crypto";
import { buildCores } from "../../src/cores.ts";
import { liveCores } from "../../src/fuel.ts";
import { JAKE_PROFILE } from "../../src/goals.ts";

export const GLASSES = [[], [250], [250, 500], [2070, 250, 200], [1000, 1000, 330], [237, 237, 237, 237, 237, 237, 237, 237, 237, 237, 237]];
export const CANS = [0, 0.5, 1, 1.5, 2, 3, 4];
const NUTRIENTS = { kcal: 10, protein: 0, carbs: 0, sugar: 0, fat: 0, satFat: 0, fibre: 0, sodium: 0, potassium: 0, caffeine: 0, creatine: 0 };

/** The day's food: `cans` 4Core cans (split over two entries when there are any) and a meal. */
export const foodWith = (cans) => [
  ...(cans > 0 ? [{ id: "c1", date: "2026-12-25", time: "09:00", meal: "breakfast", kind: "4core", name: "4Core", servingLabel: "1 can", qty: cans / 2, nutrients: NUTRIENTS, source: "scan", pts: 0 }, { id: "c2", date: "2026-12-25", time: "12:00", meal: "lunch", kind: "4core", name: "4Core", servingLabel: "1 can", qty: cans / 2, nutrients: NUTRIENTS, source: "scan", pts: 0 }] : []),
  { id: "f1", date: "2026-12-25", time: "13:00", meal: "lunch", kind: "food", name: "Soup", servingLabel: "1 bowl", qty: 1, nutrients: { ...NUTRIENTS, kcal: 300 }, source: "search", pts: 0 },
];

export function hydrationGridHash() {
  const out = [];
  for (const glasses of GLASSES) {
    const waterMl = glasses.reduce((n, ml) => n + ml, 0);
    for (const cans of CANS) {
      for (const liquidUnit of ["ml", "fl-oz"]) {
        for (const trainingDay of [false, true]) {
          out.push(buildCores({ kcal: 300, kcalTarget: 2500, protein: 0, proteinTarget: 150, waterMl, waterTargetMl: 3000, canCount: cans, trainingDay, workoutLoggedToday: false, restDayLogged: false, sessionTime: null, sleepHours: 7, readinessScore: 60, liquidUnit }));
          // hydrationShown (the Hydration percentage as written, added by the fuel and body follow-ups) is display only
          // and is tested on its own in fuel-body-follow-ups.test.mjs; everything that was there on main is still pinned.
          const { hydrationShown: _shown, ...live } = liveCores({ profile: JAKE_PROFILE, age: 30, entries: foodWith(cans), waterMl, trainingDay, workoutLoggedToday: false, liquidUnit });
          out.push(live);
        }
      }
    }
  }
  return createHash("sha256").update(JSON.stringify(out)).digest("hex");
}
