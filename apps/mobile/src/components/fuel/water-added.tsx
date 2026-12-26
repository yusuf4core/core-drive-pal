// One rule for where the Added water message sits, for every way of adding (Glass, Bottle and Custom) on Fuel and on an
// earlier day: clear of the water buttons, the entries as they will be with the new one, and the total.
import { chipsAfterAdding, clearOfFromParams, clearOfParams, clearOfRows, clearOfRowsFromParams, clearOfRowsParams, spanOf, type ClearOfRows } from "@4core/core/display";
import type { ComponentRef, RefObject } from "react";
import { View } from "react-native";
import { t } from "@/lib/i18n";
import { Chip, edgesInWindow, space, Text } from "@/ui";

type Ref = RefObject<ComponentRef<typeof View> | null>;

/**
 * What every water message (Added and Removed) keeps clear of besides the rows: `header` the card's heading with its
 * “% of target”, and `total` the total and its bar, never covered; `canNote` the “Includes ... from 4Core cans.” line,
 * kept clear whenever there is room (`soft`); and the card's heading is as high as a message may go (`within`), so it
 * never covers the card above.
 */
export type WaterFigures = { header: Ref; total: Ref; canNote?: Ref; under: number };

/** The clearOf options for WaterFigures (clearOfRows in core). */
export function waterFiguresKeep(f: WaterFigures) {
  const header = edgesInWindow(f.header.current);
  return { keep: spanOf([header, edgesInWindow(f.total.current)]) ?? null, under: f.under, soft: [edgesInWindow(f.canNote?.current ?? null)], ...(header ? { within: header.top } : {}) };
}

/**
 * The clearOf for the Added message: `row` the water buttons, `chips` the entries' own views, `firstEntry` the unseen
 * copy of the entries' block (shown only while there are none, so the first entry's place is kept clear too), and the
 * figures (WaterFigures). `rows` are more of the card the member may tap or read next, kept clear too: the Drinks list
 * and the entries' block with its “Tap a water entry to remove it.” line. With nothing measured, the buttons' edges.
 */
export function waterAddedClearOf(v: WaterFigures & { row: Ref; chips: Iterable<ComponentRef<typeof View>>; firstEntry: Ref; rows?: Ref[] }): ClearOfRows | ReturnType<typeof edgesInWindow> {
  const entries = chipsAfterAdding([...v.chips].map(edgesInWindow), space.sm, { block: edgesInWindow(v.firstEntry.current), blockGap: space.md });
  const more = (v.rows ?? []).map((r) => edgesInWindow(r.current));
  return clearOfRows([edgesInWindow(v.row.current), ...more, entries], waterFiguresKeep(v)) ?? edgesInWindow(v.row.current);
}

/**
 * The clearOf for the Removed message, by the same rules as the Added one: the water buttons, the Drinks rows, the
 * “Tap a water entry to remove it.” line (`hint`) and the entries as they will be once the tapped one is gone
 * (`entriesAfter`), with the figures (WaterFigures).
 */
export function waterRemovedClearOf(v: WaterFigures & { row: Ref; rows?: Ref[]; entriesAfter: { top: number; bottom: number } | undefined }): ClearOfRows | undefined {
  const more = (v.rows ?? []).map((r) => edgesInWindow(r.current));
  return clearOfRows([edgesInWindow(v.row.current), ...more, v.entriesAfter], waterFiguresKeep(v));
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
