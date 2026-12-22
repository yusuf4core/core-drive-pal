// Fuel with a day selector is a proposal behind FEATURES.fuelPastDay, off until the owner approves it. With the flag off,
// Fuel must be exactly as on main. This pins that:
// - the flag is off;
// - the Fuel tab renders ClassicFuelScreen when it is off, and ClassicFuelScreen's body is byte for byte the body of
//   FuelScreen on main at 7cf6a97 (its SHA-256 below);
// - the log sheets only write to another day with the flag on (logDay in core, tested there), and every shared piece
//   the proposal added an option to keeps its main behaviour when the option is left out.
// If Fuel is changed on purpose before this proposal is decided, update FUEL_ON_MAIN with the new body's hash.
import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { logDay, logSheetNote } from "@4core/core/fuel-past-day";

const root = join(import.meta.dir, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

/** SHA-256 of FuelScreen's body on main (everything between its opening brace and its closing one). */
const FUEL_ON_MAIN = "120b5a3cdae1bc3de4830e00eff95dd0a50eefecf3d07955e30d8806ece03457";

function body(source: string, opening: string): string {
  const i = source.indexOf(opening);
  expect(i).toBeGreaterThanOrEqual(0);
  return source.slice(i + opening.length, source.indexOf("\n}\n", i));
}

describe("Fuel with the day selector flag off", () => {
  test("the flag is off", () => {
    expect(read("src/lib/features.ts")).toMatch(/\n {2}fuelPastDay: false,\n/);
  });

  test("the Fuel tab shows the classic screen when the flag is off", () => {
    const fuel = read("src/app/(tabs)/fuel/index.tsx");
    expect(body(fuel, "export default function FuelScreen() {").split("\n").map((l) => l.trim()).at(-1)).toBe("return FEATURES.fuelPastDay ? <FuelDayScreen /> : <ClassicFuelScreen />;");
  });

  test("the classic screen is Fuel on main, byte for byte", () => {
    const classic = body(read("src/app/(tabs)/fuel/index.tsx"), "function ClassicFuelScreen() {");
    expect(createHash("sha256").update(classic).digest("hex")).toBe(FUEL_ON_MAIN);
  });

  test("log sheets write to today whatever date they are given", () => {
    for (const date of ["2026-12-21", "2026-12-15", "2026-12-23", undefined]) expect(logDay(date, "2026-12-22", false)).toBe("2026-12-22");
  });

  test("+ Log has no note while nothing is picked, which is always so with the flag off", () => {
    expect(logSheetNote(null, "2026-12-22")).toBeNull();
    expect(read("src/lib/fuel-day.ts")).toContain("return FEATURES.fuelPastDay ? stored : null;");
  });

  test("the shared pieces keep main's behaviour when the new options are left out", () => {
    const ring = read("src/components/fuel/Visuals.tsx");
    expect(ring).toContain("const reached = (target > 0 && eaten >= target) || pastDay !== undefined;");
    const row = read("src/components/fuel/FoodRow.tsx");
    expect(row).toContain("readOnly = false");
    const data = read("src/data/fuel.ts");
    expect(data).toContain("age: ageOn(s.profile.date_of_birth, at ? at.getTime() : Date.now()),");
    expect(data).toContain("isTrainingDay(s.plan.programme, at ?? new Date(),");
    expect(data).toContain("logged_on: day ?? localDateKey(),");
    // Today's 4 Cores and the saved daily row are worked out with no day given, as on main.
    expect(data).toMatch(/useTodayCores\(\) \{[^]*?burnBack: settings\.data\?\.burn_back \}, day\);/);
  });
});
