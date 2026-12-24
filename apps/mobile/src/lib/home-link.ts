// A link to the app's start (fourcore:///, what a tap on the home-screen widget opens) while the app is open on another
// screen. Left to the router, it added a second Today on top of a pushed screen (the run summary, say). Instead this
// goes back to the Today tab, closing what is above it, unless a live screen is open (a running timer, the logger, a
// GPS session, an indoor session, a photo being added): then nothing moves. A finished summary on the logger or the
// run screen is not live: the tap goes to Today from it. The rule is homeLinkAction in core.
// Expo Router is loaded only when needed, so +native-intent.tsx stays importable in tests.
import { homeLinkAction, type HomeLinkAction, type NavState, type SummariesShowing } from "@4core/core/home-link";

let readRootState: (() => NavState | undefined) | null = null;

/** The root layout hands over how to read the navigation state. Returns the undo, for its effect's clean-up. */
export function setRootStateReader(read: () => NavState | undefined): () => void {
  readRootState = read;
  return () => {
    if (readRootState === read) readRootState = null;
  };
}

let summaries: { read: () => SummariesShowing; closed: (shown: SummariesShowing) => void } | null = null;

/**
 * The root layout also hands over which finished summaries are showing, and what to do once the link closed them (the
 * same as their own Back to Today). Without it, the logger and the run screen always count as live.
 */
export function setSummaryReader(read: () => SummariesShowing, closed: (shown: SummariesShowing) => void): () => void {
  const mine = { read, closed };
  summaries = mine;
  return () => {
    if (summaries === mine) summaries = null;
  };
}

/**
 * stay: a live screen is open, nothing moved, and the link needs nothing more. home: went back to Today. router: leave
 * the link to the router (nothing to close, such as another tab's first screen, which the router switches from).
 */
export function goHomeFromLink(): HomeLinkAction {
  const { router } = require("expo-router") as typeof import("expo-router");
  let state: NavState | undefined;
  try {
    state = readRootState?.();
  } catch {
    state = undefined;
  }
  let shown: SummariesShowing | null = null;
  try {
    shown = summaries?.read() ?? null;
  } catch {
    shown = null;
  }
  const action = homeLinkAction(state, router.canDismiss(), shown);
  if (action === "home") {
    router.dismissTo("/");
    if (shown) summaries?.closed(shown);
  }
  return action;
}
