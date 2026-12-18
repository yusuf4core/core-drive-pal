// Reports from Settings > Help: a bug or an idea, with the app version, phone and screen attached automatically.
// Pure: the limits the database also enforces, the words in the sheet and the email the support team reads.
import { t as tx, locale } from "./i18n.ts";
export type ReportKind = "bug" | "idea";

export const REPORT_BODY_MAX = 4000;
/** The database allows this many reports in an hour, and REPORTS_A_DAY in a day. */
export const REPORTS_AN_HOUR = 5;
export const REPORTS_A_DAY = 20;
export const RATE_LIMITED = () => tx("errors:bugReport.rateLimited");

export const REPORT_COPY: Record<ReportKind, { title: string; label: string; placeholder: string; sent: string; button: string }> = {
  bug: { get title() { return tx("errors:bugReport.reportABug"); }, get label() { return tx("errors:bugReport.whatWentWrong"); }, get placeholder() { return tx("errors:bugReport.whatYouDidWhatHappened"); }, get sent() { return tx("errors:bugReport.thanksWeVeGotYour"); }, get button() { return tx("errors:bugReport.sendReport"); } },
  idea: { get title() { return tx("errors:bugReport.sendFeedback"); }, get label() { return tx("errors:bugReport.yourIdeaOrFeedback"); }, get placeholder() { return tx("errors:bugReport.whatWouldMake4coreBetter"); }, get sent() { return tx("errors:bugReport.thanksWeReadEveryIdea"); }, get button() { return tx("errors:bugReport.send"); } },
};

export type ReportContext = { appVersion: string | null; build: string | null; device: string | null; os: string | null; screen: string | null };

/** The error the sheet shows for the words typed, or null when they can be sent. */
export function reportBodyError(body: string): string | null {
  const t = body.trim();
  if (t.length < 3) return tx("errors:bugReport.addAFewWords");
  if (t.length > REPORT_BODY_MAX) return tx("errors:bugReport.keepItUnderCharacters", { REPORT_BODY_MAX: REPORT_BODY_MAX.toLocaleString(locale()) });
  return null;
}

/** What is attached automatically, as the sheet lists it: "4Core 1.2.0 (45), iPhone 16, iOS 26.1, on Fuel". */
export function contextLine(c: ReportContext): string {
  const app = c.appVersion ? tx("errors:bugReport.n4core", { appVersion: c.appVersion, value: c.build ? ` (${c.build})` : "" }) : null;
  return [app, c.device, c.os, c.screen ? tx("errors:bugReport.on", { screenName: screenName(c.screen) }) : null].filter(Boolean).join(", ");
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
      tx("errors:bugReport.kind", { value: r.kind === "bug" ? "Bug report" : "Feedback or idea" }),
      tx("errors:bugReport.app", { value: r.appVersion ?? tx("errors:bugReport.unknown"), value2: r.build ? ` (build ${r.build})` : "" }),
      tx("errors:bugReport.phone", { value: r.device ?? tx("errors:bugReport.unknown"), value2: r.os ?? tx("errors:bugReport.unknown") }),
      tx("errors:bugReport.screen", { value: r.screen ? `${screenName(r.screen)} (${r.screen})` : tx("errors:bugReport.unknown") }),
      tx("errors:bugReport.screenshot", { value: r.screenshotUrl ?? tx("errors:bugReport.none") }),
      tx("errors:bugReport.member", { memberId: r.memberId }),
      tx("errors:bugReport.report", { id: r.id, createdAt: r.createdAt }),
    ].join("\n"),
  };
}
