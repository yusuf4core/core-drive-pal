// Display preferences that change the app's layout.

export type LogButtonSide = "right" | "left";

export const LOG_BUTTON_SIDES: readonly LogButtonSide[] = ["right", "left"];
export const DEFAULT_LOG_BUTTON_SIDE: LogButtonSide = "right";
export const LOG_BUTTON_SIDE_LABEL: Record<LogButtonSide, string> = { right: "Right", left: "Left" };

/** A stored value read back as a side. Anything unknown, from an old build or a bad write, falls back to the right. */
export function logButtonSide(value: unknown): LogButtonSide {
  return value === "left" || value === "right" ? value : DEFAULT_LOG_BUTTON_SIDE;
}

/** The floating + Log button's frame: the core hexagon, 60 pt tall, kept clear of the screen edge and the tab bar. */
export const LOG_BUTTON = { height: 60, width: (60 * 179.8) / 205.39, edge: 18 } as const;

/**
 * Side insets that keep bottom-corner content (such as toasts) clear of the button: the button's side gets its
 * width, its edge margin and a gap; the other side keeps the base inset.
 */
export function logButtonClearance(side: LogButtonSide, base: number, gap = 8): { left: number; right: number } {
  const clear = Math.max(base, Math.ceil(LOG_BUTTON.edge + LOG_BUTTON.width + gap));
  return side === "left" ? { left: clear, right: base } : { left: base, right: clear };
}

/**
 * Extra side padding for a row whose ends sit `outerInset` from the screen's edges (screen plus card padding), so the
 * + button never covers its end: the button's side gets whatever the outer inset does not already clear.
 */
export function logButtonRowInset(side: LogButtonSide, outerInset: number, gap = 8): { left: number; right: number } {
  const clear = logButtonClearance(side, 0, gap);
  return { left: Math.max(0, clear.left - outerInset), right: Math.max(0, clear.right - outerInset) };
}

/**
 * The text size (as a multiple of the default) from which iOS counts it as an accessibility size. From there, a
 * two-up grid of tiles goes to one column, so labels are never cut off and each row can keep clear of the + button.
 */
export const ACCESSIBILITY_TEXT_SCALE = 1.35;

/** How many tiles to a row at this text size: two, or one at accessibility sizes. */
export function tileColumns(fontScale: number): 1 | 2 {
  return fontScale >= ACCESSIBILITY_TEXT_SCALE ? 1 : 2;
}

/** How far the button's bottom edge sits above the safe area: just over the tab bar, which is taller on Android. */
export const LOG_BUTTON_LIFT = { ios: 60, android: 86 } as const;

/**
 * The + button's top, measured from the bottom of the screen, plus a gap: the height a tab's last item must clear.
 */
export function logButtonListBottom(safeBottom: number, os: "ios" | "android", gap = 8): number {
  return Math.ceil(safeBottom + LOG_BUTTON_LIFT[os] + LOG_BUTTON.height + gap);
}

/**
 * Empty space after the last item on a tab, so it can scroll clear of the + button. The list itself runs the full
 * height of the screen, behind the tab bar, where the system fades it. The scroll view already insets its content by
 * the tab's own safe area (which counts the tab bar), so this is only the rest of the way up to the button's top.
 * Never less than `min`, so the last item never sits flush against the bar.
 */
export function logButtonContentPadding(listBottom: number, tabSafeBottom: number, min = 24): number {
  return Math.max(min, Math.ceil(listBottom - tabSafeBottom));
}
