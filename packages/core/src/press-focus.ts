// Which number field keeps the keyboard when the member taps one field and then another quickly (iOS).
//
// On iOS a tapped field takes the keyboard natively, at once. React Native's TextInput also asks for focus from
// JavaScript when the tap ends (its own onPress), and that request is what selects the figure (selectTextOnFocus).
// While JavaScript is busy (the keyboard coming up redraws the logger), that request can be handled hundreds of
// milliseconds late: after the member has tapped the next field and typed into it. Sent then, it pulls the keyboard back
// to the first field, so the next digit lands there (“0 reps · 125 kg”).
//
// The rule: a tap's request for focus is sent at once only when it is handled so soon after the tap ended that no other
// tap can have landed since. Otherwise it waits until what the phone has already reported has been handled, and is
// dropped if, since the tap began, another field took the keyboard or the field was closed. A field that took the
// keyboard with no request of its own to select it (the tap's request dropped or not yet sent, or a tap the app never
// saw) has its figure selected by the app instead, in a way the phone ignores once the member has typed into it.
//
// Pure: times are in milliseconds on one clock (the phone's uptime), `seq` counts the taps and focus changes the app has
// handled, in order.

/** Under this long between a tap ending and the app handling it, no second tap can have landed. */
export const RETAP_MIN_MS = 50;

/** How long a tap's late request waits, so what the phone has already reported is handled first. */
export const PRESS_FOCUS_WAIT_MS = 32;

/** The last focus change the app handled among the logger's number fields: which field, in what order, gained or lost. */
export type FocusMark = { owner: string; seq: number; focused: boolean };

/**
 * When a tap's request for focus is sent: "now" when the app handles the tap's end within RETAP_MIN_MS of it
 * (`releasedAt`, the phone's time for it, against `now`), else "later" (pressFocusLater). A time that cannot be compared
 * (missing, or after `now`) is "later", the safe side.
 */
export function pressFocusWhen(o: { releasedAt: number; now: number }): "now" | "later" {
  const lag = o.now - o.releasedAt;
  return Number.isFinite(lag) && lag >= 0 && lag < RETAP_MIN_MS ? "now" : "later";
}

/**
 * What a late request does, once the wait is over. `pressedSeq` is the order of the tap's start; `last` the last focus
 * change handled since (or before) it.
 * - "skip": since the tap began another field took the keyboard, or this one was closed. The member has moved on.
 * - "keep": this field took the keyboard on its own since the tap began; nothing to send (its figure is selected as it
 *   gains focus: selectOnFocus).
 * - "focus": nothing has changed since the tap began; send the request (it selects the figure).
 */
export function pressFocusLater(o: { owner: string; pressedSeq: number; last: FocusMark | null }): "skip" | "keep" | "focus" {
  if (!o.last || o.last.seq <= o.pressedSeq) return "focus";
  return o.last.owner === o.owner && o.last.focused ? "keep" : "skip";
}

/**
 * Whether the app selects the field's figure as it gains focus: only when no request of its own was sent for this focus
 * (a sent request selects it). The selection is made against what the app last heard the field hold, so the phone
 * ignores it if the member has typed since.
 */
export function selectOnFocus(requestSent: boolean): boolean {
  return !requestSent;
}
