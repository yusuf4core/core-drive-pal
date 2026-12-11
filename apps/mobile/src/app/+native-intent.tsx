// Every link the system hands the app goes through here first. A group, friend invite or post link that opens the
// app from closed is kept and the app starts as usual: the root layout opens it once the member reaches the tabs.
// Opening it straight away raced the launch checks (sign-in, plan, username), which sent it to the wrong screen.
// While the app is already open, links go to their own routes as before.
import { parseDeepLink } from "@4core/core/deep-links";
import { setPendingLink } from "@/lib/pending-link";

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  if (!initial) return path;
  const link = parseDeepLink(path);
  if (!link) return path;
  setPendingLink(link);
  return "/";
}
