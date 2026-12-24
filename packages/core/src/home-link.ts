// What a link to the app's start (fourcore:///, a tap on the home-screen widget) does while the app is already open.
// Normally it goes back to Today, closing what is above it. Never while a live screen is open: a running timer, the
// workout logger, a GPS session, an indoor session with friends or a photo being added hold work that closing would
// lose with no prompt. Those screens also refuse the back swipe (gestureEnabled: false in the root layout, which a test
// keeps in step with LIVE_SCREENS). Then the member stays where they are and the link does nothing. The logger and
// the run screen also show a session's summary once it is finished: nothing is lost by closing that, so a summary the
// app knows is showing does not hold the link. When the app cannot say, the screen counts as live.

/** The root screens a link may never close: the same ones that refuse the back swipe. */
export const LIVE_SCREENS: ReadonlyArray<string> = ["timer/[dayId]", "logger/index", "run/index", "together/indoor", "progress/photos/add"];

export const isLiveScreen = (name: string): boolean => LIVE_SCREENS.includes(name);

/**
 * Which finished summaries are showing: the logger with no workout in progress and one finished, the run screen with
 * no session in progress and one finished. True only when the app knows it.
 */
export type SummariesShowing = { workout: boolean; run: boolean };
const SUMMARY_OF: Readonly<Record<string, keyof SummariesShowing>> = { "logger/index": "workout", "run/index": "run" };

/** Whether an open screen holds the link: a live screen, unless it is only showing a finished summary. */
export function holdsLink(name: string, summaries?: SummariesShowing | null): boolean {
  if (!isLiveScreen(name)) return false;
  const kind = SUMMARY_OF[name];
  return !(kind !== undefined && summaries?.[kind] === true);
}

/** As much of the navigation state as the rule reads. */
export type NavState = { index?: number; routes: ReadonlyArray<{ name: string; state?: NavState | undefined }> };

/**
 * Every route a dismiss could close: each screen in each navigator along the focused path, from the root down. A live
 * screen lower in the stack counts too, as going back to Today would close it with the screens above it.
 */
export function openRoutes(state: NavState | null | undefined): string[] {
  const out: string[] = [];
  let s = state;
  for (let depth = 0; s && s.routes?.length && depth < 20; depth++) {
    out.push(...s.routes.map((r) => r.name));
    const route = s.routes[Math.min(Math.max(s.index ?? s.routes.length - 1, 0), s.routes.length - 1)];
    s = route?.state;
  }
  return out;
}

/**
 * stay: a live screen is open, so nothing moves and the link is handled. home: close what is above Today. router:
 * leave the link to the router (nothing to close, or the state could not be read, where pushing Today is safe).
 */
export type HomeLinkAction = "stay" | "home" | "router";

export function homeLinkAction(state: NavState | null | undefined, canDismiss: boolean, summaries?: SummariesShowing | null): HomeLinkAction {
  if (!state) return "router";
  if (openRoutes(state).some((name) => holdsLink(name, summaries))) return "stay";
  return canDismiss ? "home" : "router";
}
