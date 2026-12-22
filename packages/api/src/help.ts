import { RATE_LIMITED, type ReportContext, type ReportKind } from "@4core/core/bug-report";
import { currentUserId, MemberError, type Db } from "./client";
import { t } from "@4core/core/i18n";

export type SentReport = { id: string; emailed: boolean };

/**
 * A bug report or an idea: the screenshot (if any) goes to the member's private folder, the report is saved (the
 * database rate limits it), then the bug-report function emails support. Saved is enough: the email is best effort.
 */
export async function sendReport(db: Db, r: { id: string; kind: ReportKind; body: string; screenshot: ArrayBuffer | null } & ReportContext): Promise<SentReport> {
  const uid = await currentUserId(db);
  let screenshotPath: string | null = null;
  if (r.screenshot) {
    screenshotPath = `${uid}/${r.id}.jpg`;
    const up = await db.storage.from("bug-screenshots").upload(screenshotPath, r.screenshot, { contentType: "image/jpeg" });
    if (up.error) throw new MemberError(t("errors:api.screenshotNotUploaded"));
  }
  const saved = await db.from("bug_reports").insert({
    id: r.id, kind: r.kind, body: r.body.trim(), screenshot_path: screenshotPath,
    app_version: r.appVersion, build: r.build, device: r.device, os: r.os, screen: r.screen,
  });
  if (saved.error) {
    if (screenshotPath) await db.storage.from("bug-screenshots").remove([screenshotPath]);
    throw new MemberError(/rate|a lot of reports/i.test(saved.error.message) ? RATE_LIMITED() : t("errors:api.notSent"));
  }
  const { data } = await db.functions.invoke<{ ok: boolean; emailed: boolean }>("bug-report", { body: { id: r.id } });
  return { id: r.id, emailed: data?.emailed ?? false };
}
