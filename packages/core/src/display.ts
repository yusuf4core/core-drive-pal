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
 * Whether the message showing goes because the member signed out or another signed in (`before` and `after`, their
 * ids, null when signed out). A message shown to a member is about them, and its Undo writes as them: once they have
 * signed out it goes at once, whatever it is. A member's own session refreshing changes nothing, and a message shown
 * while no one was signed in (on the way to signing in) stays. A plain message shown as part of signing out or deleting
 * the account (`keep`, such as “Your account is deleted.”) stays by design, however close to the change it was shown;
 * one with an action never does.
 */
export function toastEndsOnMemberChange(before: string | null | undefined, after: string | null | undefined, shown?: { keep?: boolean; action?: boolean }): boolean {
  if (shown?.keep === true && shown.action !== true) return false;
  return before != null && before !== (after ?? null);
}

/**
 * Whether a message's action (Undo) may run when pressed: only for the member it was shown to (`shownTo`, their id,
 * null when no one was signed in) while that same member is signed in (`now`). Every write goes as whoever is signed in
 * when it is made, so an Undo pressed after another member signed in would put the first member's entry, or meal, into
 * the second's account. Then it does nothing and the message goes. This holds for every message with an action.
 */
export function toastActionAllowed(shownTo: string | null | undefined, now: string | null | undefined): boolean {
  return (shownTo ?? null) === (now ?? null);
}

/** The least a message's time runs on for after a finger lifts off it, so a slip off Undo leaves time to tap again. */
export const TOAST_AFTER_PRESS_MS = 1500;

/**
 * What a message's hide timer does while a finger is on the message or its action. Pressed in (`in`): the timer stops,
 * so a press that starts while the message shows always counts, however near its end. Released (`out`): it runs again
 * for what was left, and never less than TOAST_AFTER_PRESS_MS (a press that lands on the action has used it by then).
 * `remainingMs` is what was left when the press began; null when the message has no timer (an action with a screen
 * reader on: it stays until used, dismissed or replaced), and then a press changes nothing. Reduce Motion changes only
 * how a message moves, never how long it stays, so it changes nothing here either.
 */
export function toastTimerOnPress(o: { phase: "in" | "out"; remainingMs: number | null; reduceMotion?: boolean }): { stop: boolean; restartMs: number | null } {
  if (o.remainingMs === null || !Number.isFinite(o.remainingMs)) return { stop: false, restartMs: null };
  if (o.phase === "in") return { stop: true, restartMs: null };
  return { stop: false, restartMs: Math.max(o.remainingMs, TOAST_AFTER_PRESS_MS) };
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
 * After a toast goes, taps where it was are held this long, so a tap meant for Undo never lands on what was behind it
 * (a waitlist button, an entry). It covers the fade (160 ms), a reach for Undo already on its way as the message went
 * (seeing it go and stopping takes about a quarter of a second, the finger is often already moving), and a touch the
 * phone queued while the app was busy. One second covers those, and is short enough that a tap made on purpose after
 * the message has gone, on what was under it, rarely meets it: the member sees the screen first.
 */
export const TOAST_TAP_SHIELD_MS = 1000;

/**
 * How long taps where a toast was are held once it goes (TOAST_TAP_SHIELD_MS), or 0 for none. Nothing is held with
 * VoiceOver or TalkBack on: their taps go to the element in focus, chosen on purpose, and a held tap there would be a
 * double tap that does nothing. A toast with no action is held too: a tap on its words may be a late tap meant to
 * dismiss it.
 */
export function toastTapShieldMs(opts: { screenReader: boolean }): number {
  return opts.screenReader ? 0 : TOAST_TAP_SHIELD_MS;
}

/**
 * A toast placed among rows that may still be moving (the entry just removed, the list closing up, the page scrolling
 * back as it got shorter) is measured again each frame until two measures in a row agree, and only then shown, so it
 * is placed against the screen as it is, never against where things were. At most this many frames (about a tenth of
 * a second): after that it shows where the last measure put it.
 */
export const TOAST_SETTLE_FRAMES = 6;

/**
 * A food message on Fuel (“... logged to Breakfast”) is placed as the water messages are, with the meal the food went
 * to as the tap, once the new food is drawn in that meal. It waits at most this many frames (about half a second, while
 * the sheet is still sliding away) for that, then shows at the usual place, as before.
 */
export const FOOD_DRAWN_WAIT_FRAMES = 30;

/**
 * Whether the meal's rows show the food just logged: taller than they were when it was logged, or there were none
 * then and there are now. Until then the message is not placed, so it is never placed against the meal as it was.
 */
export function mealRowsGrew(before: { top: number; bottom: number } | null | undefined, now: { top: number; bottom: number } | null | undefined): boolean {
  if (!now) return false;
  if (!before) return true;
  return now.bottom - now.top > before.bottom - before.top + 0.5;
}

/**
 * Whether a food message is placed among Fuel's rows: only with Fuel the tab under the sheet, and only for food
 * logged to the day Fuel shows. From Today, or for another day, it shows at the usual place, as before.
 */
export function foodPlacedOnFuel(p: { fuelInFront: boolean; dates: readonly string[]; shown: string }): boolean {
  return p.fuelInFront && p.dates.length > 0 && p.dates.every((d) => d === p.shown);
}

/**
 * Whether a toast still waiting to be placed (TOAST_SETTLE_FRAMES) shows now: the last two measures agree to within
 * half a point, or `frames` have passed since it was asked for. Measures are the edges of what it keeps clear of, in
 * any shape, compared as numbers; none measured both times counts as agreeing.
 */
export function toastPlacementSettled(previous: unknown, next: unknown, frames: number): boolean {
  if (frames >= TOAST_SETTLE_FRAMES) return true;
  if (frames < 1) return false;
  const numbers = (v: unknown): number[] => {
    if (typeof v === "number") return [v];
    if (Array.isArray(v)) return v.flatMap(numbers);
    if (v && typeof v === "object") return Object.keys(v).sort().flatMap((k) => numbers((v as Record<string, unknown>)[k]));
    return [];
  };
  const a = numbers(previous);
  const b = numbers(next);
  return a.length === b.length && a.every((n, i) => (Number.isFinite(n) && Number.isFinite(b[i]!) ? Math.abs(n - b[i]!) <= 0.5 : Object.is(n, b[i])));
}

/** Keyboards that are number pads: from iOS 26 their Return key floats above the keyboard, not on it. */
export const NUMBER_PAD_TYPES: readonly string[] = ["number-pad", "decimal-pad", "numeric", "phone-pad"];
/** The floating Return key's height and the space around it, above the keyboard's top edge. */
export const FLOATING_RETURN_ROOM = 64;

/**
 * The space under a sheet's pinned button (Add) while a number pad's field is focused and the keyboard itself is not
 * drawn (a hardware keyboard, or the software one hidden): only the floating Return key shows then, at the bottom of
 * the screen, and the button goes above it, whole. `base` is the usual space (the safe area); no floating key, as before.
 */
export function pinnedFooterBottom(p: { base: number; floatingReturn: boolean; focused: boolean }): number {
  return p.floatingReturn && p.focused ? Math.max(p.base, FLOATING_RETURN_ROOM) : p.base;
}

/** How long the pinned button takes to move to or from that room: the keyboard's own time, so they move together. */
export const PINNED_FOOTER_ROOM_MS = 250;

/** The time the pinned button takes to make room (pinnedFooterBottom): none with Reduce Motion, where it moves at once. */
export function pinnedFooterRoomMs(still: boolean): number {
  return still ? 0 : PINNED_FOOTER_ROOM_MS;
}

/**
 * Whether a keyboard of this type shows the floating Return key (`floatingReturn`: iOS 26 on). The key is there only
 * when the field asks for one (`returnKeyType`, as Next or Done): `null` is a field known to have none (the sign-up code
 * boxes), left out is a field not known, which counts as having one.
 */
export function hasFloatingReturn(keyboardType: string | null | undefined, floatingReturn: boolean, returnKeyType?: string | null): boolean {
  return floatingReturn && returnKeyType !== null && NUMBER_PAD_TYPES.includes(keyboardType ?? "");
}

/** What a keyboard scroll view keeps clear: `gap` under the focused field, `extra` scroll room past the keyboard. */
export type KeyboardRoom = { gap: number; extra: number };

/**
 * The room a keyboard scroll view keeps while a field is focused.
 *
 * Normally `base`: clear space under the field for the button that usually follows it.
 *
 * The floating Return key of a number pad (iOS 26 on) sits in a band just above the keyboard and takes every tap in
 * that band, across the full width. So while it is up, the end of the form (`toFormEnd`, from the field's bottom to the
 * bottom of the form's last item, its button) is kept `FLOATING_RETURN_ROOM` above the keyboard: the gap under the
 * field grows by that distance, and the scroll view gets that much more room so the form can scroll that far. A field
 * high on the screen is lifted with its button; one already low enough does not move.
 *
 * The field itself always stays in view: the gap is never more than `maxGap` (the space between the top of the visible
 * area and the keyboard, less the field). Where the end of the form cannot be cleared within that (a long form, such as
 * the workout logger), only the button straight after the field is kept clear (`base` and the key's room). Unknown
 * distances do the same.
 */
export function keyboardRoom(o: { base: number; keyboardType: string | null | undefined; floatingReturn: boolean; returnKeyType?: string | null; toFormEnd?: number | null; maxGap?: number | null }): KeyboardRoom {
  const { base } = o;
  if (!hasFloatingReturn(o.keyboardType, o.floatingReturn, o.returnKeyType)) return { gap: base, extra: 0 };
  const extra = FLOATING_RETURN_ROOM;
  const fallback = o.maxGap == null ? base + extra : Math.max(base, Math.min(base + extra, o.maxGap));
  if (o.toFormEnd == null || !Number.isFinite(o.toFormEnd)) return { gap: fallback, extra };
  const want = Math.max(base, Math.ceil(Math.max(0, o.toFormEnd)) + extra);
  if (o.maxGap != null && want > o.maxGap) return { gap: fallback, extra };
  return { gap: want, extra };
}

/** The most the gap under a field can be with the field still fully below the top of the visible area. */
export function keyboardMaxGap(o: { windowHeight: number; keyboardHeight: number; fieldHeight: number; visibleTop: number }): number {
  return Math.floor(o.windowHeight - o.keyboardHeight - o.fieldHeight - o.visibleTop);
}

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

type Edges = { top: number; bottom: number };

/**
 * A `clearOf` for a toast that must keep clear of several rows of chips and of a figure they change (clearOfRows):
 * `rows` the chips (Fuel's Glass and Bottle, and the water entries), `keep` what the toast must never hide (the water
 * total and its bar), `under` the bottom edge of the screen's bar, in the window. `soft` is what it keeps clear of
 * whenever there is room (the line saying how much of the total came from 4Core cans), given up only when no place
 * clears it as well. `within` is the top of the part of the screen the toast tries first (the water card's top).
 * `lastRows` are rows it keeps clear of like `rows`, but that give way before `keep` and `rows` when the screen is so
 * full that no place clears them all (the Drinks rows), and `label` a heading kept clear of like `keep` that gives way
 * before them (the water card's heading with its percentage). `top` and `bottom` span the rows, so code that knows only plain edges still keeps
 * clear of them. A food message on Fuel also gives `card`, the meal card it is about (its buttons, rows and “Copy from
 * yesterday”), which it sits just above or just below, and `beside`, every other meal card (otherMealCards), never covered while a place clear of them is free, as `rows`.
 */
export type ClearOfRows = Edges & { rows: Edges[]; keep?: Edges; under?: number; soft?: Edges[]; within?: number; lastRows?: Edges[]; label?: Edges; card?: Edges; beside?: Edges[] };

/**
 * Where a toast sits (its distance from the bottom of the view it is drawn in) when it must keep clear of the buttons
 * that showed it, such as Fuel's Glass and Bottle, so a quick second tap lands on the button, not the toast. `bottom`
 * is the usual place, `clearOf` the buttons' top and bottom edges in the window, and `containerBottom` the bottom edge
 * of the toast's own view, measured in the window the same way. On iOS that view is the whole window; on Android it
 * can end above the window's bottom (3-button navigation), and measuring it keeps the two in one frame, so the toast
 * still lands above the buttons. If the toast there would cover them it goes just above them, `gap` clear; if they are
 * so near the top that it would not fit above them, it stays where it is. A `clearOf` from clearOfRows follows
 * toastBottomAmongRows instead.
 */
export function toastBottomClearOf(p: { containerBottom: number; bottom: number; toastHeight: number; clearOf?: (Edges & Partial<Omit<ClearOfRows, keyof Edges>>) | null; topLimit?: number; gap?: number }): number {
  const { containerBottom: h, bottom, toastHeight, clearOf } = p;
  if (clearOf?.rows && h > 0) return toastBottomAmongRows({ ...p, clearOf: clearOf as ClearOfRows });
  if (!clearOf || !(h > 0) || !(clearOf.bottom > clearOf.top)) return bottom;
  const toastTop = h - bottom - toastHeight;
  const toastBottom = h - bottom;
  if (clearOf.bottom <= toastTop || clearOf.top >= toastBottom) return bottom;
  const above = h - clearOf.top + (p.gap ?? 8);
  return h - above - toastHeight < (p.topLimit ?? 0) ? bottom : above;
}

/**
 * Where a water message (Added or Removed) sits among the rows it keeps clear of, so the next tap lands on what the
 * member meant, never on the message or on something it hid, and the total stays in view. Only the part of each row
 * that is on screen counts (between the bar, `under`, and the bottom). What gives way, most protected first:
 * - `rows` (the water buttons and the entries a member taps): never covered while any place under the bar clears them;
 * - `keep` (the total and its bar): the same, giving way only to keep `rows` clear;
 * - `lastRows` (the Drinks rows, which open a drink to edit): the same, giving way only to keep `keep` and `rows` clear;
 * - `label` (the card's heading with its percentage): the same, giving way first where the screen is so full that no
 *   place clears all of these: it is words, where a tap meant for Undo just after the message goes changes nothing;
 * - `soft`, in order, most protected first (the entries' hint, the can line, the Drinks heading): words only, never a
 *   target, back when the message goes. The last gives way first, one at a time, before the message moves further.
 * Where, nearest the tap first: the usual place when it covers nothing; else the nearest place above it inside the
 * area it belongs to (`within`, the water card's top), just above or below a row, a figure or a line, `gap` clear;
 * else, with every `soft` line kept again, the nearest place above that area (just above the card when its top is on
 * screen) and up to just under the bar. Only when no place under the bar clears `rows`, `keep`, `lastRows` and `label`
 * does one of them give way, the least protected first, the same search run again without it (toastNoClearPlace
 * says when); with none at all, it sits just under the bar. The same layout always gives the same place.
 * With a `card` (a food message on Fuel), after the usual place it tries just above the card, then just below it, with
 * the same order of what gives way; then the usual place again when all it covers lies inside its own meal's card
 * (still next to its meal; everything else in the first tier stays clear, the water buttons and entries above all);
 * and only then the search above, by the same order, so it is never put far from its meal while a place near it, or
 * the usual one, is free. `beside` counts as `rows` throughout.
 */
export function toastBottomAmongRows(p: { containerBottom: number; bottom: number; toastHeight: number; clearOf: ClearOfRows; topLimit?: number; gap?: number }): number {
  const { containerBottom: h, bottom: usual, toastHeight: th } = p;
  const placed = toastPlaceAmongRows(p);
  if (placed !== null) return placed;
  // Just under the bar, and never off the top of the screen, whatever the bar's edge said.
  const top = Math.max(p.clearOf.under ?? 0, p.topLimit ?? 0);
  return Number.isFinite(top) ? Math.max(0, Math.min(h - (top + (p.gap ?? 8) + th), h - th)) : usual;
}

/**
 * True when no place under the bar keeps a water message clear of its `rows`, `keep`, `lastRows` and `label`
 * (toastBottomAmongRows), so one of them gives way. For tests and the layouts reported in the pull request.
 */
export function toastNoClearPlace(p: { containerBottom: number; bottom: number; toastHeight: number; clearOf: ClearOfRows; topLimit?: number; gap?: number }): boolean {
  return toastPlaceAmongRows(p, 0) === null;
}

function toastPlaceAmongRows(p: { containerBottom: number; bottom: number; toastHeight: number; clearOf: ClearOfRows; topLimit?: number; gap?: number }, givenWay = 3): number | null {
  const { containerBottom: h, bottom: usual, toastHeight: th, clearOf } = p;
  const gap = p.gap ?? 8;
  const top = Math.max(clearOf.under ?? 0, p.topLimit ?? 0);
  const onScreen = (e: Edges | undefined): Edges | null => {
    if (!e || !Number.isFinite(e.top) || !Number.isFinite(e.bottom)) return null;
    const cut = { top: Math.max(e.top, top), bottom: Math.min(e.bottom, h) };
    return cut.bottom > cut.top ? cut : null;
  };
  const chips = [...clearOf.rows, ...(clearOf.beside ?? [])].map(onScreen).filter((e): e is Edges => e !== null);
  const keep = onScreen(clearOf.keep);
  const last = (clearOf.lastRows ?? []).map(onScreen).filter((e): e is Edges => e !== null);
  const label = onScreen(clearOf.label);
  // With no row on screen the usual place is kept, as before; the Drinks rows and the heading count as rows here.
  if (!chips.length && !last.length && !label) return usual;
  const kept = keep ? [keep] : [];
  // What must stay clear, then with the heading given way, then the Drinks rows, then the total.
  const tiers = [[...chips, ...kept, ...last, ...(label ? [label] : [])], [...chips, ...kept, ...last], [...chips, ...kept], chips].slice(0, givenWay + 1);
  const soft = (clearOf.soft ?? []).map(onScreen).filter((e): e is Edges => e !== null);
  const usualEdge = h - usual;
  // The highest a message may go at first: under the bar, and not above the area it belongs to.
  const area = Math.max(top, clearOf.within !== undefined && Number.isFinite(clearOf.within) ? clearOf.within : -Infinity);
  // The place nearest the usual one, no higher than `ceiling`, that covers none of `blocked`, or null.
  const placeClearOf = (blocked: Edges[], ceiling: number): number | null => {
    // A toast whose bottom edge is at `edge` (window y) covers none of them.
    const clear = (edge: number) => blocked.every((e) => e.bottom <= edge - th || e.top >= edge);
    if (clear(usualEdge)) return usual;
    const places = [...blocked.flatMap((e) => [e.top - gap, e.bottom + gap + th]), ceiling + gap + th]
      .filter((edge) => edge <= usualEdge && edge - th >= ceiling + gap && clear(edge));
    return places.length ? h - Math.max(...places) : null;
  };
  // A food message: next to its meal card, else the usual place, before anywhere further away.
  const card = onScreen(clearOf.card);
  if (card) {
    const fits = (edge: number, blocked: Edges[]) => edge <= usualEdge && edge - th >= top + gap && blocked.every((e) => e.bottom <= edge - th || e.top >= edge);
    if (fits(usualEdge, [...tiers[0]!, ...soft])) return usual;
    for (const [given, hard] of tiers.entries()) {
      for (let lines = given ? 0 : soft.length; lines >= 0; lines--) {
        for (const edge of [card.top - gap, card.bottom + gap + th]) if (fits(edge, [...hard, ...soft.slice(0, lines)])) return h - edge;
      }
    }
    // The usual place when all it covers is this meal's own card: it is still by its meal. Everything else stays clear
    // (the water buttons and entries above all), or the search below decides.
    const inCard = (e: Edges) => e.top >= card.top && e.bottom <= card.bottom;
    if (fits(usualEdge, tiers[0]!.filter((e) => !inCard(e)))) return usual;
  }
  // Inside the area, the soft lines giving way one at a time, the last first; then above it, all kept again. Once
  // something more than words has to give way, every word line has given way first, so the message sits as near the
  // tap as it can and Undo lands over words, not over the row or figures it covers.
  for (const [given, hard] of tiers.entries()) {
    for (const ceiling of area > top ? [area, top] : [top]) {
      for (let lines = given ? 0 : soft.length; lines >= 0; lines--) {
        const found = placeClearOf([...hard, ...soft.slice(0, lines)], ceiling);
        if (found !== null) return found;
      }
    }
  }
  return null;
}

/**
 * How a toast comes in and goes. `still`: Reduce Motion (or the app's Reduce animations) is on, so it simply appears
 * and goes, with nothing moving or fading. `placed`: it was placed clear of buttons or rows (a `clearOf`), so it fades in
 * and out where it sits, never rising into place over the row below it. `measured`: it will be placed once the screen
 * settles (a measure, as Removed is), so it is treated as placed from its first frame: its entrance is picked when it is
 * first drawn, before the placement is known. Otherwise it rises a little as it fades in.
 */
export function toastMotion(p: { placed: boolean; still: boolean; measured?: boolean }): "none" | "fade" | "rise" {
  if (p.still) return "none";
  return p.placed || p.measured === true ? "fade" : "rise";
}

/**
 * A window edge read from a route value, held to the screen: from 0 to `max` (the window's height). Route values can be
 * typed by hand into a link, so a huge or negative one must not put a message off screen.
 */
export function routeEdge(value: number, max: number): number {
  const limit = Number.isFinite(max) && max > 0 ? max : Infinity;
  return Math.max(0, Math.min(value, limit));
}

/** The lowest a screen's bar can end, as a share of the window: a bar never reaches past the middle of the screen. */
export const BAR_EDGE_MAX_SHARE = 0.5;

/**
 * The water entries as they will be once one is removed, for the Removed message: the chip tapped is gone when the
 * message shows, so it is not a chip to keep clear of. `chips` are every entry's edges in the window, keyed by entry,
 * in any order. In a wrapping row the chips after a removed one only move up or along, so the entries left stay within
 * the top of the row and the lowest bottom of the chips left. With none left (or none measured), undefined.
 */
export function chipsAfterRemoval(chips: Array<{ key: string; edges?: Edges | null }>, removedKey: string): Edges | undefined {
  const measured = chips.filter((c): c is { key: string; edges: Edges } => !!c.edges && Number.isFinite(c.edges.top) && Number.isFinite(c.edges.bottom) && c.edges.bottom > c.edges.top);
  const left = measured.filter((c) => c.key !== removedKey);
  if (!left.length) return undefined;
  return { top: Math.min(...measured.map((c) => c.edges.top)), bottom: Math.max(...left.map((c) => c.edges.bottom)) };
}

/**
 * The water entries as they will be once one is added, for the Added message: the new chip goes after the last one,
 * on its line or on a new line below it as tall as the last chip, `rowGap` apart. So the entries stay within the top of
 * the row and one line below the lowest chip. With none measured, the first entry's place: `first` is an unseen copy of
 * the entries' block (its hint and one chip) whose bottom edge is where the card's content ends now, and the new block
 * opens below it, `blockGap` apart, as tall as the copy. With neither measured, undefined.
 */
export function chipsAfterAdding(chips: Array<Edges | null | undefined>, rowGap: number, first?: { block?: Edges | null; blockGap: number }): Edges | undefined {
  const measured = chips.filter((e): e is Edges => !!e && Number.isFinite(e.top) && Number.isFinite(e.bottom) && e.bottom > e.top);
  if (!measured.length) {
    const b = first?.block;
    if (!b || !Number.isFinite(b.top) || !Number.isFinite(b.bottom) || !(b.bottom > b.top)) return undefined;
    const top = b.bottom + Math.max(0, first?.blockGap ?? 0);
    return { top, bottom: top + (b.bottom - b.top) };
  }
  const last = measured.reduce((a, b) => (b.bottom > a.bottom || (b.bottom === a.bottom && b.top < a.top) ? b : a));
  return { top: Math.min(...measured.map((e) => e.top)), bottom: last.bottom + Math.max(0, rowGap) + (last.bottom - last.top) };
}

/**
 * The `clearOf` for chips in several rows, such as Fuel's Glass and Bottle and the water entries under them, with the
 * figure they change (`keep`, the water total and its bar) and the bar's bottom edge (`under`): see
 * toastBottomAmongRows. Rows not measured are left out; with none measured, undefined (the toast shows in its usual
 * place).
 */
export function clearOfRows(rows: Array<Edges | null | undefined>, more: { keep?: Edges | null; under?: number; soft?: Array<Edges | null | undefined>; within?: number; lastRows?: Array<Edges | null | undefined>; label?: Edges | null; card?: Edges | null; beside?: Array<Edges | null | undefined> } = {}): ClearOfRows | undefined {
  const measured = rows.filter(isEdges);
  if (!measured.length) return undefined;
  const lastRows = (more.lastRows ?? []).filter(isEdges).map((r) => ({ top: r.top, bottom: r.bottom }));
  const all = [...measured, ...lastRows];
  const keep = isEdges(more.keep) ? { top: more.keep.top, bottom: more.keep.bottom } : undefined;
  const soft = (more.soft ?? []).filter(isEdges).map((r) => ({ top: r.top, bottom: r.bottom }));
  return {
    top: Math.min(...all.map((r) => r.top)),
    bottom: Math.max(...all.map((r) => r.bottom)),
    rows: measured.map((r) => ({ top: r.top, bottom: r.bottom })),
    ...(keep ? { keep } : {}),
    ...(more.under !== undefined && Number.isFinite(more.under) ? { under: more.under } : {}),
    ...(soft.length ? { soft } : {}),
    ...(more.within !== undefined && Number.isFinite(more.within) ? { within: more.within } : {}),
    ...(lastRows.length ? { lastRows } : {}),
    ...(isEdges(more.label) ? { label: { top: more.label.top, bottom: more.label.bottom } } : {}),
    ...(isEdges(more.card) ? { card: { top: more.card.top, bottom: more.card.bottom } } : {}),
    ...((more.beside ?? []).some(isEdges) ? { beside: (more.beside ?? []).filter(isEdges).map((r) => ({ top: r.top, bottom: r.bottom })) } : {}),
  };
}

/** The edges that span every measured part (a meal card from its buttons, rows and “Copy from yesterday”), or undefined. */
export function edgesSpan(parts: Array<Edges | null | undefined>): Edges | undefined {
  const measured = parts.filter(isEdges);
  if (!measured.length) return undefined;
  return { top: Math.min(...measured.map((e) => e.top)), bottom: Math.max(...measured.map((e) => e.bottom)) };
}

/**
 * Every other meal card among `cards` (every meal card on Fuel, the card itself included): those wholly above or
 * wholly below `card`. A food message keeps clear of them as of its own meal (ClearOfRows' `beside`), so it never
 * covers another meal while a place clear of them all is free.
 */
export function otherMealCards(cards: Array<Edges | null | undefined>, card: Edges): Edges[] {
  return cards.filter(isEdges).filter((e) => e.bottom <= card.top || e.top >= card.bottom);
}

/** Edges that were measured: two finite numbers, top above bottom. */
function isEdges(r: Edges | null | undefined): r is Edges {
  return !!r && Number.isFinite(r.top) && Number.isFinite(r.bottom) && r.bottom > r.top;
}

/**
 * A `clearOf` carried to a sheet as two route values (Fuel's Custom opens the water sheet, whose toast shows once it
 * closes, over Fuel's Glass and Bottle). Anything that is not two numbers, top above bottom, is no `clearOf`. With
 * `windowHeight`, each edge is held to the screen (routeEdge), so an edge typed into a link cannot be off it.
 */
export function clearOfFromParams(top: unknown, bottom: unknown, windowHeight?: number): Edges | undefined {
  const read = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
  const hold = (n: number) => (windowHeight === undefined || !Number.isFinite(n) ? n : routeEdge(n, windowHeight));
  const t = hold(read(top));
  const b = hold(read(bottom));
  return Number.isFinite(t) && Number.isFinite(b) && b > t ? { top: t, bottom: b } : undefined;
}

/**
 * A clearOfRows carried to a sheet as one route value, so Custom's Added message (shown once the water sheet closes)
 * keeps clear of the same chips and total as Glass and Bottle. Whole points: rows as "top,bottom" joined by ";", then
 * "|" and the kept figure (or nothing), then "|" and the bar's edge (or nothing); and, only when there are any, "|"
 * and the soft lines joined by ";", then "|" and the top of the area (`within`, or nothing), then, only when there are
 * any, "|" and the rows that give way last (`lastRows`), then "|" and the heading (`label`, or nothing). None when there is nothing to keep clear of.
 */
export function clearOfRowsParams(c: ClearOfRows | null | undefined): { clearRows: string } | Record<string, never> {
  if (!c || !c.rows.length) return {};
  const pair = (e: Edges) => `${Math.round(e.top)},${Math.round(e.bottom)}`;
  const parts = [c.rows.map(pair).join(";"), c.keep ? pair(c.keep) : "", c.under !== undefined ? String(Math.round(c.under)) : ""];
  if (c.soft?.length || c.within !== undefined || c.lastRows?.length || c.label) parts.push((c.soft ?? []).map(pair).join(";"), c.within !== undefined ? String(Math.round(c.within)) : "");
  if (c.lastRows?.length || c.label) parts.push((c.lastRows ?? []).map(pair).join(";"), c.label ? pair(c.label) : "");
  return { clearRows: parts.join("|") };
}

/**
 * The clearOfRows from clearOfRowsParams. Anything malformed is left out; with no row left, undefined. With
 * `windowHeight`, every edge is held to the screen (routeEdge), a row wholly off it is left out, and the bar's edge is
 * held to the top half (BAR_EDGE_MAX_SHARE), so values typed into a link cannot put the message off screen.
 */
export function clearOfRowsFromParams(value: unknown, windowHeight?: number): ClearOfRows | undefined {
  if (typeof value !== "string" || value === "") return undefined;
  const [rowsPart = "", keepPart = "", underPart = "", softPart = "", withinPart = "", lastPart = "", labelPart = ""] = value.split("|");
  const hold = (n: number, max = windowHeight) => (max === undefined || !Number.isFinite(n) ? n : routeEdge(n, max));
  const edges = (s: string): Edges | undefined => {
    const [t, b] = s.split(",").map((n) => hold(n.trim() === "" ? NaN : Number(n)));
    return Number.isFinite(t) && Number.isFinite(b) && b! > t! ? { top: t!, bottom: b! } : undefined;
  };
  const under = hold(underPart.trim() === "" ? NaN : Number(underPart), windowHeight === undefined ? undefined : windowHeight * BAR_EDGE_MAX_SHARE);
  const within = hold(withinPart.trim() === "" ? NaN : Number(withinPart));
  return clearOfRows(rowsPart.split(";").map(edges), { keep: edges(keepPart) ?? null, ...(Number.isFinite(under) ? { under } : {}), soft: softPart.split(";").map(edges), ...(Number.isFinite(within) ? { within } : {}), lastRows: lastPart.split(";").map(edges), label: edges(labelPart) ?? null });
}

/** The route values for clearOfFromParams, or none when there is nothing to keep clear of. */
export function clearOfParams(edges: Edges | null | undefined): { clearTop: string; clearBottom: string } | Record<string, never> {
  return edges && edges.bottom > edges.top ? { clearTop: String(Math.round(edges.top)), clearBottom: String(Math.round(edges.bottom)) } : {};
}

// ---------------------------------------------------------------- Macro boxes

/** How many macro boxes (calories, protein, carbs, fat) share a row at this text size: 4, then 2, then 1. */
export function macroBoxColumns(fontScale: number): 1 | 2 | 4 {
  if (fontScale >= MACRO_ONE_COLUMN_FROM) return 1;
  return fontScale >= MINIMAL_BACK_FROM ? 2 : 4;
}
/** From this text size each macro box takes a row of its own, so a four-figure number always shows whole. */
export const MACRO_ONE_COLUMN_FROM = 2;
