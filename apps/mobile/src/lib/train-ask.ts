// Train's one link (+ Log > Start workout before the plan has loaded, `show=plan`): the Plan side, then the ask is
// cleared, so coming back to Train later, or a re-render, never switches the side again. Apart from React so the tests
// run it; Train's effect calls it.

/** Acts on an ask to show the plan: shows the Plan side and clears the ask. Anything else is left alone. */
export function takePlanAsk(show: string | undefined, act: { showPlan: () => void; clear: () => void }): boolean {
  if (show !== "plan") return false;
  act.showPlan();
  act.clear();
  return true;
}
