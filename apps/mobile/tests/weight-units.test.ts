// A weight reaches a member in their own unit. Sentences never write kg or lb beside a weight: they take the whole
// figure as one slot ("{{weight}}"), made by the unit formatters in packages/core/src/units.ts (formatWeight,
// weightWithUnit, liftWeightValue), and the unit word itself lives only in their own keys, common:units.kg and lb.
// So a sentence with "{{value}} kg" in it, or code that writes `${kg} kg`, cannot come back.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const LANGUAGES = join(root, "../../packages/core/languages/en-GB");
const UNIT = String.raw`(?:kg|kgs|lb|lbs)`;
/** A {{slot}} with a weight unit written straight after it, or straight before it. */
const BESIDE_SLOT = new RegExp(String.raw`\{\{[^}]+\}\}\s*${UNIT}\b|\b${UNIT}\s*\{\{`);
/** Code that writes a unit after a number it puts in: `${kg} kg`. */
const BESIDE_VALUE = new RegExp(String.raw`\$\{[^}]+\}\s?${UNIT}\b`);

/**
 * The only keys allowed a unit beside a slot, each with why. Units' own keys; keys already picked by unit (the other
 * unit has its own key); and the progression hints, which need a rule about pound steps first (their own PR).
 */
const ALLOWED_KEYS: Record<string, string> = {
  "common:units.kg": "the formatter's own key",
  "common:units.lb": "the formatter's own key",
  "share:shareCards.lb": "pounds only: prInUnit picks it for a member on pounds",
  "squad:squad.kg": "kilos only: postStats uses formatTonnage for a member on pounds",
  "plan:onboardingFlow.enterAWeightFromTo": "kilos only: onboarding picks enterAWeightFromToLb for pounds",
  "plan:onboardingFlow.enterAWeightFromToLb": "pounds only: its pair for kilos is enterAWeightFromTo",
  "plan:programmes.hitAllRepsAtRpe": "progression hint: waits for a pound-step rule (follow-up PR)",
  "plan:programmes.readyToProgressAddKg": "progression hint: waits for a pound-step rule (follow-up PR)",
  "train:workoutSession.upKgAfterRepsOn": "progression hint: waits for a pound-step rule (follow-up PR)",
  "train:workoutSession.lessHelpKgOffAfter": "progression hint: waits for a pound-step rule (follow-up PR)",
};

/** Code allowed to write a unit after a value: the words sent to the AI model, which always works in kg. */
const ALLOWED_FILES = new Set(["packages/core/src/coach-prompt.ts"]);

function strings(value: unknown, path: string, out: Array<{ key: string; text: string }>) {
  if (typeof value === "string") out.push({ key: path, text: value });
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) strings(v, path.includes(":") ? `${path}.${k}` : `${path}:${k}`, out);
}

function languageStrings() {
  const out: Array<{ key: string; text: string }> = [];
  for (const file of readdirSync(LANGUAGES).filter((f) => f.endsWith(".json"))) strings(JSON.parse(readFileSync(join(LANGUAGES, file), "utf8")), file.replace(/\.json$/, ""), out);
  return out;
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

describe("weights in the member's unit", () => {
  const all = languageStrings();

  test("finds the language files", () => expect(all.length).toBeGreaterThan(1000));

  test("no sentence writes kg or lb beside a weight slot", () => {
    const found = all.filter((s) => BESIDE_SLOT.test(s.text) && !(s.key in ALLOWED_KEYS)).map((s) => `${s.key}: ${s.text}`);
    expect(found).toEqual([]);
  });

  test("every allowed key still exists and still needs to be allowed", () => {
    const byKey = new Map(all.map((s) => [s.key, s.text]));
    for (const key of Object.keys(ALLOWED_KEYS)) {
      expect([key, byKey.has(key)]).toEqual([key, true]);
      expect([key, BESIDE_SLOT.test(byKey.get(key) ?? "")]).toEqual([key, true]);
    }
  });

  test("no app or core code writes kg or lb after a value it puts in", () => {
    const sources = [...files(join(root, "src")), ...files(join(root, "../../packages/core/src"))];
    expect(sources.length).toBeGreaterThan(100);
    const found: string[] = [];
    for (const full of sources) {
      const rel = full.slice(full.indexOf(full.includes("/apps/mobile/") ? "src/" : "packages/core/"));
      if (ALLOWED_FILES.has(rel) || rel.startsWith("src/app/dev/")) continue;
      readFileSync(full, "utf8").split("\n").forEach((line, i) => {
        if (/^\s*(\/\/|\*)/.test(line)) return;
        if (BESIDE_VALUE.test(line)) found.push(`${rel}:${i + 1}  ${line.trim().slice(0, 120)}`);
      });
    }
    expect(found).toEqual([]);
  });

  test("the check-in answer saves the kilo words; only the screen gets the member's unit", () => {
    // plan_checkins.reason is read by the coach beside body lines in kilos (checkInToShowAndSave in core).
    const body = readFileSync(join(root, "src/data/body.ts"), "utf8");
    expect(body).toContain("checkInToShowAndSave(");
    expect(body).toContain("answerNutritionCheckIn(db, saved, decision, today)");
    expect(body).not.toMatch(/answerNutritionCheckIn\(db, checkIn\b/);
  });

  test("the guards catch what they are for", () => {
    expect(BESIDE_SLOT.test("e1RM {{kg}} kg")).toBe(true);
    expect(BESIDE_SLOT.test("down {{kg}}kg a week")).toBe(true);
    expect(BESIDE_SLOT.test("{{weight}} lb")).toBe(true);
    expect(BESIDE_SLOT.test("down {{weight}} a week")).toBe(false);
    expect(BESIDE_SLOT.test("Log {{unit}} and reps")).toBe(false);
    expect(BESIDE_VALUE.test("`${most.weightKg} kg`")).toBe(true);
    expect(BESIDE_VALUE.test("`${value} ${unit}`")).toBe(false);
  });
});
