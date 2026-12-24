// The onboarding preview (fourcore://dev/onboarding) writes nothing: no settings, no account, nothing on the phone. It
// is opened in signed-in development builds, so a switch on it must never change the member's own Units setting.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const preview = read("src/app/dev/onboarding.tsx");
const steps = read("src/components/onboarding/question-steps.tsx");
const appUnits = read("src/components/onboarding/app-units.ts");
const parts = read("src/components/onboarding/parts.tsx");
const liftsForm = read("src/components/progress/BestLiftsForm.tsx");

/** Anything that saves: settings, the account through packages/api or Supabase, the phone, or the onboarding answers. */
const WRITERS = [/setPrefs/, /@\/lib\/prefs/, /@4core\/api/, /supabase/i, /AsyncStorage/, /SecureStore/, /useOnboarding/, /@\/lib\/onboarding/, /@\/data\//, /useMutation/];
const code = (source: string) => source.replace(/^\s*\/\/.*$/gm, "");

describe("the onboarding preview writes nothing", () => {
  test("the preview imports and calls nothing that saves", () => {
    for (const w of WRITERS) expect(code(preview)).not.toMatch(w);
  });

  test("the steps it shows import nothing that saves, not even the Units setting", () => {
    for (const source of [steps, parts]) {
      for (const w of WRITERS) expect(code(source)).not.toMatch(w);
    }
    // The best lifts form only reads the units (useUnits).
    for (const w of WRITERS.filter((w) => w.source !== "@\\/lib\\/prefs")) expect(code(liftsForm)).not.toMatch(w);
    // The preview draws them from their own file, never from steps.tsx (which also holds the account steps).
    expect(code(preview)).toMatch(/from "@\/components\/onboarding\/question-steps"/);
    expect(code(preview)).not.toMatch(/onboarding\/steps"/);
  });

  test("the units switches write only through the units they are given", () => {
    expect(code(steps)).toMatch(/const saveUnits = \(change: [^)]*\) => unitsControl\.set\(change\);/);
    // Both switches go through it.
    expect(code(steps)).toMatch(/saveUnits\(\{ height \}\)/);
    expect(code(steps)).toMatch(/saveUnits\(\{ weight \}\)/);
    // Onboarding and Plan answers give the app's own units, the one place they are written.
    expect((code(appUnits).match(/setPrefs\(/g) ?? []).length).toBe(1);
    expect(code(appUnits)).toMatch(/setPrefs\(\{ units: change \}\)/);
  });

  test("the preview gives About you its own units", () => {
    expect(code(preview)).toMatch(/<BodyStep[\s\S]*units=\{\{ value: units, set: /);
  });

  test("the preview works out ages from today, not a fixed year", () => {
    expect(code(preview)).not.toMatch(/\b20\d\d\b/);
    expect(code(preview)).toMatch(/new Date\(\)/);
    // 29 February is clamped to the last day of the month in the birthday's own year.
    expect(code(preview)).toMatch(/Math\.min\(ago\.getDate\(\), new Date\(y, m \+ 1, 0\)\.getDate\(\)\)/);
  });
});
