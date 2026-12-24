// A link to the app's start (fourcore:///, what a tap on the home-screen widget opens) while the app is open on another
// screen. Left to the router, it added a second Today on top of a pushed screen (the run summary, say). Instead this
// goes back to the Today tab, closing what is above it. Expo Router is loaded only when needed, so +native-intent.tsx
// stays importable in tests.

/**
 * Goes back to Today when something is open above it. True when it did, and the link needs nothing more; false leaves
 * the link to the router (nothing to close, such as another tab's first screen, which the router switches from).
 */
export function goHomeFromLink(): boolean {
  const { router } = require("expo-router") as typeof import("expo-router");
  if (!router.canDismiss()) return false;
  router.dismissTo("/");
  return true;
}
