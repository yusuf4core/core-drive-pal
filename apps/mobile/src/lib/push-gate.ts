// One push at a time from a screen's rows. While a screen slides in, the screen underneath still takes taps, so a
// second tap on a row (or on whatever row sits under the new screen's button) pushed a second screen on top: Units and
// formats twice, and Back seemed to do nothing. Pure, so it is tested without React (tests/push-gate.test.ts).

/**
 * How long after a push further pushes from the same screen are ignored while the screen is still in front. The
 * screen loses focus as soon as the push renders (before the slide starts), and that is what holds it for the whole
 * slide; this only covers the gap between the tap and that render, kept generous for a slow phone. It never holds a
 * screen that has come back into front: refocused() clears it.
 */
export const PUSH_GAP_MS = 800;

export type PushGate = { lastAt: number | null };

/**
 * Whether a tap may push now. Never while the screen is not the one in front (a screen is already sliding in over
 * it, or it is covered), and never within PUSH_GAP_MS of this screen's last push while it has stayed in front.
 */
export function mayPush(gate: PushGate, now: number, focused: boolean): boolean {
  if (!focused) return false;
  return gate.lastAt === null || now - gate.lastAt >= PUSH_GAP_MS || now < gate.lastAt;
}

/** Records a push that went ahead. */
export function pushed(gate: PushGate, now: number): void {
  gate.lastAt = now;
}

/** The screen is back in front (Back, a swipe back): its next tap pushes at once, however soon. */
export function refocused(gate: PushGate): void {
  gate.lastAt = null;
}
