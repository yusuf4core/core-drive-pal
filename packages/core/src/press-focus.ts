// Which number field keeps the keyboard when the member taps one field and then another quickly (iOS).
//
// On iOS a tapped field takes the keyboard natively, at once. React Native's TextInput also asks for focus from
// JavaScript when the tap ends (its own onPress), and that request is what selects the figure (selectTextOnFocus).
// While JavaScript is busy (the keyboard coming up redraws the logger), that request can be handled hundreds of
// milliseconds late: after the member has tapped the next field and typed into it. Sent then, it pulled the keyboard
// back to the first field, so the next digit landed there.
//
// The rule, with no waiting and no guess at how fast the phone is: a tap's request is sent only when the app handles it
// so soon after the tap ended that no other tap can have landed since. A late request is never sent. It is not needed:
// - A tap on a field without the keyboard has already given it the keyboard natively; the app selects its figure as it
//   gains focus instead (selectOnFocus), in a way the phone ignores once the member has typed into it.
// - A tap on the field that already has the keyboard: React Native does nothing with that request anyway (the field is
//   already the focused one), so dropping it changes nothing, and it can no longer pull the keyboard back if the member
//   has moved to another field meanwhile.
// A request that comes from no tap (Return moving to the next field, a screen reader) is sent at once, as before.
//
// Pure: times are in milliseconds on one clock (the phone's uptime).

/** Under this long between a tap ending and the app handling it, no second tap can have landed. */
export const RETAP_MIN_MS = 50;

/**
 * Whether a request for focus is sent. `press` is the tap that asked for it, with the phone's time for its end
 * (`releasedAt`); null when no tap asked (Return, a screen reader, the app). A tap's request is sent only when the app
 * handles it within RETAP_MIN_MS of the tap ending (`now`). A time that cannot be compared (missing, or after `now`)
 * is not sent, the safe side: the tap has focused the field natively already.
 */
export function sendsPressFocus(press: { releasedAt: number } | null, now: number): boolean {
  if (!press) return true;
  const lag = now - press.releasedAt;
  return Number.isFinite(lag) && lag >= 0 && lag < RETAP_MIN_MS;
}

/**
 * Whether the app selects the field's figure as it gains focus: only when no request of its own was sent for this focus
 * (a sent request selects it). The selection is made against what the app last heard the field hold, so the phone
 * ignores it if the member has typed since.
 */
export function selectOnFocus(requestSent: boolean): boolean {
  return !requestSent;
}
