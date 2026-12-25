import { router, useNavigation, type Href } from "expo-router";
import { useCallback, useEffect } from "react";
import { mayPush, pushed, refocused, type PushGate } from "./push-gate";

// One gate per screen, shared by every row on it that uses the hook (Profile's rows and its Metrics row), so a tap on
// one row and then another before the first push renders still pushes once.
const gates = new WeakMap<object, PushGate>();

function gateFor(navigation: object): PushGate {
  let gate = gates.get(navigation);
  if (!gate) gates.set(navigation, (gate = { lastAt: null }));
  return gate;
}

/**
 * A push for a screen's rows that ignores a second tap while the first push is under way (see push-gate.ts). Only the
 * screen it is used on is held: the screen it opens can push again at once, so screens that stack (a member from a
 * post from a member) still do. When the screen comes back into front, the gate is cleared, so a member who opened the
 * wrong row and came straight back can tap the right one at once.
 */
export function useOnePush(): (href: Href) => void {
  const navigation = useNavigation();
  useEffect(() => navigation.addListener("focus", () => refocused(gateFor(navigation))), [navigation]);
  return useCallback(
    (href: Href) => {
      const gate = gateFor(navigation);
      const now = Date.now();
      if (!mayPush(gate, now, navigation.isFocused())) return;
      pushed(gate, now);
      router.push(href);
    },
    [navigation],
  );
}
