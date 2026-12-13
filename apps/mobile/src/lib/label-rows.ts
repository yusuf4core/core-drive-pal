// Label and value rows (the Fuel macros, the Energy core's parts): how wide each side is at this text size, so a
// group can decide as one whether its values go on a line of their own (stackLabelRows in core).
import { stackLabelRows } from "@4core/core/display";
import { type as typeScale } from "../ui/tokens";
import { lineWidth, ringFont } from "./ring-label";

export type LabelRow = { label: string; value: string | null };

/** The value's size beside a label: data at 14 pt. */
export const ROW_VALUE_SIZE = 14;
/** Space between the label and the value when they share a line. */
export const ROW_GAP = 8;
/** Body text grows with the system text size up to twice its size (see Text). */
const MAX_SCALE = 2;

/** Whether this group of rows stacks in a row width of `width` points. */
export function labelRowsStack(rows: LabelRow[], width: number, fontScale: number, bold = false): boolean {
  const k = Math.min(fontScale, MAX_SCALE);
  const label = ringFont("label", bold);
  const value = ringFont("data", bold);
  return stackLabelRows(
    rows.map((r) => ({
      label: lineWidth(r.label, label, typeScale.label.fontSize * k),
      value: r.value ? lineWidth(r.value, value, ROW_VALUE_SIZE * k) : 0,
    })),
    width,
    ROW_GAP,
  );
}
