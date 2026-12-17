// Member-facing text lives in the language files (packages/core/languages), never in code. This fails on new
// hard-coded text in the app, core or api. Fix it with t("namespace:key") and a key in en-GB, or, if it is not
// copy (a code, a product name, demo data), add it to hard-coded-text.allow.ts with the reason.
import { describe, expect, test } from "bun:test";
import { ALLOWED_DIRS, ALLOWED_FILES, ALLOWED_PATTERNS, ALLOWED_TEXT } from "./hard-coded-text.allow";
import { findAll, findInSource, type Finding } from "./hard-coded-text";

const allowed = (f: Finding) =>
  f.file in ALLOWED_FILES || ALLOWED_PATTERNS.some((a) => a.pattern.test(f.text)) || ALLOWED_DIRS.some((d) => f.file.startsWith(d)) || ALLOWED_TEXT.some((a) => a.file === f.file && f.text.startsWith(a.text));

describe("hard-coded text", () => {
  test("finds text where it shows, and leaves code alone", () => {
    const found = (src: string, file = "x.tsx") => findInSource(file, src).map((f) => f.text);
    expect(found(`const a = <Text>Log water</Text>;`)).toEqual(["Log water"]);
    expect(found(`const a = <Button label="Save" />;`)).toEqual(["Save"]);
    expect(found(`toast("That didn’t save.");`)).toEqual(["That didn’t save."]);
    expect(found(`const a = { title: "Your week" };`)).toEqual(["Your week"]);
    expect(found(`const a = n === 1 ? "1 day" : "Days";`)).toEqual(["1 day"]);
    expect(found(`const q = ["Poor", "Fair", "Good"];`)).toEqual(["Poor, Fair, Good"]);
    expect(found(`const a = <Text>{t("screens:today.title")}</Text>;`)).toEqual([]);
    expect(found(`import x from "Some Module"; type T = "Full body" | "Upper";`)).toEqual([]);
    expect(found(`router.push("/log/water"); const a = <View testID="Main view" style={{ fontFamily: "Saira_700Bold" }} />;`)).toEqual([]);
    expect(found(`const day = { name: "Back squat", sets: 3, reps: "5" };`)).toEqual([]);
  });

  test("none outside the allowed list", () => {
    const found = findAll().filter((f) => !allowed(f));
    expect(found.map((f) => `${f.file}:${f.line}  ${f.text}`)).toEqual([]);
  });

  test("every allowed entry is still needed", () => {
    const all = findAll();
    const stale = [
      ...Object.keys(ALLOWED_FILES).filter((file) => !all.some((f) => f.file === file)),
      ...ALLOWED_TEXT.filter((a) => !all.some((f) => f.file === a.file && f.text.startsWith(a.text))).map((a) => `${a.file}: ${a.text}`),
    ];
    expect(stale).toEqual([]);
  });
});
