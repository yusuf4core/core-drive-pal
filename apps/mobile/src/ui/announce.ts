import { useEffect, useRef } from "react";
import { AccessibilityInfo, Platform } from "react-native";

/**
 * Says a message out with VoiceOver when it appears or changes, such as a field's error. iOS does not read live
 * regions, so it has to be told. On Android give the text accessibilityLiveRegion="assertive" instead, which TalkBack
 * reads, so it is not said twice.
 */
export function useAnnounce(message: string | null | undefined | false): void {
  const said = useRef<string | null>(null);
  useEffect(() => {
    const now = message || null;
    if (now && now !== said.current && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(now);
    said.current = now;
  }, [message]);
}
