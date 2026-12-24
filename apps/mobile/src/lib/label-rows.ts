// Label and value rows (the Fuel macros, the Energy core's parts): how wide each side is at this text size, so a
// group can decide as one whether its values go on a line of their own (stackLabelRows in core).
import { stackLabelRows } from "@4core/core/display";
import { runKindsOneRow, runKindWords } from "@4core/core/run-figures";
import { space, type as typeScale, type TypeVariant } from "../ui/tokens";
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

/** The meal card's buttons beside its title: options (44) and + Add (padding, icon, gap, the word), with a gap. */
export function mealButtonsWidth(fontScale: number, bold = false): number {
  const add = lineWidth("Add", ringFont("label", bold), typeScale.label.fontSize * Math.min(fontScale, MAX_SCALE));
  return 44 + 8 + 12 + 16 + 4 + add + 12;
}

/**
 * Whether a meal card's options and + Add go on a row of their own under the title: when the title (a heading, which
 * grows to one and a half times) or the summary under it (a caption) would not fit beside the buttons. So the title
 * never breaks inside a word, and the summary is not squeezed into a narrow column.
 */
export function mealHeaderStacks(title: string, summary: string, width: number, fontScale: number, bold = false): boolean {
  const titleWidth = lineWidth(title, ringFont("heading", bold), typeScale.heading.fontSize * Math.min(fontScale, 1.5));
  const summaryWidth = lineWidth(summary, ringFont("caption", bold), typeScale.caption.fontSize * Math.min(fontScale, MAX_SCALE));
  const buttons = mealButtonsWidth(fontScale, bold);
  return stackLabelRows([{ label: titleWidth, value: buttons }, { label: summaryWidth, value: buttons }], width, ROW_GAP);
}

/** The text style of the run start screen's activity names: the screen draws them in it, and the measure reads it. */
export const RUN_KIND_TEXT = "bodyStrong" satisfies TypeVariant;

/**
 * Whether the run start screen's activity choices fit one row of equal columns in `width` points: every part of every
 * name fits its column whole (runKindsOneRow in core). Measured in the font the names are drawn in: RUN_KIND_TEXT
 * (Geist SemiBold, growing to twice its size), one weight heavier with Bold Text on (Geist Bold), as Text draws it.
 */
export function runKindsFitOneRow(labels: string[], width: number, gap: number, fontScale: number, bold = false): boolean {
  const font = ringFont(RUN_KIND_TEXT, bold);
  const size = typeScale[RUN_KIND_TEXT].fontSize * Math.min(fontScale, MAX_SCALE);
  return runKindsOneRow({ words: labels.map((l) => runKindWords(l).map((w) => lineWidth(w, font, size))), width, gap });
}

/**
 * The text's width in a Train link row (LinkRow): the window, less the screen's and the card's padding, the row's own
 * padding, the icon (16), the chevron (18) and the gaps either side of the text.
 */
export function linkRowTextWidth(windowWidth: number): number {
  return windowWidth - 2 * space.lg - 2 * space.lg - 2 * space.md - 16 - 18 - 2 * space.md;
}

/**
 * Whether a group of link rows (a bodyStrong label with a caption detail beside it) put each detail on a line of its
 * own under the label: when any label and its detail do not fit side by side at this text size, every row in the
 * group stacks (stackLabelRows in core). So a label never breaks inside a word to make room for its detail.
 */
export function linkRowsStack(rows: LabelRow[], width: number, fontScale: number, bold = false): boolean {
  const k = Math.min(fontScale, MAX_SCALE);
  const label = ringFont("bodyStrong", bold);
  const detail = ringFont("caption", bold);
  return stackLabelRows(
    rows.map((r) => ({
      label: lineWidth(r.label, label, typeScale.bodyStrong.fontSize * k),
      value: r.value ? lineWidth(r.value, detail, typeScale.caption.fontSize * k) : 0,
    })),
    width,
    space.md,
  );
}
