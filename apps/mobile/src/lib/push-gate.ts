// One push at a time from a screen's rows. While a screen slides in, the screen underneath still takes taps, so a
// second tap on a row (or on whatever row sits under the new screen's button) pushed a second screen on top: Units and
// formats twice, and Back seemed to do nothing. Pure, so it is tested without React (tests/push-gate.test.ts).

/** How long after a push further pushes from the same screen are ignored, in case focus has not moved yet. */
export const PUSH_GAP_MS = 800;

export type PushGate = { lastAt: number | null };

/**
 * Whether a tap may push now. Never while the screen is not the one in front (a screen is already sliding in over
 * it, or it is covered), and never within PUSH_GAP_MS of this screen's last push. Back on the screen, the next tap
 * pushes as usual.
 */
export function mayPush(gate: PushGate, now: number, focused: boolean): boolean {
  if (!focused) return false;
  return gate.lastAt === null || now - gate.lastAt >= PUSH_GAP_MS || now < gate.lastAt;
}

/** Records a push that went ahead. */
export function pushed(gate: PushGate, now: number): void {
  gate.lastAt = now;
}
