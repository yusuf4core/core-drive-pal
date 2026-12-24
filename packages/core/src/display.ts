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

/**
 * Whether a line of words and a short figure beside it (the coach's "not medical advice" line and its uses left) sit
 * one above the other at this text size: from the accessibility sizes on, so the words take the full width.
 */
export function stackBesideFigure(fontScale: number): boolean {
  return fontScale >= ACCESSIBILITY_TEXT_SCALE;
}

/**
 * The text size from which a native Back button shows its chevron alone. iOS reports about 1.12 at xLarge and 1.24 at
 * xxLarge; from xxLarge the back title beside a screen's title is cut to "…" on a small phone, which says nothing.
 */
export const MINIMAL_BACK_FROM = 1.2;

/** Whether a screen's native Back button shows only its chevron (the minimal display mode) at this text size. */
export function minimalBackButton(fontScale: number): boolean {
  return fontScale >= MINIMAL_BACK_FROM;
}

/** How far the button's bottom edge sits above the safe area: just over the tab bar, which is taller on Android. */
export const LOG_BUTTON_LIFT = { ios: 60, android: 86 } as const;

/** Clear space between a tab's last item, scrolled to the end, and the top of the + button: room to read the row. */
export const LIST_END_GAP = 20;

/**
 * The + button's top, measured from the bottom of the screen, plus a gap: the height a tab's last item must clear.
 */
export function logButtonListBottom(safeBottom: number, os: "ios" | "android", gap = LIST_END_GAP): number {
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

/** The keyboard spacer at the end of a `Screen` list (layout mode) is 1 high while the keyboard is down. */
export const KEYBOARD_SPACER = 1;

/**
 * Bottom padding for a `Screen` list whose children are `gap` apart. While the screen is in front, the keyboard
 * spacer follows the last child and brings one more gap and its own height, so the padding gives that back: the list
 * ends in the same place, in front or not.
 */
export function keyboardSpacerPadding(bottom: number, gap: number, spacer: boolean): number {
  return spacer ? Math.max(0, bottom - gap - KEYBOARD_SPACER) : bottom;
}

/**
 * How long a toast stays, in milliseconds. A plain message stays 3 seconds and one with an action (such as Undo)
 * 5. With VoiceOver or TalkBack on, reading and reaching the action takes longer, so a plain message stays 8 seconds
 * and one with an action stays until it is used, dismissed or replaced (null: no timer). An action shown as a sheet
 * closes (Undo after a log) stays 8 seconds: the first second or so goes on the sheet sliding away.
 */
export function toastDuration(opts: { action: boolean; screenReader: boolean; requested?: number; afterSheet?: boolean }): number | null {
  if (opts.screenReader) return opts.action ? null : Math.max(opts.requested ?? 0, 8000);
  if (opts.action && opts.afterSheet) return Math.max(opts.requested ?? 0, TOAST_AFTER_SHEET_MS);
  return opts.requested ?? (opts.action ? 5000 : 3000);
}

/** How long an action toast shown as a sheet closes stays. */
export const TOAST_AFTER_SHEET_MS = 8000;

/** A toast shown this long before the screen changes belongs to the screen that was left. */
export const TOAST_SETTLE_MS = 1000;

/**
 * Whether a toast goes when the member moves to another screen. A plain message that has been up a while is about
 * the screen they left, and on the next one it would sit over its buttons, so it goes. One shown on the way there
 * (“Saved” as a sheet closes) stays, and so does one with an action such as Undo, which stays reachable for its time.
 * An error (“Could not add water”) stays for its full time too: the member may not have read it before moving on.
 */
export function toastEndsOnRouteChange(opts: { action: boolean; error?: boolean; shownForMs: number }): boolean {
  return !opts.action && !opts.error && opts.shownForMs >= TOAST_SETTLE_MS;
}

/**
 * Whether a message that comes after a wait (a pull to refresh that failed) still shows: only on the screen where the
 * wait began. Once the member has moved on it is about a screen they left, and would land on the next one (over a
 * sheet’s buttons), so it is dropped. Errors included: this one says nothing the next screen needs.
 */
export function toastAfterWaitShows(startedOn: string | undefined, now: string | undefined): boolean {
  return startedOn === now;
}

/**
 * After a toast goes, taps where it was are held this long (its fade, and a late reach for its action), so a tap meant
 * for Undo never lands on the card behind it.
 */
export const TOAST_TAP_SHIELD_MS = 600;

/** A font one step heavier, for the phone's Bold Text setting. Families not listed are left as they are. */
export const BOLDER_FONT: Readonly<Record<string, string>> = {
  Geist_400Regular: "Geist_600SemiBold",
  Geist_500Medium: "Geist_700Bold",
  Geist_600SemiBold: "Geist_700Bold",
  Geist_700Bold: "Geist_800ExtraBold",
  Saira_600SemiBold: "Saira_700Bold",
  Saira_700Bold: "Saira_800ExtraBold",
};

/** The medium sheet height, as a share of the tallest a sheet can be. */
export const SHEET_MEDIUM = 0.5;

/**
 * Where a sheet sized to its content rests: the medium detent when everything fits in it, else just tall enough for
 * the content, else full height (and the content scrolls). Heights in points; `max` is the tallest the sheet can be.
 */
export function fitSheetDetents(content: number, max: number): number[] {
  if (!(max > 0) || !(content > 0)) return [SHEET_MEDIUM];
  const share = content / max;
  if (share <= SHEET_MEDIUM) return [SHEET_MEDIUM];
  if (share >= 1) return [1];
  // Rounded up to a hundredth, so the content is never a sliver short.
  return [Math.min(1, Math.ceil(share * 100) / 100)];
}

/**
 * Label and value rows in one group (macros, the Energy core's parts) share a layout: if any row's label and value do
 * not fit side by side in the width, with the gap between them, every row in the group puts its value on a line of
 * its own. Widths are in points; a row with no value (numbers hidden) never needs to stack.
 */
export function stackLabelRows(rows: ReadonlyArray<{ label: number; value: number }>, width: number, gap: number): boolean {
  if (width <= 0) return false;
  return rows.some((r) => r.value > 0 && r.label + gap + r.value > width);
}

// ---------------------------------------------------------------- Toasts

/** How far a toast sits above the bottom of the screen's safe area: over the tab bar and clear of + Log. */
export const TOAST_LIFT = 96;
/** A one-line toast with Undo: the 44 pt Undo target and the pill's padding above and below it. */
export const TOAST_HEIGHT = 52;
/** The most characters of a food's name a “logged” toast shows. A longer name ends in “…”; the rest never shortens. */
export const TOAST_NAME_MAX = 24;

/**
 * A food's name as a toast says it: whole up to TOAST_NAME_MAX characters, then cut with “…”, so a long name never
 * pushes the action words or Undo out of the pill at large text sizes.
 */
export function toastName(name: string, max = TOAST_NAME_MAX): string {
  const chars = [...name.trim()];
  if (chars.length <= max) return chars.join("");
  return `${chars.slice(0, Math.max(1, max - 1)).join("").trimEnd()}…`;
}

/**
 * Whether a toast's action (Undo) goes under its words rather than beside them: from the accessibility text sizes,
 * where beside them the words would wrap to a narrow column of many lines.
 */
export function toastStacked(fontScale: number): boolean {
  return fontScale >= ACCESSIBILITY_TEXT_SCALE;
}

/**
 * Bottom padding for a tab's list whose last item is a button that shows a toast (Fuel's 4Core Fuel card), so at the
 * end of the list that button sits above the toast, not under it. `screenSafeBottom` is the screen's own bottom safe
 * area (where the toast measures from), `tabSafeBottom` the tab's, which counts the tab bar. Never less than `padding`.
 */
export function toastClearPadding(padding: number, screenSafeBottom: number, tabSafeBottom: number, gap = 8): number {
  return Math.max(padding, Math.ceil(screenSafeBottom + TOAST_LIFT + TOAST_HEIGHT + gap - tabSafeBottom));
}

// ---------------------------------------------------------------- Macro boxes

/** How many macro boxes (calories, protein, carbs, fat) share a row at this text size: 4, then 2, then 1. */
export function macroBoxColumns(fontScale: number): 1 | 2 | 4 {
  if (fontScale >= MACRO_ONE_COLUMN_FROM) return 1;
  return fontScale >= MINIMAL_BACK_FROM ? 2 : 4;
}
/** From this text size each macro box takes a row of its own, so a four-figure number always shows whole. */
export const MACRO_ONE_COLUMN_FROM = 2;
