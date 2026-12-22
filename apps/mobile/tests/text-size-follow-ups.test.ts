// Text size follow-ups: the Train Workouts rows never break a label inside a word, and the coach screen follows the
// text size while it is open (the message box's height, and the Back button at large sizes).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { linkRowsStack, linkRowTextWidth } from "../src/lib/label-rows";
import { lineWidth, ringFont } from "../src/lib/ring-label";
import { t } from "../src/lib/i18n";

const read = (path: string) => readFileSync(join(import.meta.dir, "..", path), "utf8");
const train = read("src/app/(tabs)/train/index.tsx");
const coach = read("src/app/coach/index.tsx");

const rows = () => [
  { label: t("screens:tabs.train.startAnEmptyWorkout"), value: null },
  { label: t("screens:tabs.train.trainTogether2"), value: t("screens:tabs.train.withUpTo7Friends") },
  { label: t("screens:tabs.train.logActivity"), value: t("screens:tabs.train.swimPadelYogaAndMore") },
  { label: t("screens:tabs.train.templates"), value: t("screens:tabs.train.saved", { data: 12 }) },
  { label: t("screens:tabs.train.exerciseLibrary"), value: null },
  { label: t("screens:tabs.train.progress"), value: t("screens:tabs.train.muscleMapAndPhotos") },
];

describe("Train > Workouts rows", () => {
  test("on the iPhone SE at the default size, each detail goes under its label (Log activity no longer breaks)", () => {
    const se = linkRowTextWidth(375);
    expect(linkRowsStack(rows(), se, 1)).toBe(true);
    expect(linkRowsStack(rows(), se, 1, true)).toBe(true);
    // Side by side, the label would have had less room than its own last word.
    const detail = lineWidth(t("screens:tabs.train.swimPadelYogaAndMore"), ringFont("caption", false), 13);
    expect(se - 12 - detail).toBeLessThan(lineWidth("activity", ringFont("bodyStrong", false), 16));
  });

  test("on a wide phone at a small size they stay side by side, as before", () => {
    expect(linkRowsStack(rows(), linkRowTextWidth(440), 1)).toBe(false);
    expect(linkRowsStack(rows(), linkRowTextWidth(440), 2)).toBe(true);
  });

  test("stacked, every word of every label fits the row whole, up to the largest size with Bold Text", () => {
    const width = linkRowTextWidth(375);
    for (const r of rows()) {
      for (const word of r.label.split(/\s+/)) expect(lineWidth(word, ringFont("bodyStrong", true), 16 * 2)).toBeLessThanOrEqual(width);
    }
  });

  test("the screen decides once for the card, from the words it shows, and the row draws the result", () => {
    expect(train).toContain("const stackLinks = linkRowsStack(links.map((l) => ({ label: l.label, value: l.detail ?? null })), linkRowTextWidth(windowWidth), fontScale, bold);");
    expect(train).toContain("<LinkRow key={l.label} icon={l.icon} label={l.label} detail={l.detail} stack={stackLinks} onPress={l.onPress} />");
    const row = train.slice(train.indexOf("function LinkRow("));
    expect(row).toContain('<View style={{ flex: 1, minWidth: 0, gap: 2 }}>\n          <Text variant="bodyStrong">{label}</Text>');
  });
});

describe("coach screen at a changed text size", () => {
  test("the message box is a new field for each text size, so its height starts from its words again", () => {
    const composer = coach.slice(coach.indexOf("function Composer("));
    expect(composer).toContain("const { fontScale } = useWindowDimensions();");
    expect(composer).toMatch(/<TextInput\n\s+key=\{fontScale\}/);
    // The words live in the composer's state, so a new field keeps them.
    expect(composer).toContain("value={body}");
  });

  test("from xxLarge the Back button shows its chevron alone (minimalBackButton), so it is never cut to an ellipsis", () => {
    expect(coach).toContain('headerBackButtonDisplayMode: minimalBackButton(fontScale) ? "minimal" : "default"');
  });
});
