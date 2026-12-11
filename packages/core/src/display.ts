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

/** How far the button's bottom edge sits above the safe area: just over the tab bar, which is taller on Android. */
export const LOG_BUTTON_LIFT = { ios: 60, android: 86 } as const;

/**
 * Where a scrolling list on a tab must stop so the button never covers it: the button's top, measured from the
 * bottom of the screen, plus a gap. Lists end here and fade out, so rows never pass behind the button on either side.
 */
export function logButtonListBottom(safeBottom: number, os: "ios" | "android", gap = 8): number {
  return Math.ceil(safeBottom + LOG_BUTTON_LIFT[os] + LOG_BUTTON.height + gap);
}
