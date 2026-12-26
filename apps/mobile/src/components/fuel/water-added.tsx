// One rule for where the water messages sit, for every way of adding (Glass, Bottle and Custom) and removing, on Fuel
// and on an earlier day: clear of the water buttons, the entries, the figures and the Drinks rows (WaterFigures).
import { chipsAfterAdding, chipsAfterRemoval, clearOfFromParams, clearOfParams, clearOfRows, clearOfRowsFromParams, clearOfRowsParams, type ClearOfRows } from "@4core/core/display";
import type { ComponentRef, RefObject } from "react";
import { View } from "react-native";
import { t } from "@/lib/i18n";
import { Chip, edgesInWindow, space, Text } from "@/ui";

type Ref = RefObject<ComponentRef<typeof View> | null>;

/**
 * What every water message (Added and Removed) keeps clear of besides the buttons and entries, by the order in
 * toastBottomAmongRows (core): `total` the total and its bar, `drinks` the Drinks rows and `header` the card's heading
 * with its “% of target”, never covered while any place clears them; and the words that come back when the message
 * goes, kept clear whenever there is room and given up one at a time, the last first: `hint` (“Tap a water entry to
 * remove it.”), `canNote` (“Includes ... from 4Core cans.”) and `drinksHeading` (the Drinks heading). The card's top is
 * where it looks first (`within`), before the places above the card. `around`: the things a member taps elsewhere on
 * Fuel that can lie where the message goes (each meal's rows, its Add and options buttons and “Copy from yesterday”,
 * and the 4Core Fuel card's waitlist button), kept clear as the Drinks rows are.
 */
export type WaterFigures = { header: Ref; total: Ref; canNote?: Ref; hint?: Ref; drinks?: Ref; drinksHeading?: Ref; around?: Iterable<ComponentRef<typeof View> | null>; under: number };

/** The clearOf options for WaterFigures (clearOfRows in core). */
export function waterFiguresKeep(f: WaterFigures) {
  const header = edgesInWindow(f.header.current);
  const at = (r?: Ref) => edgesInWindow(r?.current ?? null);
  const around = [...(f.around ?? [])].map(edgesInWindow);
  return { keep: at(f.total) ?? null, label: header ?? null, lastRows: [at(f.drinks), ...around], under: f.under, soft: [at(f.hint), at(f.canNote), at(f.drinksHeading)], ...(header ? { within: header.top } : {}) };
}

/**
 * A ref for each thing on Fuel a water message keeps clear of besides the water card (WaterFigures' `around`), by key:
 * `ref(key)` for the view, `views()` for every one drawn now.
 */
export function aroundRefs(map: Map<string, ComponentRef<typeof View>>) {
  return {
    ref: (key: string) => (v: ComponentRef<typeof View> | null) => { if (v) map.set(key, v); else map.delete(key); },
    get: (key: string): ComponentRef<typeof View> | null => map.get(key) ?? null,
    // Read afresh each time it is gone through, so a message measured again each frame sees what is drawn then.
    views: (): Iterable<ComponentRef<typeof View>> => ({ [Symbol.iterator]: () => map.values() }),
  };
}

/**
 * The clearOf for the Added message: `row` the water buttons, `chips` the entries' own views, `firstEntry` the unseen
 * copy of the entries' block (shown only while there are none, so the first entry's place is kept clear too), and the
 * figures (WaterFigures). With nothing measured, the buttons' edges.
 */
export function waterAddedClearOf(v: WaterFigures & { row: Ref; chips: Iterable<ComponentRef<typeof View>>; firstEntry: Ref }): ClearOfRows | ReturnType<typeof edgesInWindow> {
  const entries = chipsAfterAdding([...v.chips].map(edgesInWindow), space.sm, { block: edgesInWindow(v.firstEntry.current), blockGap: space.md });
  return clearOfRows([edgesInWindow(v.row.current), entries], waterFiguresKeep(v)) ?? edgesInWindow(v.row.current);
}

/**
 * The clearOf for the Removed message, by the same rules as the Added one: the water buttons and the entries as they
 * will be once the tapped one is gone (`entriesAfter`), with the figures (WaterFigures).
 */
export function waterRemovedClearOf(v: WaterFigures & { row: Ref; entriesAfter: { top: number; bottom: number } | undefined }): ClearOfRows | undefined {
  return clearOfRows([edgesInWindow(v.row.current), v.entriesAfter], waterFiguresKeep(v));
}

/**
 * The Removed message's clearOf as a measure the toast takes again each frame (ToastMeasure): false while the removed
 * entry is still drawn (`gone` says), then the water buttons, the entries left and the figures as they are, once the
 * list has closed up and the page has scrolled back if it got shorter. So it is placed against the screen after the
 * removal, never against where the entries were before it.
 */
export function waterRemovedMeasure(v: WaterFigures & { row: Ref; gone: () => boolean; entries: () => Iterable<ComponentRef<typeof View>> }) {
  return () => {
    if (!v.gone()) return false as const;
    // The entries left, all of them (none is being removed now: it has gone).
    const entries = chipsAfterRemoval([...v.entries()].map((view, i) => ({ key: String(i), edges: edgesInWindow(view) })), "");
    return clearOfRows([edgesInWindow(v.row.current), entries], waterFiguresKeep(v));
  };
}

/**
 * The route values that carry the Added message's clearOf to the water sheet (Custom), whose message shows once it
 * closes: the whole set of rows when there is one, else the plain edges.
 */
export function waterSheetParams(c: ClearOfRows | ReturnType<typeof edgesInWindow> | null | undefined) {
  if (c && "rows" in c) return clearOfRowsParams(c);
  return clearOfParams(c);
}

/**
 * What waterSheetParams carried: the rows when they came, else the plain edges, else nothing. Every edge is held to the
 * window (`windowHeight`), so a value typed into a link cannot put the message off screen.
 */
export function waterSheetClearOf(params: { clearRows?: unknown; clearTop?: unknown; clearBottom?: unknown }, windowHeight: number) {
  return clearOfRowsFromParams(params.clearRows, windowHeight) ?? clearOfFromParams(params.clearTop, params.clearBottom, windowHeight);
}

/**
 * An unseen copy of the water entries' block (the hint and one chip), pinned to the end of the water card's content
 * (the card's padding, `inset`), while the day has no entries. It takes no space, no touch and nothing is read aloud:
 * it is only measured, so the first Added message keeps clear of where the first entry will appear.
 */
export function FirstWaterEntry({ refTo, label, hint, inset }: { refTo: Ref; label: string; hint: boolean; inset: number }) {
  return (
    <View
      ref={refTo}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", start: inset, end: inset, bottom: inset, opacity: 0, gap: space.sm }}
    >
      {hint ? <Text variant="caption" tone="muted">{t("screens:tabs.fuel.tapAnEntryToRemove")}</Text> : null}
      <View style={{ flexDirection: "row" }}><Chip label={label} /></View>
    </View>
  );
}
