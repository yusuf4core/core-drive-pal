// Fuel with a day selector is a proposal behind FEATURES.fuelPastDay, off until the owner approves it. With the flag off,
// Fuel must be exactly as on main. This pins that:
// - the flag is off;
// - the Fuel tab renders ClassicFuelScreen when it is off, and ClassicFuelScreen's body is byte for byte the body of
//   FuelScreen on main at 1b83763 (its SHA-256 below);
// - the log sheets only write to another day with the flag on (logDay in core, tested there), and every shared piece
//   the proposal added an option to keeps its main behaviour when the option is left out.
// If Fuel is changed on purpose before this proposal is decided, update FUEL_ON_MAIN with the new body's hash.
import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { logStartsStreak } from "@4core/core/food-toast";
import { afterLog, logDay, loggedToLabel, logToLabel, plusLogPill, writeCheck } from "@4core/core/fuel-past-day";

const root = join(import.meta.dir, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

/**
 * SHA-256 of FuelScreen's body on main at 1b83763 (everything between its opening brace and its closing one): main's
 * pull to refresh (usePullRefresh) since 238e8c6. If main changes Fuel again, check ClassicFuelScreen is main's
 * FuelScreen body, carry main's change into FuelDayScreen where it applies, then pin the new hash. Since then: the meal
 * menu goes through ui/OptionSheet.tsx (every pick and a Cancel on Android), carried into FuelDayScreen too; and the
 * water quick adds say “glass” and “bottle” (follow-ups 21), carried into FuelDayLayout too; and the water total comes
 * from dayHydrationMl in core and the hint says “entry”, not “glass” (follow-ups 22), carried into FuelDayLayout too; and the water percentage is
 * waterPercent in core and Glass and Bottle keep their toast clear of them (fuel and body follow-ups), carried into
 * FuelDayLayout too; and the Removed message keeps clear of the entries and Glass and Bottle, and Custom carries Glass
 * and Bottle's edges to the water sheet (fuel, describe and badges follow-ups), carried into FuelDayLayout too; and in round
 * 2 the Removed message keeps clear of the chips on screen and the total and its bar (a View round them), carried into
 * FuelDayLayout too; and in round 3 each entry has its own View, so the chip being removed is left out of what the
 * message keeps clear of, carried into FuelDayLayout too; and (fuel, badges and forms follow-ups) the Added message after
 * Glass and Bottle keeps clear of the entries and the total too (chipsAfterAdding), carried into FuelDayLayout too; and
 * in their round 2 Custom uses the same rule (through the water sheet's route) and the first glass of a day keeps clear
 * of where the first entry will appear (waterAddedClearOf, FirstWaterEntry), carried into FuelDayLayout too; and (small
 * batch 10) the Added message keeps clear of the Drinks rows and the entries’ block with its hint, carried into
 * FuelDayLayout too; and (small batch 11) both water messages keep clear of the heading with its percentage, the can
 * line when there is room, the Drinks rows and the hint, and stay inside the water card (waterFiguresKeep, the heading,
 * can line and hint measured in their own Views), and Glass and Bottle pass when they were touched (tapMoment), so a
 * repeat made before the first showed adds nothing more; carried into FuelDayLayout too, apart from the tap time; and
 * (its round 2) both messages follow one order of what gives way, with the Drinks rows and the Drinks heading measured
 * on their own and the entries' block no longer, carried into FuelDayLayout too; and (its round 3) both keep clear of
 * each meal's buttons, rows and Copy from yesterday and the waitlist button, and Removed is measured once the entry has
 * gone (waterRemovedMeasure), carried into FuelDayLayout too; and (its round 4) each meal's rows sit in a View of their
 * own inside ListItems, which stays mounted while the meal is empty, so the first row added still animates in, carried
 * into FuelDayLayout too; and (small batch 12) a food message shown while Fuel is under the sheet is placed by the
 * water messages' rule with the meal it went to as the tap (food-placement.ts), the water entries' times come from the
 * cached formatDate, and the refs it keeps clear of are held in state so the React Compiler memoises the screen again,
 * the last two carried into FuelDayLayout too; and (its round 2) the wait for the food to be drawn stops when Fuel
 * closes (stopFoodDrawnWait); and (its round 3) a water entry passes when it was touched, so a removal tapped before the
 * last one showed removes nothing (unseenRemoval), carried into FuelDayLayout too, and a food message sits next to its
 * meal's card, clear of the meal cards beside it, else at the usual place (`card` and `beside`). Small batch 13: each
 * water entry also passes its place in the list, so a quick tap on an entry the last removal did not move goes through,
 * and (its round 2) how tall the list is, measured on the list, so an earlier entry goes only while no row went.
 * Small batch 14: the screen also watches its page (lib/page-scroll.ts) and passes it with each removal, so an earlier
 * entry goes when the page had room below to spare, and a page that scrolled back holds taps until it has stopped.
 * Small batch 15: in place of the list's height and the room below, the list's top on screen is measured at each tap
 * (edgesInWindow), so an earlier entry goes only while the list has not moved, whatever moved it.
 */
const FUEL_ON_MAIN = "dec6cbb7e8e62a25a21599277f66755fa7adb420a98a2e8322db342b37afeed1";

function body(source: string, opening: string): string {
  const i = source.indexOf(opening);
  expect(i).toBeGreaterThanOrEqual(0);
  return source.slice(i + opening.length, source.indexOf("\n}\n", i));
}

describe("Fuel with the day selector flag off", () => {
  test("the flag is off", () => {
    expect(read("src/lib/features.ts")).toMatch(/\n {2}fuelPastDay: false,\n/);
  });

  test("the Fuel tab shows the classic screen when the flag is off", () => {
    const fuel = read("src/app/(tabs)/fuel/index.tsx");
    expect(body(fuel, "export default function FuelScreen() {").split("\n").map((l) => l.trim()).at(-1)).toBe("return FEATURES.fuelPastDay ? <FuelDayScreen /> : <ClassicFuelScreen />;");
  });

  test("the classic screen is Fuel on main, byte for byte", () => {
    const classic = body(read("src/app/(tabs)/fuel/index.tsx"), "function ClassicFuelScreen() {");
    // The collections strip (FEATURES.collections, a separate proposal) draws nothing while its flag is off
    // (tests/collections-flag.test.ts), so it is taken out before the comparison: exactly one line and the gap after it.
    const strip = '      <CollectionStrip area="fuel" />\n\n';
    expect(classic.split(strip).length).toBe(2);
    expect(createHash("sha256").update(classic.replace(strip, "")).digest("hex")).toBe(FUEL_ON_MAIN);
  });

  test("log sheets write to today whatever date they are given", () => {
    for (const date of ["2026-12-21", "2026-12-15", "2026-12-23", undefined]) expect(logDay(date, "2026-12-22", false)).toBe("2026-12-22");
  });

  test("a date parameter can never move a log sheet's write off today", () => {
    const lib = read("src/lib/fuel-day.ts");
    // The sheet's day is read through logDay with the flag, and with the flag off there is no earlier day at all.
    expect(lib).toContain("const day = logDay(date, today, FEATURES.fuelPastDay);");
    expect(lib).toContain("return FEATURES.fuelPastDay ? frozen : null;");
    // useLogDay is then today as each render reads it, and Quick add today as read at the moment of the write, as on main.
    expect(lib).toContain("return useSheetPastDay() ?? localDateKey();");
    expect(lib).toContain("return () => past ?? localDateKey();");
    expect(read("src/app/log/food.tsx")).toContain("const date = writeDay();");
  });

  test("every write goes ahead with the flag off: the midnight check is the feature's only", () => {
    for (const day of ["2026-12-22", "2026-12-20", "2026-12-25"]) expect(writeCheck(day, "2026-12-22", false)).toBe("ok");
    expect(read("src/lib/fuel-day.ts")).toContain('if (writeCheck(day, today, FEATURES.fuelPastDay) === "ok") return true;');
  });

  test("a tap on a tab is main's with the flag off; with it on a second tap on Fuel goes back to today", () => {
    const tabs = read("src/app/(tabs)/_layout.tsx");
    expect(tabs).toContain("screenListeners={FEATURES.fuelPastDay ? pastDayTabListeners : ({ route }) => ({ tabPress: () => crumbTabPress(route.name) })}>");
    expect(tabs).toMatch(/tabPress: \(\) => \{\s*crumbTabPress\(route\.name\);\s*if \(route\.name === "fuel"\) fuelTabTap\(navigation\.isFocused\(\)\);/);
    expect(read("src/lib/fuel-day.ts")).toContain("if (tabTapToToday(picked, focused)) setPicked(null);");
  });

  test("rows keep main's time and toasts keep main's words with the flag off", () => {
    const row = read("src/components/fuel/FoodRowView.tsx");
    expect(row).toContain("noTime = false");
    expect(row).toContain('{noTime ? "" : entry.time}');
    expect(row).toContain("{stacked && !noTime ?");
    const data = read("src/data/fuel.ts");
    expect(data).toContain("const removedFromDay = (day: string, amount?: string) => (FEATURES.fuelPastDay ? removedFrom(day, localDateKey(), amount) : null);");
    expect(data).toContain('toast(removedFromDay(entry.date) ?? t("screens:data.fuel.removedFromFuel"), "default",');
    expect(data).toContain("if (FEATURES.fuelPastDay) entries = stampAddedLater(entries, localDateKey(), new Date().toISOString());");
    // The moment a row was saved is read, never written back.
    expect(read("../../packages/api/src/mappers.ts")).not.toMatch(/created_at: entry/);
  });

  test("+ Log opens as on main and has no day line with the flag off", () => {
    expect(plusLogPill(null, true, "2026-12-22")).toBeNull();
    const lib = read("src/lib/fuel-day.ts");
    expect(lib).toContain("return FEATURES.fuelPastDay ? stored : null;");
    expect(lib).toContain('return FEATURES.fuelPastDay && pathname === "/fuel" ? { pathname: "/log", params: { from: "fuel" } } : "/log";');
    // The tabs layout reads the path only with the flag on; off, it renders main's button and nothing more.
    const tabs = read("src/app/(tabs)/_layout.tsx");
    expect(tabs).toContain('{FEATURES.fuelPastDay ? <PastDayLogButton /> : <LogButton onPress={() => router.push("/log")} />}');
    expect(body(tabs, "export default function TabsLayout() {")).not.toContain("usePathname");
  });

  test("no sheet shows a day tag with the flag off", () => {
    const selector = read("src/components/fuel/DaySelector.tsx");
    expect(selector).toContain("const label = FEATURES.fuelPastDay ? logToLabel(day, today, mode, viaPlusLog) : null;");
    expect(selector).toContain("const hint = FEATURES.fuelPastDay ? mealHint(day, today) : null;");
    // “Adding to today” from + Log, and its toast, read a store that is false with the flag off.
    const lib = read("src/lib/fuel-day.ts");
    expect(read("src/lib/plus-log-today.ts")).toContain("return FEATURES.fuelPastDay ? held : false;");
    expect(lib).toContain("return (label, day) => loggedToLabel(label, via, day, localDateKey());");
    expect(logToLabel("2026-12-22", "2026-12-22", "add", false)).toBeNull();
    // With `via` false the toast's label is the meal's own: main's words, with main's Undo (#124).
    expect(loggedToLabel("Snacks", false, "2026-12-22", "2026-12-22")).toBe("Snacks");
    const confirm = read("src/app/log/confirm.tsx");
    expect(confirm).toContain("const to = loggedTo(label, date);");
    // main's toast and streak line (#133), told the day written: a log to yesterday never says the streak starts today.
    expect(confirm).toContain('actions.logFood(entries, ownFoods, loggedToast({ names: entries.map((e) => e.name), kinds: entries.map((e) => e.kind), label: to, loggedOn: date, ids: entries.map((e) => e.id) }));');
    const food = read("src/app/log/food.tsx");
    expect(food).toContain("const label = loggedTo(mealLabel, date);");
    expect(food).toContain('actions.logFood([entry], [], loggedToast({ names: [entry.name], kinds: [entry.kind], label, loggedOn: entry.date, ids: [entry.id] }));');
    // The copy menu leaves out the meal it copies into on the day it copies to: today with the flag off, as on main.
    expect(read("src/app/log/copy.tsx")).toContain("copyMenu(food.data ?? [], today, slot, 14, day)");
  });

  test("the Undo toast and the streak line are main's with the flag off", () => {
    for (const day of ["2026-12-22", "2026-12-21", "2026-12-01"]) expect(afterLog(day, "2026-12-22", false)).toEqual({ undo: true, streakLine: true });
    const data = read("src/data/fuel.ts");
    expect(data).toContain('offersUndo({ kind: "food" }) && days.every((d) => afterLog(d, today, FEATURES.fuelPastDay).undo)');
    // ok() is writeAllowed, always yes with the flag off: main's Undo removes exactly the rows logged.
    expect(data).toContain("onPress: () => { if (!ok(...days)) return; for (const entry of entries) saveOrSay(deleteFood.mutateAsync, { uid, entry },");
  });

  test("after a write, main's refresh runs unless it is a Fuel past-day write", () => {
    const data = read("src/data/fuel.ts");
    expect(data).toContain("if (FEATURES.fuelPastDay && day && day !== today) {");
    // Main's broad refresh (every Fuel query, the metrics screen's days included) follows for every other write.
    expect(data).toMatch(/if \(FEATURES\.fuelPastDay && day && day !== today\) \{[^]*?return;\s*\}\s*await Promise\.allSettled\(\[\s*client\.invalidateQueries\(\{ queryKey: \[uid, "fuel"\] \}\),\s*client\.invalidateQueries\(\{ queryKey: queryKeys\.gameState\(uid\) \}\),\s*client\.invalidateQueries\(\{ queryKey: \["getting-started", uid\] \}\),\s*\]\);/);
    // A past-day write refreshes the metrics screen too.
    expect(data).toContain('client.invalidateQueries({ queryKey: [uid, "fuel", "metric-days"] }),');
  });

  test("the shared pieces keep main's behaviour when the new options are left out", () => {
    const ring = read("src/components/fuel/Visuals.tsx");
    expect(ring).toContain("const left = energyLeft(eaten, target, fmt.units.energy);");
    expect(ring).toContain("const reached = left.reached || pastDay !== undefined;");
    expect(ring).toContain("const shown = pastDay !== undefined ? energyValue(eaten, fmt.units.energy) : left.value;");
    const row = read("src/components/fuel/FoodRowView.tsx");
    expect(row).toContain("readOnly = false");
    const data = read("src/data/fuel.ts");
    expect(data).toContain("age: ageOn(s.profile.date_of_birth, at ? at.getTime() : Date.now()),");
    expect(data).toContain("isTrainingDay(s.plan.programme, at ?? new Date(),");
    expect(data).toContain("logged_on: day ?? localDateKey(),");
    // Today's 4 Cores and the saved daily row are worked out with no day given, as on main.
    expect(data).toMatch(/useTodayCores\(\) \{[^]*?burnBack: settings\.data\?\.burn_back, liquidUnit \}, day\);/);
  });
});

// The proposal's own rules, pinned where the screen uses them, so a change that undoes one fails here as well as in core.
describe("Fuel with the day selector flag on", () => {
  test("goes back to today after 15 minutes away", () => {
    expect(read("src/lib/fuel-day.ts")).toContain('if (state === "active" && backToToday(leftAt, Date.now())) setPicked(null);');
  });

  test("water added on an earlier day keeps that day", () => {
    expect(read("src/components/fuel/FuelDayScreen.tsx")).toContain("addWater: (ml, clearOf) => actions.addWater(ml, isToday ? undefined : day, clearOf),");
    expect(read("src/data/fuel.ts")).toContain("logged_on: day ?? localDateKey(),");
  });

  test("an older day is never editable: rows, glasses and water buttons follow dayView", () => {
    const layout = read("src/components/fuel/FuelDayLayout.tsx");
    expect(layout).toContain("const editable = view.editable;");
    expect(layout).toContain("{editable ? <FoodRow entry={e} onEdit={() => on.edit(e)} onDelete={() => on.remove(e)} noTime={entryLater(e)} /> : <ReadOnly");
    expect(layout).toContain("return editable ? (");
    expect(layout).toMatch(/\{editable \? \(\s*<View ref=\{waterRow\} style=\{\{ flexDirection: "row", flexWrap: "wrap", gap: space\.sm \}\}>\s*<WaterButton/);
    expect(layout).toContain("{view.editTargets ? (");
  });

  test("an earlier day is never told what it went over by", () => {
    expect(read("src/components/fuel/FuelDayLayout.tsx")).toContain("{view.overNote ? <EnergyOverNote");
  });

  test("a change to yesterday saves yesterday's row the way today's is saved, worked out for that day", () => {
    const data = read("src/data/fuel.ts");
    // Inside the branch taken only for a write to an earlier day, and only while that day can still be changed.
    expect(data).toMatch(/if \(FEATURES\.fuelPastDay && day && day !== today\) \{[^]*?if \(canChange\(day, today\)\) await refreshDayProgress\(client, uid, day\);/);
    expect(data).toMatch(/async function refreshDayProgress[^]*?const at = new Date\(y, m - 1, d, 12\);[^]*?day,\s*at,\s*\);[^]*?await saveDailyProgress\(db, day, cores\);/);
  });

  test("every write is checked at the moment it is made", () => {
    const data = read("src/data/fuel.ts");
    // Without these an edit opened on yesterday at 23:59 and saved after midnight writes the day before yesterday.
    expect(data).toMatch(/updateFood: \(entry: LogEntry\) => \{\s*if \(!ok\(entry\.date\)\) return false;/);
    expect(data).toMatch(/logFood: \(entries: LogEntry\[\], ownFoods: OwnFood\[\] = \[\], logged\?: string\) => \{\s*const days = \[\.\.\.new Set\(entries\.map\(\(e\) => e\.date\)\)\];\s*if \(!ok\(\.\.\.days\)\) return false;/);
    expect(data).toMatch(/removeFood: \(entry: LogEntry\) => \{\s*if \(!ok\(entry\.date\)\) return false;/);
    // Small batch 13: the entry's place in the list follows the touch time (unseenRemoval in core).
    // Small batch 14: and the page it is on (lib/page-scroll.ts).
    expect(data).toMatch(/removeWater: \(row: WaterRow, clearOf\?: ClearOfRows \| ToastMeasure, tapAt\?: number, position\?: number, listTop\?: number \| null, page\?: PageNow\) => \{\s*if \(!ok\(row\.logged_on\)\) return false;/);
    expect(data).toMatch(/addWater: \(ml: number, day\?: string, clearOf\?: \{ top: number; bottom: number \}, tapAt\?: number\) => \{\s*if \(day !== undefined && !ok\(day\)\) return false;/);
    expect(data).toContain("const ok = (...days: string[]) => days.every((d) => writeAllowed(d));");
    // The confirm sheet checks a new entry before writing, so it can offer the new yesterday.
    const confirm = read("src/app/log/confirm.tsx");
    expect(confirm).toContain("if (writeAllowed(pending.date, add)) add(pending.date);");
    expect(confirm).toContain("if (actions.updateFood(entry)) toast(");
  });

  test("Undo after a log, a delete or a water change is checked too", () => {
    const data = read("src/data/fuel.ts");
    // A food log's Undo (#124): offered only while the day can be changed, checked again on the tap, and removing the
    // rows by id through deleteFood, whose settle refreshes that day (afterWrite with entry.date).
    expect(data).toContain("onPress: () => { if (!ok(...days)) return; for (const entry of entries) saveOrSay(deleteFood.mutateAsync, { uid, entry },");
    expect(data).toContain("onSettled: (_d, _e, { uid, entry }: EntryVars) => settle(uid, entry.date),");
    // No “Keep your streak” line on any sheet that can add to an earlier day: only + Log has it, and + Log always adds
    // to today.
    for (const sheet of ["log/food.tsx", "log/confirm.tsx", "log/water.tsx", "log/copy.tsx"]) expect(read(`src/app/${sheet}`)).not.toMatch(/useKeepStreakLine\(|<\w*StreakLine/);
    // The food toast's “Your streak starts today.” (#133) is told the day really written, and never says it for an
    // earlier day.
    const noon = new Date(2026, 11, 22, 12).getTime();
    const starts = (loggedOn: string) => logStartsStreak({ loaded: true, streakDays: 0, securedOn: null, freezes: 0, syncedAtMs: noon, nowMs: noon, loggedOn, kinds: ["food"], phoneAhead: false });
    expect(starts("2026-12-22")).toBe(true);
    expect(starts("2026-12-21")).toBe(false);
    expect(read("src/app/log/food.tsx")).toContain("loggedOn: entry.date");
    expect(read("src/app/log/confirm.tsx")).toContain("loggedOn: date,");
    expect(read("src/app/log/index.tsx")).not.toMatch(/useLogDay|useWriteDay/);
    expect(data).toContain("onPress: () => ok(entry.date) && saveOrSay(addFood.mutateAsync, { uid, entries: [entry] },");
    expect(data).toContain("onPress: () => ok(row.logged_on) && saveOrSay(deleteWaterM.mutateAsync, { uid, row },");
    // Small batch 13: one Undo restores every entry removed while its message showed, each checked on the tap.
    expect(data).toContain("for (const row of rowsToRestore(run, member)) void (ok(row.logged_on) && saveOrSay(addWaterM.mutateAsync, { uid, row, restore: true },");
  });

  test("the midnight prompt's button writes to the day it names", () => {
    // closedWords gives the day with the words (tested in core); the button must use it, never today.
    const lib = read("src/lib/fuel-day.ts");
    expect(lib).toContain("{ text: words.move, onPress: () => moveTo(words.moveTo) },");
    expect(body(lib, "export function showClosedAlert(")).not.toMatch(/moveTo\(today\)/);
  });

  test("a Quick add sheet opened on today is not held to that day", () => {
    // Only an earlier day is frozen when the sheet opens; today stays null, so the write reads today at that moment.
    const lib = read("src/lib/fuel-day.ts");
    expect(lib).toContain("return day === today ? null : day;");
    expect(lib).toContain("return () => past ?? localDateKey();");
  });

  test("a failed refresh keeps a day that is showing; only a day never read shows the error", () => {
    const data = read("src/data/fuel.ts");
    expect(data).toContain("isError: loadFailed(recent) || (!covered && loadFailed(own)),");
    expect(data).toContain("loading: profile.isPending || food.isPending || water.isPending, isError: food.isError || loadFailed(water), refetch };");
    expect(data).not.toMatch(/(recent|own|water)\.isError/);
  });

  test("the day's figures and buttons wait for the day, behind the skeleton or the error", () => {
    const screen = read("src/components/fuel/FuelDayScreen.tsx");
    expect(screen).toContain("const { cores, water, refetch, isError, loading } = useDayCores(day, today);");
    expect(screen).toContain("loading={loading}");
    expect(screen).toContain("error={isError}");
    const layout = read("src/components/fuel/FuelDayLayout.tsx");
    expect(layout).toContain("const load = dayLoad(loading, error);");
    expect(layout).toContain('const ready = load === "ready";');
    // The targets card, and the meals and water with every button that writes.
    expect(layout.split("{ready ? (").length - 1).toBe(2);
    expect(layout).toContain('{load === "failed" ? <EmptyState title={t("fuelPastDay:loadFailed.title")}');
    expect(layout).toContain('{load === "loading" ? <MealsSkeleton /> : null}');
    expect(layout).toContain("loaded={ready}");
  });

  test("something added after its day ended shows no time and comes last", () => {
    const layout = read("src/components/fuel/FuelDayLayout.tsx");
    expect(layout).toContain("{laterLast(s.entries, entryLater).map((e) => (");
    // Small batch 13: each glass also passes its place in the list (i).
    expect(layout).toContain("{laterLast(water, glassLater).map((w, i) => {");
    expect(layout).toContain("const label = glassLater(w) ? fmt.water(w.amount_ml) :");
    expect(layout.split("noTime={entryLater(e)}").length - 1).toBe(4);
    // A row put back by Undo keeps its time: the rule also reads the entry's own time.
    expect(layout).toContain("const entryLater = (e: LogEntry) => addedLater(day, e.addedAt, e.time);");
  });

  test("Add food to yesterday instead starts on the meal most likely forgotten", () => {
    expect(read("src/app/log/index.tsx")).toContain("params: { meal: forgottenMeal(food.data ?? [], pill.day), date: pill.day }");
    expect(read("src/app/log/index.tsx")).toContain("useHoldPlusLogToday(pill !== null);");
  });

  test("the day's line waits for the day, and the bar shrinks to Back to today", () => {
    const selector = read("src/components/fuel/DaySelector.tsx");
    expect(selector).toContain("loaded = true,");
    expect(selector).toContain("{loaded ? <Text variant=\"caption\"");
    expect(selector).toContain('!loaded && { alignSelf: "center", paddingStart: space.sm }');
  });

  test("water on an earlier day is in the member's unit, as on main", () => {
    const layout = read("src/components/fuel/FuelDayLayout.tsx");
    expect(layout).toContain('t("screens:tabs.fuel.glass", { amount: fmt.water(w.amount_ml),');
    // Water reads and is read aloud as on main's Fuel (#133): one total beside the target, spoken amounts.
    expect(layout).toContain('a11y={waterQuickLabel("glass", fmt.liquid(250), fmt.waterSpoken(250)).spoken}');
    expect(layout).toContain("{fmt.waterTotalOf(hydrationTotal, targets?.waterMl ?? 0)}");
    expect(layout).toContain('accessibilityLabel={fmt.waterOfSpoken(hydrationTotal, targets?.waterMl ?? 0)}');
    expect(read("src/data/fuel.ts")).toContain("burnBack: settings.data?.burn_back, liquidUnit }, day, at);");
    expect(read("src/components/fuel/FuelDayScreen.tsx")).toContain("<Screen nativeHeader logButton clearToast");
    expect(layout).toContain('t("screens:tabs.fuel.includesFrom4coreCans", { amount: fmt.water(canMl) })');
    // The training line speaks about today, so it shows on today only.
    expect(layout).toContain("const waterReason = isToday ? waterTargetLine(waterTrainingMl, fmt.liquid(waterTrainingMl)) : null;");
    expect(read("src/app/log/water.tsx").split("waterAmountError(ml, fmt.units.liquid)").length - 1).toBe(2);
  });

  test("the past-day water sheet never says “today”, and today's sheet is main's", () => {
    const water = read("src/app/log/water.tsx");
    const today = water.slice(water.indexOf("function TodayWaterSheet"), water.indexOf("function WaterSheetFor"));
    const past = water.slice(water.indexOf("function WaterSheetFor"));
    // Text and spoken label both through waterSheetLine (core, tested there in ml and fl oz), never today's keys.
    expect(past).toContain("${waterSheetLine(day, localDateKey(), fmt.waterSpoken(target), canMl > 0 ? fmt.waterSpoken(canMl) : undefined)}");
    expect(past).toContain("{waterSheetLine(day, localDateKey(), fmt.liquidTotal(target), canMl > 0 ? fmt.liquid(canMl) : undefined)}");
    expect(past).not.toMatch(/screens:log\.water\.ofTarget/);
    // No “Each 4Core can adds” line here: it made the sheet tall enough to push the day tag under the title (a known limit).
    expect(past).not.toContain("each4coreCanAddsOf");
    expect(today).toContain('tx("screens:log.water.each4coreCanAddsOf", { liquid: fmt.liquid(330) })');
    // Today's sheet keeps main's words for the text and the label.
    expect(today.match(/screens:log\.water\.ofTargetCans/g)?.length).toBe(2);
    expect(today.match(/screens:log\.water\.ofTarget"/g)?.length).toBe(2);
    expect(today).not.toContain("waterSheetLine");
  });

  test("each sheet writes to its own day, and + Log always to today", () => {
    // The search and saved-meal sheets hand the confirm sheet the day the sheet is for (useLogDay: today with the flag off).
    const food = read("src/app/log/food.tsx");
    expect(food).toContain('openConfirm({ drafts: [h.entry ? draftFromEntry(h.entry, "search") : draftFromFood(h.food, "search", { shared: h.shared })], meal, date: day })');
    expect(food).toContain('openConfirm({ drafts: draftsFromEntries(m.items, "saved-meal"), meal, date: day })');
    // Copy a meal copies to the sheet's own day.
    expect(read("src/app/log/copy.tsx")).toContain('openConfirm({ drafts: draftsFromEntries(m.entries, "copy"), meal: slot, date: day })');
    // The past-day water sheet writes to its day, checked at the moment of writing.
    const water = read("src/app/log/water.tsx");
    expect(water).toContain("actions.addWater(amount, to, clearOf);");
    expect(water).toContain("if (writeAllowed(day, add)) add(day);");
    // + Log writes only to today, so its streak line is never about another day: water with no day, every confirm today.
    const plus = read("src/app/log/index.tsx");
    expect(plus).toContain("onPress={() => actions.addWater(250)} />");
    expect(plus).toContain("onPress={() => actions.addWater(500)} />");
    expect([...plus.matchAll(/openConfirm\(\{[^\n]*?date: (\w+)/g)].map((m) => m[1])).toEqual(["today", "today", "today", "today"]);
  });

  test("the previews draw the same rows without the swipe, and the real screen keeps it", () => {
    // FoodRow is FoodRowView inside the swipe; a read-only row has none. The real past-day screen passes FoodRow.
    const row = read("src/components/fuel/FoodRow.tsx");
    expect(row).toContain("if (readOnly) return <FoodRowView {...props} />;");
    expect(row).toContain("<ReanimatedSwipeable ref={ref} renderRightActions={actions} overshootRight={false} rightThreshold={40} friction={1.6}>\n      <FoodRowView {...props} />");
    expect(read("src/components/fuel/FuelDayScreen.tsx")).toContain("row={FoodRow}");
    expect(read("src/app/(tabs)/fuel/index.tsx")).toContain('import { FoodRow } from "@/components/fuel/FoodRow";');
    expect(read("src/app/dev/fuel-past-day.tsx")).toContain("row={FoodRowView}");
  });
});
