// The rules behind the second native batch: Rest over on time on Android (a short foreground service) and the run
// notification's actions.
import { describe, expect, it } from "bun:test";
import { pauseRun, startRun } from "../src/gps-run.ts";
import {
  OUTSIDE_LINKS,
  REST_ALERT_CHANNEL,
  REST_ALERT_ID,
  REST_SERVICE_LIMIT_MS,
  REST_SERVICE_MAX_MS,
  restOverDelivery,
  restServicePosts,
  runActionFromLink,
  runActionLink,
  runActions,
  runOutside,
} from "../src/outside-app.ts";

describe("Rest over on time on Android", () => {
  const plan = (platform, left) => restOverDelivery({ platform, endsAt: 10_000 + left, now: 10_000 });

  it("posts it from the short service for rests up to 2 minutes 45 seconds, keeping the alarm as its backup", () => {
    expect(REST_SERVICE_LIMIT_MS).toBe(180_000);
    expect(REST_SERVICE_MAX_MS).toBe(165_000);
    for (const left of [1000, 90_000, 150_000, 165_000]) {
      const d = plan("android", left);
      expect(d.service).toBe(true);
      expect(d.alarm).toEqual({ identifier: REST_ALERT_ID, date: 10_000 + left, channelId: REST_ALERT_CHANNEL });
    }
  });

  it("leaves a longer rest to the alarm alone, never past Android's 3 minutes", () => {
    for (const left of [165_001, 180_000, 240_000]) {
      const d = plan("android", left);
      expect(d.service).toBe(false);
      expect(d.alarm?.identifier).toBe(REST_ALERT_ID);
    }
  });

  it("never uses the service on iPhone, where the alert comes on time, or with nothing to tell", () => {
    expect(plan("ios", 90_000)).toEqual({ service: false, alarm: { identifier: REST_ALERT_ID, date: 100_000, channelId: null } });
    expect(plan("android", 999)).toEqual({ service: false, alarm: null });
    expect(plan("android", -5000)).toEqual({ service: false, alarm: null });
    expect(plan("web", 90_000)).toEqual({ service: false, alarm: null });
  });

  it("posts only with the app away: in front, the logger buzzes, so the member is told once", () => {
    expect(restServicePosts(false)).toBe(true);
    expect(restServicePosts(true)).toBe(false);
  });
});

describe("run notification actions", () => {
  const run = () => startRun({ id: "r", kind: "run", unit: "km", now: 0 });

  it("offers Pause and Finish while recording or auto-paused, Resume and Finish while paused, as the run screen", () => {
    expect(runActions("recording")).toEqual([
      { id: "pause", label: "Pause", url: null },
      { id: "finish", label: "Finish", url: "fourcore://run?action=finish" },
    ]);
    expect(runActions("auto-paused").map((a) => a.id)).toEqual(["pause", "finish"]);
    expect(runActions("paused")).toEqual([
      { id: "resume", label: "Resume", url: "fourcore://run?action=resume" },
      { id: "finish", label: "Finish", url: "fourcore://run?action=finish" },
    ]);
  });

  it("opens the run screen for Resume and Finish, on the run screen's own link", () => {
    expect(runActionLink("resume")).toBe(`${OUTSIDE_LINKS.run}?action=resume`);
    expect(runActionLink("finish")).toBe(`${OUTSIDE_LINKS.run}?action=finish`);
  });

  it("reads only its own actions from a link", () => {
    expect(runActionFromLink("finish")).toBe("finish");
    expect(runActionFromLink(["resume", "finish"])).toBe("resume");
    for (const other of [undefined, null, "", "pause", "delete", 3, ["x"]]) expect(runActionFromLink(other)).toBeNull();
  });

  it("carries the actions and whether location is off", () => {
    const recording = runOutside(run(), 1000);
    expect(recording.paused).toBe(false);
    expect(recording.actions.map((a) => a.id)).toEqual(["pause", "finish"]);
    const paused = runOutside(pauseRun(run(), 5000), 6000);
    expect(paused.paused).toBe(true);
    expect(paused.actions.map((a) => a.id)).toEqual(["resume", "finish"]);
  });
});
