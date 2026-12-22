import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, type View } from "react-native";
import { createAnnouncer, type AnnounceState, type Announcer } from "./announcer";
import { SpokenCue, type Cue } from "./spoken-cue";

/**
 * Says an error out to a screen reader through `SpokenCue` (spoken-cue.tsx), the one way the app speaks, so there is a
 * single hidden live region: a queued announcement on iOS, a live region kept mounted on Android (Android 16 deprecates
 * the announcement call). Never both. Check on TalkBack before a store build: on blur, on submit, on a second
 * submit. When it is said, and which error of several, is in announcer.ts.
 */

type Options = Omit<AnnounceState, "message"> & {
  /** The field the error belongs to: on a submit, screen reader focus moves there instead of an announcement. */
  field?: React.RefObject<View | null> | React.RefObject<unknown>;
};

/**
 * Speaks `message` by the rules in announcer.ts. Render `region` next to the error: it is the `SpokenCue` that says it.
 * `flush` says a waiting error now, for Return.
 */
export function useAnnounce(message: string | null | undefined | false, { field, ...state }: Options = {}): { flush: () => void; region: ReactNode } {
  const [cue, setCue] = useState<Cue | null>(null);
  const fieldRef = useRef(field);
  fieldRef.current = field;
  const [announcer] = useState<Announcer>(() =>
    createAnnouncer(
      // A new id each time, so the same words are said again.
      (words) => setCue((last) => ({ text: words, id: (last?.id ?? 0) + 1 })),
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
  // Nothing is said after the field has gone: SpokenCue clears its own timers when it unmounts.
  useEffect(() => () => announcer.dispose(), [announcer]);
  return { flush: announcer.flush, region: <SpokenCue cue={cue} /> };
}
