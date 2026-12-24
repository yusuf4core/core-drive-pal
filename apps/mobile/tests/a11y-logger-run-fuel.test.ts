// Accessibility fix PR 2 of 5 (docs/ux-audit.md): the workout logger, the GPS run screens and Fuel. Source scans,
// one per finding, so a later change cannot quietly undo the fix. Which words go with which action is decided in core
// (set-row-labels.ts, meal-menu.ts, member-error.ts, run-figures.ts, each with its own tests); these check that each
// control here passes its own words to its own action.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { RUN_KIND_TEXT, runKindsFitOneRow } from "../src/lib/label-rows";
import { lineWidth, ringFont } from "../src/lib/ring-label";
import { BOLDER_FONT } from "@4core/core/display";
import { type as typeScale } from "../src/ui/tokens";
import { space, touch } from "../src/ui/tokens";

const root = join(import.meta.dir, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const logger = read("src/app/logger/index.tsx");
const run = read("src/app/run/index.tsx");
const fuel = read("src/app/(tabs)/fuel/index.tsx");

/** The JSX element that starts at the `<` before `at`, up to its closing tag (or `/>`). */
function elementAt(src: string, at: number): string {
  const open = src.lastIndexOf("<", at);
  const name = /^<([\w.]+)/.exec(src.slice(open))?.[1] ?? "";
  const tag = new RegExp(`<${name}[\\s>]|</${name}>|/>`, "g");
  tag.lastIndex = open;
  let depth = 0;
  for (let m = tag.exec(src); m; m = tag.exec(src)) {
    if (m[0] === "/>") {
      if (depth === 1 && !src.slice(open, m.index).includes(">")) return src.slice(open, m.index + 2);
      continue;
    }
    depth += m[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return src.slice(open, m.index + m[0].length);
  }
  return src.slice(open);
}

/** The single-line value of a JSX prop (`name={...}`) on an element, braces balanced. */
function prop(el: string, name: string): string {
  const start = el.indexOf(`${name}={`);
  expect(start).toBeGreaterThan(-1);
  let depth = 0;
  for (let i = start + name.length + 1; i < el.length; i++) {
    if (el[i] === "{") depth++;
    else if (el[i] === "}" && --depth === 0) return el.slice(start + name.length + 2, i);
  }
  return el.slice(start);
}

/** Works out a style number written with the design tokens, such as `36 + 2 * space.sm`. */
function points(expr: string): number {
  const plain = expr.replace(/space\.(\w+)/g, (_, k: keyof typeof space) => String(space[k])).replace(/\btouch\b/g, String(touch));
  expect(plain).toMatch(/^[\d\s+*()-]+$/);
  return Function(`return (${plain});`)() as number;
}

/** The source of a top-level function, from its declaration to the next one. */
function fn(src: string, name: string): string {
  const start = src.indexOf(`function ${name}(`);
  expect(start).toBeGreaterThan(-1);
  const next = src.indexOf("\nfunction ", start + 1);
  return src.slice(start, next < 0 ? undefined : next);
}

function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((n) => files(join(path, n)));
}

describe("A-022: the set row's Start and tick can be reached on their own", () => {
  const row = fn(logger, "SetRow");
  const opener = elementAt(row, row.indexOf('accessibilityHint={tx("screens:logger.index.opensTheSetLongPress")}'));

  test("the row's own button holds only the text, not Start or the tick", () => {
    expect(opener.startsWith("<Pressable")).toBe(true);
    expect(opener).not.toContain('accessibilityRole="checkbox"');
    expect(opener).not.toContain("startSet(");
  });

  test("the tick and Start name their set and exercise", () => {
    expect(row).toContain("accessibilityLabel={tickLabel(e, index, s.done)}");
    expect(row).toContain("accessibilityLabel={startLabel(e, index)}");
  });

  test("focus after a rest still lands on the row's own button", () => {
    expect(opener).toContain("setRows.set(s.id, node)");
  });

  test("the row and its own button are never under 48 pt, and the tick's reach stays inside the row", () => {
    const min = /const SET_ROW_MIN = ([^;]+);/.exec(logger)?.[1] ?? "0";
    expect(points(min)).toBe(52);
    expect(points(min)).toBeGreaterThanOrEqual(touch);
    // The button carries the height and fills the row, so the row is at least as tall as the button.
    const style = prop(opener, "style");
    expect(style).toContain("minHeight: SET_ROW_MIN");
    expect(style).toContain('alignSelf: "stretch"');
    const outer = row.slice(row.indexOf("<View style={{ flexDirection: \"row\""), row.indexOf("<Pressable", row.indexOf("<View style={{ flexDirection: \"row\"")));
    expect(outer).not.toMatch(/\b(height|maxHeight):/);
    // The tick, 36 pt with its hitSlop on each side, never reaches into the next row.
    const tickEl = elementAt(row, row.indexOf("accessibilityLabel={tickLabel("));
    const slop = Number(/hitSlop=\{(\d+)\}/.exec(tickEl)?.[1] ?? "99");
    expect(36 + 2 * slop).toBeLessThanOrEqual(points(min));
  });

  test("the tick completes a set that is not done and unticks one that is, through tickPress in core", () => {
    const tickEl = elementAt(row, row.indexOf("accessibilityLabel={tickLabel("));
    expect(prop(tickEl, "onPress")).toBe('() => (tickPress(s.done) === "complete" ? tick(w, s.id) : apply((x) => tickSet(x, s.id, Date.now())))');
    // Ticked or not, through the shared role (ui/roles.ts).
    expect(tickEl).toContain("{...checkboxRole(s.done)}");
  });

  test("Start starts the set, and does nothing else", () => {
    const start = elementAt(row, row.indexOf("accessibilityLabel={startLabel("));
    expect(prop(start, "onPress")).toBe("() => { haptic.tap(); apply((x) => startSet(x, s.id, Date.now())); }");
  });
});

describe("A-024: Finish and the rest chips are full-size targets", () => {
  test("nothing in the logger header or rest bar is 40 pt", () => {
    const finish = elementAt(logger, logger.indexOf('accessibilityLabel={tx("screens:logger.index.finishWorkout")} style'));
    expect(finish).toContain("minHeight: touch");
    expect(fn(logger, "RestBar")).toContain("minHeight: touch");
    expect(fn(logger, "RestBar")).not.toContain("minHeight: 40");
  });

  test("each rest chip takes its own change from core: -15 s takes time off, +15 s adds it", () => {
    const bar = fn(logger, "RestBar");
    expect(bar).toContain("{restChips().map((r) => chip(r.label, r.spoken, () => apply((x) => adjustRest(x, r.deltaSec, Date.now()))))}");
    expect(bar.match(/adjustRest\(/g)).toHaveLength(1);
  });
});

describe("A-011: logger, run and action sheet words come from the language files", () => {
  test("no hard-coded Cancel in any action sheet", () => {
    const offenders = files("src").filter((f) => /\.tsx?$/.test(f) && read(f).includes('"Cancel"'));
    expect(offenders).toEqual([]);
  });

  test("the rest chips and the logger summary", () => {
    for (const word of ['"-15 s"', '"+15 s"', '"Skip"', '"Duration"', '"Sets"', '"Volume"']) expect(logger).not.toContain(word);
  });

  test("the run clock and the cardio summary", () => {
    for (const word of ['"Time"', '"Distance"', '"Climb"', "} m`"]) expect(run).not.toContain(word);
  });
});

describe("A-025 and the run figures' spoken labels", () => {
  const live = fn(run, "Live");

  test("the figures fit the room they have, never cover the controls and never grow with text size", () => {
    // The room is worked out in core from the measured area, never measured around the figures themselves.
    expect(live).toContain("const room = runFiguresRoom({ area: area ?? 0, panelHeight, strip, possibleNotes, notesHidden: giveWay.notesHidden, fontScale });");
    expect(live).toContain("onLayout={(e) => setArea(e.nativeEvent.layout.height)}");
    expect(live).toContain('minHeight: 0, overflow: "hidden", justifyContent: "center", gap: sizes.gap');
    expect(live).toContain("maxFontSizeMultiplier={1}");
    expect(live).not.toMatch(/, (96|80|44)\)\}/);
    // The live screen never scrolls.
    expect(live).not.toContain("ScrollView");
  });

  test("labels are sized in core, never larger than their figure, and not scaled again", () => {
    const label = elementAt(live, live.indexOf("fontSize: sizes.label"));
    expect(label).toContain("maxFontSizeMultiplier={1}");
    expect(label).toContain("lineHeight: sizes.labelLine");
  });

  test("the music panel's words stay small here, and it gives way to its bar before the figures shrink further", () => {
    const panel = elementAt(live, live.indexOf("<MusicPanel"));
    expect(panel).toContain("textCap={1.3}");
    expect(panel).toContain("held={giveWay.barHeld}");
    expect(panel).toContain("onShape={setPanel}");
    // Through runGiveWayWithGuide (route suggestions), which folds the route guide first and then applies runGiveWay.
    expect(live).toContain("setGiveWay((state) => runGiveWayWithGuide({ budget: room, fontScale, state, notesReserve, panel: panelNow, guideHeld: state.guideHeld, guide: guideNow }));");
    expect(live).toContain("<RouteGuide held={giveWay.guideHeld} onShape={setGuide} />");
    // Nothing gives way until an open panel has been measured; closed, its height is forgotten.
    expect(live).toContain("const settled = area !== null && (!music || panel !== null);");
    expect(live).toContain("if (!settled) return;");
    expect(live).toContain("if (!music) setPanel(null);");
    expect(live).toContain("const panelHeight = music ? (panel?.height ?? null) : null;");
    // The room counts what is drawn: the panel's gap, and the together strip as measured, with its gap.
    const panelBox = elementAt(live, live.indexOf("<MusicPanel") - 2);
    expect(panelBox).toContain("<View style={{ marginBottom: RUN_PANEL_GAP }}>");
    const stripBox = elementAt(live, live.indexOf("<TogetherStrip") - 2);
    expect(stripBox).toContain("<View onLayout={(e) => setStrip(e.nativeEvent.layout.height)} style={{ marginBottom: strip > 0 ? RUN_PANEL_GAP : 0 }}>");
    // Every word in the panel takes the cap.
    const player = read("src/components/music/MusicPlayer.tsx");
    for (const part of ["SlimBar", "FullPanel", "Pill"]) {
      const texts = fn(player, part).match(/<Text [^>]*>/g) ?? [];
      expect(texts.length).toBeGreaterThan(0);
      for (const t of texts) expect(t).toMatch(/maxFontSizeMultiplier=\{(cap|cap \?\? 1\.5)\}/);
    }
    // Held, the bar shows; a tap does what musicBarTap says (play and pause stay, or the audio apps open).
    expect(fn(player, "MusicPanel")).toContain("const showFull = !held && (full || active === null);");
    const bar = fn(player, "SlimBar");
    expect(bar).toContain("const tap = musicBarTap({ held, canControl: control });");
    expect(bar).toContain('const onTap = tap === "expand" ? onExpand : tap === "chooseApp" ? () => router.push("/music/apps") : null;');
    // Heard as musicBarA11y says: a button with its hint only when a tap does something.
    expect(bar).toContain("const a11y = musicBarA11y(tap);");
    const pressable = elementAt(bar, bar.indexOf("accessibilityRole="));
    expect(prop(pressable, "accessibilityRole")).toBe("a11y.role");
    expect(prop(pressable, "accessibilityHint")).toBe("a11y.hint");
  });

  test("the status line still says paused or auto-paused after a crash, on one line whatever it says", () => {
    const status = elementAt(live, live.indexOf('accessibilityLiveRegion="polite"'));
    expect(live).toContain("const status = runStatusLine({ status: run.status, words: GPS_STATUS_TEXT[run.status], recovered });");
    // Shown short, with the session's own word first; heard as the same words (runStatusLine in core).
    expect(status).toContain("{status.shown}</Text>");
    expect(prop(status, "accessibilityLabel")).toBe("status.spoken");
    // A wrap would change the header's height at a stop, and with it the figures' area (runFiguresRoom).
    expect(prop(status, "numberOfLines")).toBe("RUN_FIXED.statusLines");
    expect(status).toContain(" adjustsFontSizeToFit ");
    expect(prop(status, "minimumFontScale")).toBe("RUN_FIXED.statusMinScale");
    expect(live).not.toContain('recovered ? tx("screens:run.index.unfinishedSession")');
  });

  test("the notes under the figures are capped, at most 2 lines, planned for, and give way last", () => {
    const notes = elementAt(live, live.indexOf("{notes.map("));
    expect(notes).toContain("maxFontSizeMultiplier={RUN_NOTE.maxScale}");
    expect(notes).toContain("numberOfLines={RUN_NOTE.lines}");
    // Both notes go through the one capped list, nowhere else.
    for (const key of ["screens:run.index.pausedWhileYouReStill", "screens:run.index.n4coreWasClosedDuringThis"]) expect(live.match(new RegExp(key.replace(/\./g, "\\."), "g"))).toHaveLength(1);
    // The notes area is laid out at its reserved height whether a note shows or not, so a stop changes nothing.
    expect(live).toContain("const possibleNotes = recovered ? 2 : 1;");
    expect(live).toContain("const notesReserve = runNotesHeight(possibleNotes, fontScale);");
    expect(live).toContain("const sizes = runFigureSizes(room, fontScale);");
    const area = elementAt(notes, 0);
    expect(area).toContain("marginTop: RUN_NOTE.gap, height: notesReserve - RUN_NOTE.gap, overflow: \"hidden\"");
    expect(live).toContain("{giveWay.notesHidden ? null : (");
    const figures = elementAt(live, live.indexOf("gap: sizes.gap }}>"));
    expect(figures).not.toContain("notes.map");
  });

  test("Finish and Resume labels are capped so the pills keep the side padding", () => {
    expect(fn(run, "Pill")).toMatch(/<Text variant="bodyStrong" maxFontSizeMultiplier=\{1\.5\} numberOfLines=\{1\}/);
  });

  test("Pause, Finish and Resume sit below the figures, outside their area, at 48 pt or more", () => {
    const figures = elementAt(live, live.indexOf("onLayout={(e) => setArea("));
    for (const control of ['tx("screens:run.index.finish2")} icon', 'tx("screens:run.index.resume")} solid', 'accessibilityLabel={tx("screens:run.index.pause")}']) {
      expect(figures).not.toContain(control);
      expect(live.indexOf(control)).toBeGreaterThan(live.indexOf(figures) + figures.length);
    }
    expect(points(/minHeight: (touch \+ 8),/.exec(fn(run, "Pill"))?.[1] ?? "0")).toBeGreaterThanOrEqual(touch);
    const pause = elementAt(live, live.indexOf('accessibilityLabel={tx("screens:run.index.pause")}'));
    expect(pause).toContain("width: RUN_FIXED.controls, height: RUN_FIXED.controls");
    // The row keeps Pause's height when Finish and Resume show, so a pause never changes the figures' area.
    const row = elementAt(live, live.indexOf("{paused ? ("));
    expect(row).toContain("<View style={{ height: RUN_FIXED.controls, flexDirection: \"row\"");
  });

  test("time and pace are timers read in words, never live regions", () => {
    expect(live).toContain('accessibilityRole={timer ? "timer" : "text"}');
    expect(live).toContain("spokenRunTime(sec), true)");
    expect(live).toContain("spokenRunPace(pace, run.unit), true)");
    expect(live).toContain("spokenRunPace(avg, run.unit, true), true)");
    expect(live).not.toContain("`${label}: ${value}`");
  });
});

describe("A-002: switches on the always-dark screens use the immersive mark purple", () => {
  // immersive.accent is too light under the switch's white thumb; accentMark keeps 3:1 (text-contrast.test.ts).
  test("the spoken splits switch on the run screen", () => {
    expect(fn(run, "CuesRow")).toContain("{...switchColours(immersive.accentMark, on)}");
  });

  test("the together strip's switch follows its ground: immersive.accentMark on dark, accentMark on the theme", () => {
    const strip = read("src/components/together/TogetherStrip.tsx");
    expect(strip).toContain("{...switchColours(tone.mark, settings.showWeights)}");
    expect(strip).toContain("mark: immersive.accentMark");
    expect(strip).toContain("mark: c.accentMark");
  });
});

describe("the run start screen: Start is always on screen", () => {
  const start = fn(run, "Start");

  test("scrolled content never runs under the status bar: a plain view the height of the top inset covers it", () => {
    const scrollEnd = start.indexOf("</KeyboardScroll>");
    const cover = elementAt(start, start.indexOf('<View pointerEvents="none"', scrollEnd));
    // After the scroll, so it is drawn over it; before the pinned footer.
    expect(start.indexOf(cover)).toBeGreaterThan(scrollEnd);
    expect(start.indexOf(cover)).toBeLessThan(start.indexOf("onPress={() => void start()}"));
    expect(prop(cover, "style")).toBe("{ position: \"absolute\", top: 0, start: 0, end: 0, height: insets.top, backgroundColor: immersive.bg }");
    expect(cover).toContain("accessibilityElementsHidden");
  });

  test("the content scrolls in the app's scroll view, and Start is pinned below it, outside the scroll", () => {
    const scroll = elementAt(start, start.indexOf("<KeyboardScroll "));
    // The content fills the scroll, so the spacer still pushes the card down when it fits (as before).
    expect(prop(scroll, "contentContainerStyle")).toMatch(/^\{ flexGrow: 1, /);
    // The scroll takes the room left above the footer, inside a column that fills the screen: the footer can never be
    // pushed off the bottom, however tall the content.
    expect(prop(scroll, "style")).toBe("{ flex: 1 }");
    const column = start.slice(start.indexOf("  return (\n") + 11, start.indexOf("<KeyboardScroll ")).trim();
    expect(column).toBe("<View style={{ flex: 1 }}>");
    expect(start).not.toContain("<ScrollView");
    for (const pinned of ["onPress={() => void start()}", 'tx("screens:run.index.openSettings")']) {
      expect(scroll).not.toContain(pinned);
      expect(start.indexOf(pinned)).toBeGreaterThan(start.indexOf(scroll) + scroll.length);
    }
    // Everything else stays in the scroll: the activities, the route entry (route suggestions), the location card,
    // spoken splits and an error.
    // (With route suggestions merged, its entry goes here too, straight after the choices.)
    for (const inside of ["GPS_KINDS.map(", "<SuggestRouteEntry kind={kind} />", "<CuesRow />", "<MapPin", 'accessibilityRole="alert"']) expect(scroll).toContain(inside);
  });

  test("Start keeps its size from core, and its word is capped so it fits inside it", () => {
    const button = elementAt(start, start.indexOf("onPress={() => void start()}"));
    expect(button).toContain("width: RUN_START.button, height: RUN_START.button");
    expect(button).toContain("maxFontSizeMultiplier={RUN_START.labelMaxScale}");
    expect(start).toContain("paddingTop: RUN_START.gap");
  });

  test("the activity choices are one row while every word fits, else wrap as whole names; each a full-size target", () => {
    const choices = elementAt(start, start.indexOf("{GPS_KINDS.map(") - 20);
    expect(choices).toContain('flexWrap: "wrap"');
    expect(choices).toContain("minHeight: touch");
    // Wrapped, a choice keeps its name's width: nothing grows, so a name alone on a row is not a full-width bar.
    expect(choices).toContain("oneRow ? { flex: 1 } : { paddingHorizontal: space.md, paddingVertical: space.xs }");
    expect(choices).not.toContain("flexGrow");
    // The rows start at the start edge (no justifyContent on the wrapping row).
    expect(choices).toContain('<View key={oneRow ? "one-row" : "wrapped"} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>');
    expect(start).toContain("const oneRow = runKindsFitOneRow(GPS_KINDS.map((k) => k.label), windowWidth - 2 * space.xl, space.sm, fontScale, bold);");
  });

  test("on an iPhone SE the choices are one row at the default size, as before, and wrap from the larger sizes", () => {
    const names = ["Run", "Walk", "Ride", "Hike", "Open-water swim"];
    const se = 375 - 2 * space.xl;
    expect(runKindsFitOneRow(names, se, space.sm, 1)).toBe(true);
    expect(runKindsFitOneRow(names, se, space.sm, 1, true)).toBe(true);
    // xxxLarge (1.35) and the accessibility sizes: “water” no longer fits a fifth of the row, so they wrap.
    expect(runKindsFitOneRow(names, se, space.sm, 1.35)).toBe(false);
    expect(runKindsFitOneRow(names, se, space.sm, 3.1, true)).toBe(false);
  });

  test("the names are measured in the style they are drawn in, one weight up with Bold Text, as Text draws it", () => {
    const choices = elementAt(start, start.indexOf("{GPS_KINDS.map(") - 20);
    expect(choices).toContain("<Text variant={RUN_KIND_TEXT}");
    expect(RUN_KIND_TEXT).toBe("bodyStrong");
    expect(ringFont(RUN_KIND_TEXT, false)).toBe(typeScale.bodyStrong.fontFamily);
    // Text steps every weight up once for Bold Text (BOLDER_FONT): the measure takes the same step.
    expect(ringFont(RUN_KIND_TEXT, true)).toBe(BOLDER_FONT[typeScale.bodyStrong.fontFamily]!);
    expect(ringFont(RUN_KIND_TEXT, true)).toBe("Geist_700Bold");
  });

  test("Bold Text reaches the measure: a row where the regular names fit and the bold ones do not", () => {
    const names = ["Run", "Walk", "Ride", "Hike", "Open-water swim"];
    const widest = (bold: boolean) => Math.max(...["Open-", "water", "swim"].map((w) => lineWidth(w, ringFont("bodyStrong", bold), 16)));
    // A column between the two widths of “Open-”.
    const column = (widest(false) + widest(true)) / 2;
    const row = column * 5 + space.sm * 4;
    expect(runKindsFitOneRow(names, row, space.sm, 1, false)).toBe(true);
    expect(runKindsFitOneRow(names, row, space.sm, 1, true)).toBe(false);
  });

  test("the 16 pt names are measured, not the 14 pt label style: a row where label would fit and the names do not", () => {
    const names = ["Run", "Walk", "Ride", "Hike", "Open-water swim"];
    const asLabel = lineWidth("Open-", ringFont("label", false), typeScale.label.fontSize);
    const asDrawn = lineWidth("Open-", ringFont("bodyStrong", false), typeScale.bodyStrong.fontSize);
    expect(asLabel).toBeLessThan(asDrawn);
    const column = (asLabel + asDrawn) / 2;
    expect(runKindsFitOneRow(names, column * 5 + space.sm * 4, space.sm, 1)).toBe(false);
  });

  test("on the SE at the default size, Bold Text keeps the one row: the widest part, bold, fits its column with room", () => {
    const se = 375 - 2 * space.xl;
    const column = (se - space.sm * 4) / 5;
    const bold = Math.max(...["Open-", "water", "swim", "Walk"].map((w) => lineWidth(w, ringFont("bodyStrong", true), 16)));
    // About 52 pt measured (with its safety margins) in a column of about 60.6 pt.
    expect(column).toBeCloseTo(60.6, 1);
    expect(bold).toBeLessThan(column - 8);
    // xLarge (1.12) still one row with Bold; xxLarge (1.24) wraps with or without it.
    expect(runKindsFitOneRow(["Run", "Walk", "Ride", "Hike", "Open-water swim"], se, space.sm, 1.12, true)).toBe(true);
    expect(runKindsFitOneRow(["Run", "Walk", "Ride", "Hike", "Open-water swim"], se, space.sm, 1.24, false)).toBe(false);
  });

  test("the choices' row is a new view when it switches between one row and wrapped, so no old layout sticks", () => {
    expect(start).toContain('key={oneRow ? "one-row" : "wrapped"}');
  });

  test("a change of text size or Bold Text while open returns the scroll to the top, at once", () => {
    expect(start).toContain("<KeyboardScroll ref={scroller}");
    expect(start).toMatch(/scroller\.current\?\.scrollTo\(\{ y: 0, animated: false \}\);\n  \}, \[fontScale, bold\]\);/);
  });
});

describe("A-018 and A-019: the Fuel meal cards", () => {
  test("Add on each meal card is a full-size target, as the audit asks of primary actions", () => {
    const add = elementAt(fuel, fuel.indexOf('accessibilityLabel={t("screens:tabs.fuel.addTo"'));
    expect(add).toContain("minHeight: touch");
    expect(add).not.toContain("minHeight: 44");
  });

  test("Copy from yesterday is a full-size target", () => {
    const copy = elementAt(fuel, fuel.indexOf("onPress={() => copyYesterday(s)}"));
    expect(copy).toContain("minHeight: touch");
  });

  test("the meal heading is a heading with its summary, not a second Add button", () => {
    const heading = elementAt(fuel, fuel.indexOf('accessibilityRole="header"'));
    expect(heading.startsWith("<View")).toBe(true);
    expect(heading).toContain("screens:tabs.fuel.mealHeading");
    expect(heading).not.toContain("onPress");
  });

  test("the meal menu picks by position, not by matching English words", () => {
    expect(fuel).not.toMatch(/options\[i\] === "/);
  });

  test("each menu label runs its own action: the menu and Save as a meal come from core, keyed", () => {
    const menu = fuel.slice(fuel.indexOf("const menu = (s: SlotSummary) => {"), fuel.indexOf("\n  };\n", fuel.indexOf("const menu = (s: SlotSummary) => {")));
    expect(menu).toContain("const picks = mealMenu(s.entries.length);");
    expect(menu).not.toContain("entries.length ?");
    const action = (key: string) => (new RegExp(`\\n\\s+${key}: ([^\\n]+)`).exec(menu)?.[1] ?? "");
    expect(action("copyYesterday")).toBe("() => copyYesterday(s),");
    expect(action("copyPast")).toContain('pathname: "/log/copy"');
    expect(action("saveMeal")).toContain('pathname: "/log/save-meal"');
    expect(menu).toContain("const key = pickedKey(picks, i);");
  });

  test("iOS and Android both map a tap back through the same positions, and Android gets at most 3 buttons", () => {
    const menu = fuel.slice(fuel.indexOf("const menu = (s: SlotSummary) => {"));
    expect(menu).toContain('ActionSheetIOS.showActionSheetWithOptions({ title: s.label, ...actionSheetOptions(picks, t("screens:lib.choose.cancel")) }, choose);');
    expect(menu).toContain("Alert.alert(s.label, undefined, alertPicks(picks).map((p, i) => ({ text: p.label, onPress: () => choose(i) })), { cancelable: true });");
  });
});

describe("A-020: the Train hero card says what is on it", () => {
  test("its label has the length and load, and the hint says what it does", () => {
    const train = read("src/app/(tabs)/train/index.tsx");
    expect(train).toContain('t("screens:tabs.train.todaySSessionSpoken", { title: day.title, duration: spokenDuration(day.estMinutes * 60)');
    expect(train).toContain('accessibilityHint={t("screens:tabs.train.opensTheSession")}');
  });
});

describe("A-010: the profile photo never shows a raw error", () => {
  test("only our own words reach the toast", () => {
    const photo = read("src/lib/profile-photo.ts");
    const caught = photo.slice(photo.indexOf("} catch (e) {"), photo.indexOf("} finally {"));
    expect(caught).toContain("const words = memberMessage(e, fallback);");
    const toasts = caught.match(/toast\([^;]*\);/g) ?? [];
    expect(toasts).toEqual(['toast(words, "error");']);
    expect(caught).not.toMatch(/\.message|String\(e\)/);
  });
});
