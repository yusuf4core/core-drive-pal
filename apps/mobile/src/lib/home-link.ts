// A link to the app's start (fourcore:///, what a tap on the home-screen widget opens) while the app is open on another
// screen. Left to the router, it added a second Today on top of a pushed screen (the run summary, say). Instead this
// goes back to the Today tab, closing what is above it, unless a live screen is open (a running timer, the logger, a
// GPS session, an indoor session, a photo being added): then nothing moves. The rule is homeLinkAction in core.
// Expo Router is loaded only when needed, so +native-intent.tsx stays importable in tests.
import { homeLinkAction, type HomeLinkAction, type NavState } from "@4core/core/home-link";

let readRootState: (() => NavState | undefined) | null = null;

/** The root layout hands over how to read the navigation state. Returns the undo, for its effect's clean-up. */
export function setRootStateReader(read: () => NavState | undefined): () => void {
  readRootState = read;
  return () => {
    if (readRootState === read) readRootState = null;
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
  const action = homeLinkAction(state, router.canDismiss());
  if (action === "home") router.dismissTo("/");
  return action;
}
