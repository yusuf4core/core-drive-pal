// Text size follow-ups: the Train Workouts rows never break a label inside a word, and the coach screen follows the
// text size while it is open (the message box's height, and the Back button at large sizes).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { linkRowsStack, linkRowTextWidth } from "../src/lib/label-rows";
import { lineWidth, ringFont } from "../src/lib/ring-label";
import { t } from "../src/lib/i18n";
import { space } from "../src/ui/tokens";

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

/**
 * The room the Train screen really gives a link row's text, read from the screen as drawn: Screen's side padding, the
 * Workouts card's padding, the row's padding, the icon and chevron sizes and the gaps either side of the text. Each is
 * read from the source, so changing any of them without linkRowTextWidth fails here.
 */
function trainLinkRowRoom(sources: { screen: string; train: string }, windowWidth: number): number {
  const token = (name: string) => {
    const value = (space as Record<string, number>)[name];
    if (value === undefined) throw new Error(`unknown space token ${name}`);
    return value;
  };
  const one = (source: string, pattern: RegExp, what: string) => {
    const found = source.match(pattern);
    if (!found?.[1]) throw new Error(`could not read ${what}`);
    return found[1];
  };
  // The Train tab is one list with Screen's padding on its own content (Screen scroll={false}).
  const screenSide = token(one(sources.train, /contentContainerStyle=\{\{ paddingHorizontal: space\.(\w+)/, "the Train list's side padding"));
  const card = sources.train.slice(sources.train.indexOf("{t(\"screens:tabs.train.workouts\")}") - 400, sources.train.indexOf("{t(\"screens:tabs.train.workouts\")}"));
  const cardPadding = token(one(card, /<Card style=\{\{[^}]*padding: space\.(\w+) \}\}>\s*<Text variant="heading"[^>]*>$/, "the Workouts card's padding"));
  const row = sources.train.slice(sources.train.indexOf("function LinkRow("));
  const rowStyle = one(row, /style=\{\(\{ pressed \}\) => \(\{([^}]*)\}\)\}/, "the link row's style");
  const rowGap = token(one(rowStyle, /gap: space\.(\w+)/, "the row's gap"));
  const rowPadding = token(one(rowStyle, /padding: space\.(\w+)/, "the row's padding"));
  const chevron = Number(one(row, /<ChevronRight size=\{(\d+)\}/, "the chevron's size"));
  const links = sources.train.slice(sources.train.indexOf("const links: {"), sources.train.indexOf("const stackLinks"));
  const icons = [...links.matchAll(/icon: <\w+ size=\{(\d+)\}/g)].map((m) => Number(m[1]));
  if (!icons.length || icons.some((s) => s !== icons[0])) throw new Error(`the link icons are not one size: ${icons.join(", ")}`);
  return windowWidth - 2 * screenSide - 2 * cardPadding - 2 * rowPadding - icons[0]! - chevron - 2 * rowGap;
}

describe("linkRowTextWidth follows the Train screen", () => {
  const sources = { screen: read("src/ui/Screen.tsx"), train };

  test("it is the room the screen's own padding, sizes and gaps leave, at every phone width", () => {
    for (const w of [320, 375, 393, 430, 440, 1024]) expect(linkRowTextWidth(w)).toBe(trainLinkRowRoom(sources, w));
  });

  test("a change to the screen's padding fails it", () => {
    const wider = { ...sources, train: train.replace('<Card style={{ gap: space.xs, padding: space.lg }}>\n              <Text variant="heading"', '<Card style={{ gap: space.xs, padding: space.xl }}>\n              <Text variant="heading"') };
    expect(wider.train).not.toBe(train);
    expect(trainLinkRowRoom(wider, 375)).not.toBe(linkRowTextWidth(375));
    const screen = { ...sources, train: train.replace("contentContainerStyle={{ paddingHorizontal: space.lg,", "contentContainerStyle={{ paddingHorizontal: space.xl,") };
    expect(screen.train).not.toBe(train);
    expect(trainLinkRowRoom(screen, 375)).not.toBe(linkRowTextWidth(375));
    const chevron = { ...sources, train: train.replace(/(function LinkRow\([\s\S]*?<ChevronRight size=\{)18/, "$124") };
    expect(trainLinkRowRoom(chevron, 375)).not.toBe(linkRowTextWidth(375));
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
