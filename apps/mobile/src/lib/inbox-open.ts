// Opening an inbox row: where the push's tap would go (the path is inboxLink in packages/core/src/inbox.ts, a checked
// push path). Today and Squad's segments open as tabs, a train together invite through its still-open check, the rest
// on top of the inbox, so Back returns to it.
import { router } from "expo-router";
import { openTogether } from "./push";

export function openInboxLink(path: string): void {
  if (path.startsWith("/together")) {
    void openTogether(path);
    return;
  }
  const [pathname, query] = path.split("?");
  const params = Object.fromEntries(new URLSearchParams(query ?? ""));
  if (pathname === "/" || pathname === "/squad") {
    router.navigate({ pathname: pathname === "/" ? "/" : "/squad", params });
    return;
  }
  router.push(path as never);
}
