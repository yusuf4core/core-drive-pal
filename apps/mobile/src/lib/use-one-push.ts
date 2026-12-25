import { router, useNavigation, type Href } from "expo-router";
import { useCallback, useRef } from "react";
import { mayPush, pushed, type PushGate } from "./push-gate";

/**
 * A push for a screen's rows that ignores a second tap while the first push is under way (see push-gate.ts). Only the
 * screen it is used on is held: the screen it opens can push again at once, so screens that stack (a member from a
 * post from a member) still do.
 */
export function useOnePush(): (href: Href) => void {
  const navigation = useNavigation();
  const gate = useRef<PushGate>({ lastAt: null });
  return useCallback(
    (href: Href) => {
      const now = Date.now();
      if (!mayPush(gate.current, now, navigation.isFocused())) return;
      pushed(gate.current, now);
      router.push(href);
    },
    [navigation],
  );
}
