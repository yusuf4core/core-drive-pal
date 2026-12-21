import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";
import { createAnnouncer, type Announcer } from "./announcer";

/**
 * Says a message out to a screen reader, such as an error under a field. The one way it is spoken, on both platforms,
 * is an announcement: VoiceOver queues it after what it is saying, so a button's own name does not cut it off. No live
 * region is used as well, so nothing is said twice. TalkBack has not been checked on a device.
 */
function say(message: string) {
  if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
  else AccessibilityInfo.announceForAccessibility(message);
}

type Options = {
  /** The field has focus: wait for a pause in typing (TYPING_PAUSE_MS) before speaking. */
  focused?: boolean;
  /** What is typed in the field. Each change starts the wait again. */
  input?: string;
  /** Raised each time the member tries to send the form, so the same error is said again. */
  attempt?: number;
};

/**
 * Speaks a message when it appears or changes, and again when `attempt` goes up. While its field has focus it waits
 * for a pause in typing; on blur, or when `flush` is called on submit, a waiting message is said at once. Nothing is
 * said after unmount. The rules are in announcer.ts.
 */
export function useAnnounce(message: string | null | undefined | false, { focused = false, input, attempt }: Options = {}): { flush: () => void } {
  const [announcer] = useState<Announcer>(() => createAnnouncer(say, { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) }));
  const lastAttempt = useRef(attempt);
  useEffect(() => {
    // A new attempt says the message now, once, whether or not it changed; otherwise the usual rules.
    if (attempt !== lastAttempt.current) {
      lastAttempt.current = attempt;
      announcer.repeat(message);
    } else announcer.update(message, focused, input);
  }, [announcer, message, focused, input, attempt]);
  useEffect(() => () => announcer.dispose(), [announcer]);
  return { flush: announcer.flush };
}
