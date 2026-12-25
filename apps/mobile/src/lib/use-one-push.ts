import { router, useNavigation, type Href } from "expo-router";
import { useCallback, useEffect } from "react";
import { mayPush, pushed, refocused, type PushGate } from "./push-gate";

// One gate per screen, shared by every row and header item on it that uses these hooks (Profile's rows and its Metrics
// row; a tab's coach, streak and avatar), so a tap on one and then another before the first push renders opens once.
const gates = new WeakMap<object, PushGate>();

function gateFor(navigation: object): PushGate {
  let gate = gates.get(navigation);
  if (!gate) gates.set(navigation, (gate = { lastAt: null }));
  return gate;
}

/**
 * Runs a press that opens something (a screen or a sheet) only while the screen it sits on is in front, and once per
 * push (see push-gate.ts). While a new screen slides in over this one, the part not yet covered (a tab's header on the
 * left, for one) still takes taps: those are ignored, so a tap aimed at the new screen's Back never opens the coach's
 * consent sheet underneath. When the screen comes back into front, the gate is cleared, so its next tap opens at once.
 */
export function useOnePress(): (open: () => void) => void {
  const navigation = useNavigation();
  useEffect(() => navigation.addListener("focus", () => refocused(gateFor(navigation))), [navigation]);
  return useCallback(
    (open: () => void) => {
      const gate = gateFor(navigation);
      const now = Date.now();
      if (!mayPush(gate, now, navigation.isFocused())) return;
      pushed(gate, now);
      open();
    },
    [navigation],
  );
}

/**
 * A push for a screen's rows that ignores a second tap while the first push is under way. Only the screen it is used on
 * is held: the screen it opens can push again at once, so screens that stack (a member from a post from a member) still
 * do.
 */
export function useOnePush(): (href: Href) => void {
  const once = useOnePress();
  return useCallback((href: Href) => once(() => router.push(href)), [once]);
}
