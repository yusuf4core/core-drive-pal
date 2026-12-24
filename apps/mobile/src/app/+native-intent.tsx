// Every link the system hands the app goes through here first. A group, friend invite or post link that opens the
// app from closed is kept and the app starts as usual: the root layout opens it once the member reaches the tabs.
// Opening it straight away raced the launch checks (sign-in, plan, username), which sent it to the wrong screen.
// While the app is already open, links go to their own routes as before, except a link to the start (the home-screen
// widget's), which goes back to the Today tab rather than adding a second Today on top (lib/home-link.ts).
import { isHomeLink, parseDeepLink } from "@4core/core/deep-links";
import { goHomeFromLink } from "@/lib/home-link";
import { setPendingLink } from "@/lib/pending-link";

// A link is outside input and the router calls this with no catch, so nothing here may throw: anything that goes
// wrong leaves the path to the router, as for any link that is not ours. An empty path tells the router the link is
// handled.
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  try {
    if (!initial) return isHomeLink(path) && goHomeFromLink() ? "" : path;
    const link = parseDeepLink(path);
    if (!link) return path;
    setPendingLink(link);
    return "/";
  } catch {
    return path;
  }
}
