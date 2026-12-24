// “HRV” means nothing to a first-time member. Wherever a member-facing line says it, the line spells it out first:
// “heart rate variability (HRV)”. The glossary’s own HRV entry explains the term in its definition.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { t } from "../src/i18n.ts";

const dir = new URL("../languages/en-GB/", import.meta.url);
/** Every string in the English language files, with its key. */
const strings = () => {
  const out = [];
  const walk = (node, key) => {
    if (typeof node === "string") out.push([key, node]);
    else if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) walk(v, key ? `${key}.${k}` : k);
  };
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) walk(JSON.parse(readFileSync(new URL(file, dir), "utf8")), file.replace(/\.json$/, ":"));
  return out;
};

describe("HRV in plain words", () => {
  test("no line says HRV without spelling it out first", () => {
    const bare = strings().filter(([, s]) => /\bHRV\b/.test(s) && !/^[\s\S]*?heart rate variability \(HRV\)/i.test(s.slice(0, s.search(/\bHRV\b/) + 4)));
    expect(bare).toEqual([]);
  });

  test("the Health Connect screen and the readiness entry say it in full", () => {
    expect(t("screens:settings.healthConnect.recovery")).toBe("Resting heart rate and heart rate variability (HRV)");
    expect(t("common:glossary.a0To100Daily")).toContain("heart rate variability (HRV)");
  });
});
