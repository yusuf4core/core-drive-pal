// Reports from Settings > Help: a bug or an idea, with the app version, phone and screen attached automatically.
// Pure: the limits the database also enforces, the words in the sheet and the email the support team reads.
export type ReportKind = "bug" | "idea";

export const REPORT_BODY_MAX = 4000;
/** The database allows this many reports in an hour, and REPORTS_A_DAY in a day. */
export const REPORTS_AN_HOUR = 5;
export const REPORTS_A_DAY = 20;
export const RATE_LIMITED = "You’ve sent a lot of reports. Try again later.";

export const REPORT_COPY: Record<ReportKind, { title: string; label: string; placeholder: string; sent: string; button: string }> = {
  bug: { title: "Report a bug", label: "What went wrong?", placeholder: "What you did, what happened, and what you expected.", sent: "Thanks. We’ve got your report.", button: "Send report" },
  idea: { title: "Send feedback", label: "Your idea or feedback", placeholder: "What would make 4Core better for you?", sent: "Thanks. We read every idea.", button: "Send" },
};

export type ReportContext = { appVersion: string | null; build: string | null; device: string | null; os: string | null; screen: string | null };

/** The error the sheet shows for the words typed, or null when they can be sent. */
export function reportBodyError(body: string): string | null {
  const t = body.trim();
  if (t.length < 3) return "Add a few words.";
  if (t.length > REPORT_BODY_MAX) return `Keep it under ${REPORT_BODY_MAX.toLocaleString("en-GB")} characters.`;
  return null;
}

/** What is attached automatically, as the sheet lists it: "4Core 1.2.0 (45), iPhone 16, iOS 26.1, on Fuel". */
export function contextLine(c: ReportContext): string {
  const app = c.appVersion ? `4Core ${c.appVersion}${c.build ? ` (${c.build})` : ""}` : null;
  return [app, c.device, c.os, c.screen ? `on ${screenName(c.screen)}` : null].filter(Boolean).join(", ");
}

/** A route as a person would name it: "/(tabs)/fuel" is Fuel, "/workout/abc" is Workout. */
export function screenName(path: string): string {
  const parts = path.split("/").filter((p) => p && !p.startsWith("(") && !/^[0-9a-f-]{8,}$/i.test(p) && !p.startsWith("["));
  if (!parts.length) return "Today";
  const words = parts.map((p) => p.replace(/[-_]/g, " "));
  const name = words.join(", ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** The email to support: subject and plain text. Never includes the member's email or anything from their logs. */
export function reportEmail(r: { id: string; kind: ReportKind; body: string; memberId: string; createdAt: string; screenshotUrl: string | null } & ReportContext): { subject: string; text: string } {
  const first = r.body.trim().split("\n")[0]!.slice(0, 60);
  return {
    subject: `${r.kind === "bug" ? "Bug" : "Idea"}: ${first}${r.body.trim().length > first.length ? "…" : ""}`,
    text: [
      r.body.trim(),
      "",
      "----",
      `Kind: ${r.kind === "bug" ? "Bug report" : "Feedback or idea"}`,
      `App: ${r.appVersion ?? "unknown"}${r.build ? ` (build ${r.build})` : ""}`,
      `Phone: ${r.device ?? "unknown"}, ${r.os ?? "unknown"}`,
      `Screen: ${r.screen ? `${screenName(r.screen)} (${r.screen})` : "unknown"}`,
      `Screenshot: ${r.screenshotUrl ?? "none"}`,
      `Member: ${r.memberId}`,
      `Report: ${r.id}, ${r.createdAt}`,
    ].join("\n"),
  };
}
