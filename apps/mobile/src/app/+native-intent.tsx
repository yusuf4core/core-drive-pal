// Every link the system hands the app goes through here first. A group, friend invite or post link that opens the
// app from closed (and a collection link, with collections on) is kept and the app starts as usual: the root layout opens it once the member reaches the tabs.
// Opening it straight away raced the launch checks (sign-in, plan, username), which sent it to the wrong screen.
// While the app is already open, links go to their own routes as before, except a link to the start (the home-screen
// widget's), which goes back to the Today tab rather than adding a second Today on top, or does nothing while a live
// screen such as a running timer is open (lib/home-link.ts).
//
// Apple's return on Android (fourcore://auth/apple?…) never reaches the router: the auth session reads it through
// its own listener, and its query holds the ID token and code. Open, the member stays where they were (null: the
// router does nothing); from closed, the app starts at "/". Rules in routeForAppleReturn (core).
import { routeForAppleReturn } from "@4core/core/apple-web";
import { isHomeLink, parseDeepLink } from "@4core/core/deep-links";
import { FEATURES } from "@/lib/features";
import { goHomeFromLink } from "@/lib/home-link";
import { setPendingLink } from "@/lib/pending-link";

// A link is outside input and the router calls this with no catch, so nothing here may throw: anything that goes
// wrong leaves the path to the router, as for any link that is not ours. Null tells the router the link is handled.
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  try {
    const apple = routeForAppleReturn(path, initial);
    if (apple !== undefined) return apple;
    // Home link: stay (a live screen is open) and home (went back to Today) are handled; only router passes it on.
    if (!initial) return isHomeLink(path) && goHomeFromLink() !== "router" ? null : path;
    const link = parseDeepLink(path);
    // A collection link is kept only while collections are on; off, it goes to its route as before (which sends it home).
    if (!link || (link.kind === "collection" && !FEATURES.collections)) return path;
    setPendingLink(link);
    return "/";
  } catch {
    return path;
  }
}
