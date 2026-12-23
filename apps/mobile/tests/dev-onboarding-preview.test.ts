// The onboarding preview (fourcore://dev/onboarding) writes nothing: no settings, no account, nothing on the phone. It
// is opened in signed-in development builds, so a switch on it must never change the member's own Units setting.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const preview = read("src/app/dev/onboarding.tsx");
const steps = read("src/components/onboarding/steps.tsx");
const parts = read("src/components/onboarding/parts.tsx");
const liftsForm = read("src/components/progress/BestLiftsForm.tsx");

/** Anything that saves: settings, the account through packages/api or Supabase, the phone, or the onboarding answers. */
const WRITERS = [/setPrefs/, /@\/lib\/prefs/, /@4core\/api/, /supabase/i, /AsyncStorage/, /SecureStore/, /useOnboarding/, /@\/lib\/onboarding/, /@\/data\//, /useMutation/];
const code = (source: string) => source.replace(/^\s*\/\/.*$/gm, "");

describe("the onboarding preview writes nothing", () => {
  test("the preview imports and calls nothing that saves", () => {
    for (const w of WRITERS) expect(code(preview)).not.toMatch(w);
  });

  test("the steps it shows import nothing that saves, but the app’s Units setting", () => {
    for (const source of [steps, parts, liftsForm]) {
      for (const w of [/@4core\/api/, /supabase/i, /AsyncStorage/, /SecureStore/, /useOnboarding/, /@\/lib\/onboarding/, /@\/data\//, /useMutation/]) {
        expect(code(source)).not.toMatch(w);
      }
    }
    // The best lifts form only reads the units.
    expect(code(liftsForm)).not.toMatch(/setPrefs/);
  });

  test("the only setting the steps write is the units, and not when the preview passes its own", () => {
    const calls = code(steps).match(/setPrefs\(/g) ?? [];
    expect(calls.length).toBe(1);
    expect(code(steps)).toMatch(/localUnits \? localUnits\.set\(change\) : setPrefs\(\{ units: change \}\)/);
    // Both switches go through it.
    expect(code(steps)).toMatch(/saveUnits\(\{ height \}\)/);
    expect(code(steps)).toMatch(/saveUnits\(\{ weight \}\)/);
  });

  test("the preview gives About you its own units", () => {
    expect(code(preview)).toMatch(/<BodyStep[\s\S]*localUnits=\{\{ value: units, set: /);
  });

  test("the preview works out ages from today, not a fixed year", () => {
    expect(code(preview)).not.toMatch(/\b20\d\d\b/);
    expect(code(preview)).toMatch(/new Date\(\)/);
    // 29 February is clamped to the last day of the month in the birthday's own year.
    expect(code(preview)).toMatch(/Math\.min\(ago\.getDate\(\), new Date\(y, m \+ 1, 0\)\.getDate\(\)\)/);
  });
});
