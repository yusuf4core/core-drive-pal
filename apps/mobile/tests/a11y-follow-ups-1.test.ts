// Accessibility follow-ups 1. These pin the source: the role a control is given and where each label comes from.
// They do not run VoiceOver, which still needs a pass on a phone.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const src = resolve(import.meta.dir, "../src");
const read = (path: string) => readFileSync(join(src, path), "utf8");
const screens = JSON.parse(readFileSync(resolve(import.meta.dir, "../../../packages/core/languages/en-GB/screens.json"), "utf8"));

function files(path: string): string[] {
  const full = join(src, path);
  if (statSync(full).isFile()) return /\.tsx?$/.test(path) ? [path] : [];
  return readdirSync(full).flatMap((n) => files(join(path, n)));
}

describe("roles iOS can read", () => {
  const roles = read("ui/roles.ts");

  test("on iOS a tick is a toggle, a choice a selected button, and a tab row a tab bar", () => {
    expect(roles).toContain('accessibilityRole: ios ? "switch" : "checkbox", accessibilityState: { ...state, checked }');
    expect(roles).toContain('? { accessibilityRole: "button", accessibilityState: { ...state, selected } }');
    expect(roles).toContain('export const TAB_LIST_ROLE: AccessibilityRole = ios ? "tabbar" : "tablist";');
    expect(roles).toContain('return { accessibilityRole: ios ? "button" : "tab", accessibilityState: { selected } };');
  });

  test("the shared segmented control gives every use its row role and each segment its state", () => {
    const seg = read("ui/SegmentedControl.tsx");
    expect(seg).toContain('accessibilityRole={choice ? "radiogroup" : TAB_LIST_ROLE}');
    expect(seg).toContain("{...(choice ? radioRole(selected) : tabRole(selected))}");
  });

  test("the logger's Focus view and List view are a tab row", () => {
    const logger = read("app/logger/index.tsx");
    expect(logger).toContain("<View accessibilityRole={TAB_LIST_ROLE}");
    expect(logger).toContain("{...tabRole(w.view === v)}");
  });

  test("ticks and single choices go through the shared roles", () => {
    expect(read("app/logger/index.tsx")).toContain("{...checkboxRole(s.done)}");
    expect(read("app/log/confirm.tsx")).toContain("{...checkboxRole(on)}");
    expect(read("app/squad/group/new.tsx")).toContain("{...radioRole(selected)}");
    expect(read("app/music/apps.tsx")).toContain("{...radioRole(on, { disabled: !here, busy: busy === a.id })}");
    const parts = read("components/onboarding/parts.tsx");
    expect(parts.match(/\{\.\.\.radioRole\(selected\)\}/g)?.length).toBe(3);
    expect(parts).toContain("{...checkboxRole(checked)}");
  });

  test("no screen sets a checkbox, radio or tab role itself", () => {
    const bad = files(".").filter((f) => f !== "ui/roles.ts" && /accessibilityRole=(\{[^}]*)?"(checkbox|radio|tab|tablist)"/.test(read(f)));
    expect(bad).toEqual([]);
  });
});

describe("the toast over a sheet", () => {
  test("a sheet or modal holds a copy of the toast that VoiceOver can reach, and Undo works from it", () => {
    const toast = read("ui/Toast.tsx");
    expect(toast).toContain("export function ToastInSheet()");
    expect(toast).toContain('pointerEvents="none"');
    expect(toast).toContain("onAccessibilityTap={act}");
    expect(toast).toContain("accessibilityLabel={toast.action.label}");
  });

  test("the root stack adds it to every presented screen", () => {
    const layout = read("app/_layout.tsx");
    expect(layout).toContain("options.presentation && PRESENTED.has(options.presentation) ? <ToastInSheet /> : null");
    for (const p of ["modal", "fullScreenModal", "formSheet", "pageSheet"]) expect(layout).toContain(`"${p}"`);
  });
});

describe("labels", () => {
  test("Train's week rows say the day once", () => {
    const train = read("app/(tabs)/train/index.tsx");
    expect(train).toContain('const spokenStatus = item.status === "done" || item.status === "today" || item.status === "missed" ? status : null;');
    expect(train).toContain("accessibilityLabel={spoken}");
    expect(screens.tabs.train.weekRow).toBe("{{day}}: {{title}}, {{detail}}.");
    expect(screens.tabs.train.weekRowStatus).toBe("{{day}}: {{title}}, {{detail}}. {{status}}.");
  });

  test("item counts are plurals: never “1 items”", () => {
    expect(screens.log.index.copyYesterdaySItems_one).toContain("{{count}} item,");
    expect(screens.log.index.copyYesterdaySItems_other).toContain("{{count}} items,");
    expect(screens.log.food.items_one).toContain("{{count}} item,");
    expect(screens.log.food.items_other).toContain("{{count}} items,");
    expect(read("app/log/index.tsx")).toContain("count: s.entries.length");
    expect(read("app/log/food.tsx")).toContain("count: m.items.length");
  });

  test("Edit daily targets opens a sheet, so it is a button", () => {
    expect(read("app/(tabs)/fuel/index.tsx")).toContain('router.push("/targets")} accessibilityRole="button"');
  });

  test("Add water is a heading on the + Log sheet", () => {
    expect(read("app/log/index.tsx")).toContain('<Text variant="bodyStrong" accessibilityRole="header">{t("screens:log.index.addWater")}</Text>');
  });
});

describe("said once, in order", () => {
  const hidden = 'accessibilityElementsHidden importantForAccessibility="no-hide-descendants"';

  test("a text field's visible label is not read again before the field, which says its name", () => {
    expect(read("ui/TextField.tsx")).toContain(`<Text variant="label" ${hidden}>{label}</Text>`);
  });

  test("the logger's weight and reps labels and the food sheet's macro headings and units are in the fields' names", () => {
    expect(read("app/logger/index.tsx")).toContain(`<Text variant="caption" tone="muted" ${hidden}>{label}</Text>`);
    const draft = read("components/fuel/DraftEditor.tsx");
    expect(draft).toContain(`adjustsFontSizeToFit ${hidden}>{m.label}</Text>`);
    expect(draft).toContain(`tone="muted" ${hidden}>{suffix}</Text>`);
  });

  test("the finish screen reads each stat as a pair, the title as a heading, and the core line once", () => {
    const logger = read("app/logger/index.tsx");
    expect(logger).toContain('<View accessible accessibilityLabel={spoken ?? tx("screens:logger.index.statSpoken", { label, value })}');
    expect(logger).toContain('<Text variant="display" accessibilityRole="header" style={{ color: DARK.text }}>{tx("screens:logger.index.done2"');
    expect(logger).toContain(`<Text variant="label" ${hidden} style={{ color: credit.closes ? DARK.accent : DARK.text }}>{line.title}</Text>`);
    expect(screens.logger.index.statSpoken).toBe("{{label}}: {{value}}");
  });

  test("the session preview reads each set with its target", () => {
    expect(read("app/session/[dayId].tsx")).toContain('accessible accessibilityLabel={tx("screens:session.dayId.setRow", { n: n + 1, target })}');
    expect(screens.session.dayId.setRow).toBe("Set {{n}}: {{target}}");
  });

  test("a league row that opens nothing is text, not a dimmed button", () => {
    const league = read("components/squad/LeagueTab.tsx");
    expect(league).toContain('accessibilityRole={open ? "button" : "text"}');
    expect(league).not.toContain("disabled={!open}");
  });
});
