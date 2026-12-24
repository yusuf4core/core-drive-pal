// The rules behind the second native batch: Rest over on time on Android (a short foreground service, one per rest
// window, with one alert per rest), and the run notification's actions and the links they open.
import { describe, expect, it } from "bun:test";
import { pauseRun, startRun } from "../src/gps-run.ts";
import {
  isRestAlertId,
  OUTSIDE_LINKS,
  REST_ALERT_CHANNEL,
  REST_ALERT_ID,
  REST_SERVICE_LIMIT_MS,
  REST_SERVICE_MAX_MS,
  REST_SERVICE_RESTART_AFTER_MS,
  restAlertId,
  restOverDelivery,
  restServicePosts,
  restServiceStep,
  RUN_LINK_TOKEN_MIN,
  runActionFromLink,
  runActionLink,
  runActions,
  runLinkAction,
  runOutside,
} from "../src/outside-app.ts";

const TOKEN = "0f8e2c4a-7b1d-4e5f-9a6c-3d2b1a0e9f8c";

describe("Rest over on time on Android", () => {
  const plan = (platform, left) => restOverDelivery({ platform, endsAt: 10_000 + left, now: 10_000 });

  it("posts it from the short service for rests up to 2 minutes 45 seconds, keeping the alarm as its backup", () => {
    expect(REST_SERVICE_LIMIT_MS).toBe(180_000);
    expect(REST_SERVICE_MAX_MS).toBe(165_000);
    for (const left of [1000, 90_000, 150_000, 165_000]) {
      const d = plan("android", left);
      expect(d.service).toBe(true);
      expect(d.alarm).toEqual({ identifier: restAlertId("android", 10_000 + left), date: 10_000 + left, channelId: REST_ALERT_CHANNEL });
    }
  });

  it("leaves a longer rest to the alarm alone, never past Android's 3 minutes", () => {
    for (const left of [165_001, 180_000, 240_000]) {
      const d = plan("android", left);
      expect(d.service).toBe(false);
      expect(isRestAlertId(d.alarm.identifier)).toBe(true);
    }
  });

  it("never uses the service on iPhone, where the alert comes on time, or with nothing to tell", () => {
    expect(plan("ios", 90_000)).toEqual({ service: false, alarm: { identifier: REST_ALERT_ID, date: 100_000, channelId: null } });
    expect(plan("android", 999)).toEqual({ service: false, alarm: null });
    expect(plan("android", -5000)).toEqual({ service: false, alarm: null });
    expect(plan("web", 90_000)).toEqual({ service: false, alarm: null });
  });

  it("posts only with the app away, and not over its own rest's alert already showing: one Rest over, one sound", () => {
    expect(restServicePosts(false)).toBe(true);
    expect(restServicePosts(true)).toBe(false);
    expect(restServicePosts(false, true)).toBe(false);
  });
});

describe("one alert per rest on Android", () => {
  it("names each rest's alert by its end, so taking one away can never take the next rest's", () => {
    expect(restAlertId("android", 151_000)).toBe("rest-end-151000");
    expect(restAlertId("android", 151_000.4)).toBe("rest-end-151000");
    expect(restAlertId("android", 166_000)).not.toBe(restAlertId("android", 151_000));
    expect(restAlertId("ios", 151_000)).toBe(REST_ALERT_ID);
  });

  it("knows every rest alert's identifier, and nothing else", () => {
    for (const id of [REST_ALERT_ID, "rest-end-151000"]) expect(isRestAlertId(id)).toBe(true);
    for (const id of ["rest-end-", "rest-end-x", "rest-endless", "push-1", ""]) expect(isRestAlertId(id)).toBe(false);
  });
});

describe("a fresh rest service for each rest that needs one", () => {
  const step = (endsAt, now, startedAt) => restServiceStep({ endsAt, now, startedAt });

  it("starts one when none runs and the rest fits from now", () => {
    expect(step(100_000, 10_000, null)).toBe("start");
    expect(step(10_000 + REST_SERVICE_MAX_MS, 10_000, null)).toBe("start");
  });

  it("keeps the running one when the changed rest fits its window (+15 s, a new label)", () => {
    expect(step(100_000 + 15_000, 20_000, 10_000)).toBe("keep");
  });

  it("starts a fresh one for a new rest that would not fit the running one's window", () => {
    // Started at 10 s; a new 2-minute rest at 70 s would end 180 s after the first start, past 2:45.
    expect(step(70_000 + 120_000, 70_000, 10_000)).toBe("restart");
  });

  it("never stops a service before it has surely reached the foreground: the alarm carries that rest", () => {
    expect(REST_SERVICE_RESTART_AFTER_MS).toBe(10_000);
    const started = 10_000;
    const now = started + REST_SERVICE_RESTART_AFTER_MS - 1;
    expect(step(now + REST_SERVICE_MAX_MS, now, started)).toBe("none");
    expect(step(now + 1 + REST_SERVICE_MAX_MS, now + 1, started)).toBe("restart");
  });

  it("uses none for rests too long or too short, which stops any running one", () => {
    expect(step(10_000 + REST_SERVICE_MAX_MS + 1, 10_000, null)).toBe("none");
    expect(step(10_500, 10_000, 5000)).toBe("none");
  });
});

describe("run notification actions", () => {
  const run = () => startRun({ id: "r", kind: "run", unit: "km", now: 0 });

  it("offers Pause and Finish while recording or auto-paused, Resume and Finish while paused, as the run screen", () => {
    expect(runActions("recording", TOKEN)).toEqual([
      { id: "pause", label: "Pause", inPlace: true, url: `fourcore://run?action=pause&token=${TOKEN}` },
      { id: "finish", label: "Finish", inPlace: false, url: `fourcore://run?action=finish&token=${TOKEN}` },
    ]);
    expect(runActions("auto-paused", TOKEN).map((a) => a.id)).toEqual(["pause", "finish"]);
    expect(runActions("paused", TOKEN)).toEqual([
      { id: "resume", label: "Resume", inPlace: false, url: `fourcore://run?action=resume&token=${TOKEN}` },
      { id: "finish", label: "Finish", inPlace: false, url: `fourcore://run?action=finish&token=${TOKEN}` },
    ]);
  });

  it("offers no buttons without a token, since a link without one could do nothing", () => {
    expect(runActions("recording", "")).toEqual([]);
    expect(runActions("paused", "short")).toEqual([]);
  });

  it("opens the run screen's own link, with the token", () => {
    expect(runActionLink("finish", TOKEN)).toBe(`${OUTSIDE_LINKS.run}?action=finish&token=${TOKEN}`);
    expect(runActionLink("resume", "a b&c")).toBe(`${OUTSIDE_LINKS.run}?action=resume&token=a%20b%26c`);
  });

  it("reads only its own actions from a link", () => {
    expect(runActionFromLink("finish")).toBe("finish");
    expect(runActionFromLink("pause")).toBe("pause");
    expect(runActionFromLink(["resume", "finish"])).toBe("resume");
    for (const other of [undefined, null, "", "delete", 3, ["x"]]) expect(runActionFromLink(other)).toBeNull();
  });

  it("carries the actions and whether location is off", () => {
    const recording = runOutside(run(), 1000, TOKEN);
    expect(recording.paused).toBe(false);
    expect(recording.actions.map((a) => a.id)).toEqual(["pause", "finish"]);
    const paused = runOutside(pauseRun(run(), 5000), 6000, TOKEN);
    expect(paused.paused).toBe(true);
    expect(paused.actions.map((a) => a.id)).toEqual(["resume", "finish"]);
    // iPhone passes no token: no buttons (a Live Activity has none).
    expect(runOutside(run(), 1000).actions).toEqual([]);
  });
});

describe("what a run link may do", () => {
  it("acts only with this launch's token, which only 4Core's own notification carries", () => {
    for (const action of ["pause", "resume", "finish"]) expect(runLinkAction({ action, token: TOKEN }, TOKEN)).toBe(action);
    expect(runLinkAction({ action: ["resume"], token: [TOKEN] }, TOKEN)).toBe("resume");
  });

  it("does nothing but open the run screen for a link from anywhere else", () => {
    // A web page or another app: no token, a guessed one, or one from before 4Core started again.
    expect(runLinkAction({ action: "resume" }, TOKEN)).toBeNull();
    expect(runLinkAction({ action: "resume", token: "" }, TOKEN)).toBeNull();
    expect(runLinkAction({ action: "finish", token: "guess" }, TOKEN)).toBeNull();
    expect(runLinkAction({ action: "pause", token: "1f8e2c4a-7b1d-4e5f-9a6c-3d2b1a0e9f8c" }, TOKEN)).toBeNull();
    expect(runLinkAction({ action: "pause", token: 7 }, TOKEN)).toBeNull();
    expect(runLinkAction({ action: "delete", token: TOKEN }, TOKEN)).toBeNull();
  });

  it("does nothing when this launch has no token, even for a link that matches it", () => {
    expect(runLinkAction({ action: "resume", token: "" }, "")).toBeNull();
    const short = "x".repeat(RUN_LINK_TOKEN_MIN - 1);
    expect(runLinkAction({ action: "resume", token: short }, short)).toBeNull();
  });
});
