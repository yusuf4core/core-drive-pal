import { describe, expect, it } from "bun:test";
import {
  BRAND_FONT_SCRIPTS, needsFallbackFont, allResources, dayLabelName, FALLBACK_LANGUAGE, formatDate, formatNumber, hasKey, interpolate, LANGUAGES, languageResources, monthName, NAMESPACES,
  pickableLanguages, PSEUDO_LANGUAGE, pseudoLocalise, resolveLanguage, translatedLabels, setLanguage, showLanguagePicker, t, translate, translateList, weekdayName,
} from "../src/i18n.ts";
import { RESOURCES } from "../src/language-files.ts";

const leaves = (node, path = []) =>
  typeof node === "string" ? [[path.join("."), node]] : Array.isArray(node) ? [] : Object.entries(node).flatMap(([k, v]) => leaves(v, [...path, k]));

describe("languages", () => {
  it("launches with English (UK) only, so the pickers stay hidden", () => {
    expect(pickableLanguages(false).map((l) => l.code)).toEqual(["en-GB"]);
    expect(showLanguagePicker()).toBe(false);
    expect(pickableLanguages(true).map((l) => l.code)).toEqual(["en-GB", PSEUDO_LANGUAGE]);
  });

  it("has a file for every namespace in every language, and English (UK) is the fallback", () => {
    expect(FALLBACK_LANGUAGE).toBe("en-GB");
    for (const lang of Object.keys(RESOURCES)) expect(Object.keys(RESOURCES[lang]).sort()).toEqual([...NAMESPACES].sort());
    for (const l of LANGUAGES.filter((x) => !x.dev)) expect(RESOURCES[l.code]).toBeDefined();
  });

  it("picks the saved language, then the phone's, then English (UK)", () => {
    expect(resolveLanguage(null, [])).toBe("en-GB");
    expect(resolveLanguage(null, ["fr-FR", "de-DE"])).toBe("en-GB");
    expect(resolveLanguage(null, ["en-US"])).toBe("en-GB");
    expect(resolveLanguage("en-GB", ["fr-FR"])).toBe("en-GB");
    expect(resolveLanguage("xx-YY", ["en-AU"])).toBe("en-GB");
    // The pseudo-language is never picked from the phone, and only saved in a development build.
    expect(resolveLanguage(PSEUDO_LANGUAGE, [])).toBe("en-GB");
    expect(resolveLanguage(PSEUDO_LANGUAGE, [], true)).toBe(PSEUDO_LANGUAGE);
  });
});

describe("translate", () => {
  it("puts names and numbers into whole sentences", () => {
    expect(translate("en-GB", "common:greeting.morningName", { name: "Sam" })).toBe("Good morning, Sam");
    expect(interpolate("Hi {{name}}, {{n}} left", { name: "Sam", n: 0 })).toBe("Hi Sam, 0 left");
    expect(interpolate("Hi {{name}}", {})).toBe("Hi {{name}}");
    expect(interpolate("Hi {{a.b}}", { a: { b: "x" } })).toBe("Hi x");
  });

  it("picks the plural form from the count", () => {
    const plural = leaves(RESOURCES["en-GB"].squad).find(([k]) => k.endsWith("_one"));
    expect(plural).toBeDefined();
    const key = `squad:${plural[0].slice(0, -4)}`;
    expect(translate("en-GB", key, { count: 1 })).toBe(interpolate(plural[1], { count: 1 }));
    expect(translate("en-GB", key, { count: 3 })).not.toBe(translate("en-GB", key, { count: 1 }));
  });

  it("falls back to English (UK), then to the key", () => {
    expect(translate("fr-FR", "common:greeting.morningName", { name: "Sam" })).toBe("Good morning, Sam");
    expect(translate("en-GB", "common:no.such.key")).toBe("no.such.key");
    expect(hasKey("common:greeting.morningName")).toBe(true);
    expect(hasKey("common:no.such.key")).toBe(false);
  });

  it("reads lists of lines", () => {
    expect(translateList("en-GB", "cues:exercises.back-squat.cues").length).toBeGreaterThan(0);
    expect(translateList("en-GB", "cues:no.such")).toEqual([]);
  });

  it("follows the language in use", () => {
    setLanguage(PSEUDO_LANGUAGE);
    expect(t("common:greeting.morningName", { name: "Sam" })).toMatch(/^\[Ĝóóð ɱóŕñíñĝ, Sam/);
    setLanguage("en-GB", (key) => `custom ${key}`);
    expect(t("common:x")).toBe("custom common:x");
    setLanguage("en-GB");
    expect(t("common:greeting.morningName", { name: "Sam" })).toBe("Good morning, Sam");
  });
});

describe("translatedLabels", () => {
  it("reads each label in the language in use", () => {
    const phases = translatedLabels(["base", "peak"], "plan:goalPhases.phases");
    expect({ ...phases }).toEqual({ base: "Base", peak: "Peak" });
    setLanguage(PSEUDO_LANGUAGE);
    expect(phases.base.startsWith("[Ɓáš")).toBe(true);
    setLanguage(FALLBACK_LANGUAGE);
  });
});

describe("pseudo-language", () => {
  it("makes every string about 40% longer, with accents, and keeps the slots", () => {
    const p = pseudoLocalise("Log {{count}} glasses of water today");
    expect(p).toContain("{{count}}");
    expect(p.startsWith("[Ļóĝ")).toBe(true);
    const text = "Your plan starts on Monday";
    expect(pseudoLocalise(text).length / text.length).toBeGreaterThanOrEqual(1.35);
    expect(pseudoLocalise(text).length / text.length).toBeLessThanOrEqual(1.5);
  });

  it("keeps tags for styled words", () => {
    const p = pseudoLocalise("Your place <b>{{place}}</b> of {{size}}");
    expect(p).toContain("<b>{{place}}</b>");
    expect(p.startsWith("[Ýóúŕ")).toBe(true);
  });

  it("is made from English (UK), key for key", () => {
    const en = leaves(languageResources("en-GB").screens).map(([k]) => k);
    const xa = leaves(languageResources(PSEUDO_LANGUAGE).screens).map(([k]) => k);
    expect(xa).toEqual(en);
    expect(Object.keys(allResources(false))).toEqual(["en-GB"]);
  });
});

describe("dates and numbers", () => {
  it("formats in the locale of the language in use", () => {
    setLanguage("en-GB");
    expect(formatNumber(12345)).toBe("12,345");
    expect(formatDate(Date.UTC(2026, 11, 3, 12), { day: "numeric", month: "short", timeZone: "UTC" })).toBe("3 Dec");
    expect([1, 2, 7].map((d) => weekdayName(d))).toEqual(["Monday", "Tuesday", "Sunday"]);
    expect(weekdayName(3, "short")).toBe("Wed");
    expect(monthName(12, "short")).toBe("Dec");
    expect(dayLabelName("Thu")).toBe("Thu");
    expect(dayLabelName("Thu", "long")).toBe("Thursday");
    expect(dayLabelName("Day 1")).toBe("Day 1");
  });
});

describe("fonts", () => {
  it("knows which languages Saira and Geist can draw", () => {
    expect(BRAND_FONT_SCRIPTS).toEqual(["latin"]);
    expect(needsFallbackFont("en-GB")).toBe(false);
    for (const l of LANGUAGES) expect(l.script).toBeDefined();
  });
});

describe("saved text", () => {
  it("shows a saved engine name in the language in use, from English or the pseudo-language", async () => {
    const { currentSavedText, savedTextKey, setLanguage, pseudoLocalise, PSEUDO_LANGUAGE, FALLBACK_LANGUAGE } = await import("../src/i18n.ts");
    expect(savedTextKey("Fight camp rounds")).toMatch(/^plan:/);
    setLanguage(PSEUDO_LANGUAGE);
    try {
      for (const name of ["Power", "Boxing class", "Fight camp rounds"]) expect(currentSavedText(name)).toBe(pseudoLocalise(name));
    } finally {
      setLanguage(FALLBACK_LANGUAGE);
    }
    expect(currentSavedText(pseudoLocalise("Power"))).toBe("Power");
  });

  it("keeps the member's own words as they are", async () => {
    const { currentSavedText } = await import("../src/i18n.ts");
    expect(currentSavedText("Tuesday with Sam")).toBe("Tuesday with Sam");
    expect(currentSavedText("")).toBe("");
  });
});
