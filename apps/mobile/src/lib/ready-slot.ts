import type { TopCard } from "@4core/core/plan-editor";

/**
 * The place at the top of the plan editor that shows Before you save or Ready to save. The rule: a change the member
 * makes with a stepper never moves that stepper on screen, whether the place grows or shrinks, in view or not.
 *
 * Everything above the days is one view, the first child of the scroll content, and the days start at this index. The
 * scroll view keeps its first visible child from here on where it is (maintainVisibleContentPosition), so a change in
 * the place's height is always made up by the scroll offset, natively and in the same frame, with nothing animated:
 * the rows below stay put, and the top of the form moves instead.
 */
export const FIRST_DAY_INDEX = 1;

/** Ready to save closes to its own height only once the place has been scrolled out of sight. */
export function settlesNow(card: TopCard | null, settled: boolean, scrollY: number, slotBottom: number): boolean {
  return card === "ready" && !settled && scrollY > slotBottom;
}

/** Whether the place has closed to Ready to save. */
export function fitted(card: TopCard | null, settled: boolean): boolean {
  return card === "ready" && settled;
}

/** The place's least height: none once closed, else the tallest it has been. */
export function slotMinHeight(card: TopCard | null, settled: boolean, slotMin: number): number {
  return fitted(card, settled) ? 0 : slotMin;
}

/** The tallest height to keep after a measure: the measured one once closed, so it starts again from there. */
export function nextSlotMin(previous: number, measured: number, closed: boolean): number {
  return closed ? measured : Math.max(previous, measured);
}
