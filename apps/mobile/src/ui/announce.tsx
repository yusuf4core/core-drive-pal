import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform, type View } from "react-native";
import { Text } from "./Text";
import { createAnnouncer, type AnnounceState, type Announcer } from "./announcer";

/**
 * Says an error out to a screen reader, one way per platform, never both:
 * - iOS: an announcement, queued after what VoiceOver is saying, so a button's own name does not cut it off.
 * - Android: a live region that stays mounted and changes its words. Android 16 deprecates announcements
 *   (`announceForAccessibility`, TYPE_ANNOUNCEMENT) and services may ignore them; live regions are what it names for
 *   changes to critical UI. Check on TalkBack before a store build: on blur, on submit, on a second submit.
 * When it is said, and which error of several, is in announcer.ts.
 */

// How long the Android live region keeps its words, so swiping past it later does not read the error a second time.
const LIVE_FOR_MS = 4000;
// Two invisible characters to tell the same words apart, so a live region speaks a repeated error again.
const AGAIN = ["", "​"];

const HIDDEN = { position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" } as const;

type Options = Omit<AnnounceState, "message"> & {
  /** The field the error belongs to: on a submit, screen reader focus moves there instead of an announcement. */
  field?: React.RefObject<View | null> | React.RefObject<unknown>;
};

/**
 * Speaks `message` by the rules in announcer.ts. Render `region` (null on iOS) next to the error so Android has its
 * live region. `flush` says a waiting error now, for Return.
 */
export function useAnnounce(message: string | null | undefined | false, { field, ...state }: Options = {}): { flush: () => void; region: ReactNode } {
  const [live, setLive] = useState("");
  const turn = useRef(0);
  const clear = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fieldRef = useRef(field);
  fieldRef.current = field;
  const [announcer] = useState<Announcer>(() =>
    createAnnouncer(
      (words) => {
        if (Platform.OS === "ios") {
          AccessibilityInfo.announceForAccessibilityWithOptions(words, { queue: true });
          return;
        }
        turn.current = (turn.current + 1) % AGAIN.length;
        setLive(words + AGAIN[turn.current]);
        if (clear.current) clearTimeout(clear.current);
        clear.current = setTimeout(() => setLive(""), LIVE_FOR_MS);
      },
      { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) },
      {
        focus: field
          ? () => {
              const node = fieldRef.current?.current;
              if (node) AccessibilityInfo.sendAccessibilityEvent(node as never, "focus");
            }
          : undefined,
      },
    ),
  );
  const { focused, input, attempt, quiet } = state;
  useEffect(() => announcer.update({ message, focused, input, attempt, quiet }), [announcer, message, focused, input, attempt, quiet]);
  useEffect(
    () => () => {
      announcer.dispose();
      if (clear.current) clearTimeout(clear.current);
    },
    [announcer],
  );
  const region =
    Platform.OS === "android" ? (
      <Text accessibilityLiveRegion="assertive" style={HIDDEN}>
        {live}
      </Text>
    ) : null;
  return { flush: announcer.flush, region };
}
