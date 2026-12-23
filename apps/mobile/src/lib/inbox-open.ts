// Opening an inbox row: where the push's tap would go (the path is inboxLink in packages/core/src/inbox.ts, a checked
// push path). Today and Squad's segments go back to the tabs and switch to them, a train together invite opens through
// its still-open check, the rest on top of the inbox, so Back returns to it.
//
// The tabs are reached with dismissTo, never navigate: from a screen above the tabs, navigate pushes a second copy of
// the tabs on top of it, which left the inbox mounted out of sight for the rest of the session.
import { inboxSquadSection } from "@4core/core/inbox";
import { router } from "expo-router";
import { openTogether } from "./push";
import { requestSquadSection } from "./squad-section";

export function openInboxLink(path: string): void {
  if (path.startsWith("/together")) {
    void openTogether(path);
    return;
  }
  const [pathname, query] = path.split("?");
  const params = Object.fromEntries(new URLSearchParams(query ?? ""));
  if (pathname === "/" || pathname === "/squad") {
    // dismissTo does not give an already-open Squad screen the new `segment`, so the section is asked for directly,
    // every time: a row always lands on its own section.
    const section = inboxSquadSection(path);
    if (section) requestSquadSection(section);
    router.dismissTo({ pathname: pathname === "/" ? "/" : "/squad", params });
    return;
  }
  router.push(path as never);
}
