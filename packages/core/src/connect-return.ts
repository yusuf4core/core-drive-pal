// The link a Strava or Google Health connect page sends back to the app
// (fourcore://connected?provider=...&result=...&setup=...). Not sign-in: no tokens pass through here.
import { safeDecode } from "./deep-links.ts";

/** The query of the return link, decoded. A part that will not decode reads as "". `+` is a space. */
export function connectQuery(url: string): Record<string, string> {
  const q = url.split("?")[1]?.split("#")[0] ?? "";
  return Object.fromEntries(q.split("&").filter(Boolean).map((p) => p.split("=").map((x) => safeDecode(x.replace(/\+/g, " ")) ?? "") as [string, string]));
}

/**
 * What the connect page answered. A missing, empty or malformed result reads as "error", so the member sees the
 * error message. A missing, empty or malformed setup link is undefined, never "", so the screen's fallback applies.
 */
export function readConnectReturn(url: string): { result: string; setupUrl?: string } {
  const back = connectQuery(url);
  return { result: back["result"] || "error", setupUrl: back["setup"] || undefined };
}
