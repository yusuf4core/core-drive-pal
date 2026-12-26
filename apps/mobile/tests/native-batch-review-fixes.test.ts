// The on-screen review fixes for the native batch (widgets, rest timer and runs outside the app, music, Health Connect):
// each is wired where the review found it. The rules themselves are tested in packages/core.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { t } from "@4core/core/i18n";
import { redirectSystemPath } from "../src/app/+native-intent";

const src = (path: string) => readFileSync(join(import.meta.dir, "../src", path), "utf8");

describe("the Android widget after a light or dark switch", () => {
  it("redraws by the core rule, which counts the phone's light or dark and the app coming to the front", () => {
    // The glue and its sender (which keeps what was last shown).
    const lib = src("lib/home-widget.ts") + src("lib/home-widget-send.ts");
    expect(lib).toContain("platform: Platform.OS,");
    expect(lib).toContain("homeWidgetNeedsRedraw({ platform: deps.platform, last, lastScheme, next: data, scheme, cameToFront: o.cameToFront })");
    expect(lib).not.toContain("homeWidgetChanged(");
    expect(lib).toContain("Appearance.addChangeListener(() => again(false))");
    expect(lib).toContain('AppState.addEventListener("change", (s) => s === "active" && again(true))');
    // Only once a drawing went through: a refused one is tried again next time.
    expect(lib.indexOf("lastScheme = scheme;")).toBeGreaterThan(lib.indexOf("last = data;"));
  });

  it("is watched from the root layout for as long as the app runs", () => {
    expect(src("app/_layout.tsx")).toContain("useEffect(() => watchHomeWidget(), []);");
  });
});

describe("a widget tap while another screen is open", () => {
  it("goes back to the Today tab, closing what is above it, instead of adding a second Today", () => {
    expect(src("app/+native-intent.tsx")).toContain('if (!initial) return isHomeLink(path) && goHomeFromLink() !== "router" ? null : path;');
    const home = src("lib/home-link.ts");
    expect(home).toContain("const action = homeLinkAction(state, router.canDismiss(), shown);");
    expect(home).toContain('if (action === "home") {\n    router.dismissTo("/");');
    // Live screens stay open: home-link-live-screens.test.ts.
  });

  it("never throws, whatever the router does", () => {
    expect(() => redirectSystemPath({ path: "fourcore:///", initial: false })).not.toThrow();
    expect([null, "fourcore:///"]).toContain(redirectSystemPath({ path: "fourcore:///", initial: false }));
    expect(redirectSystemPath({ path: "fourcore:///logger", initial: false })).toBe("fourcore:///logger");
  });
});

describe("words outside the app and in music", () => {
  it("the run Live Activity calls the average pace what the live run screen calls it", () => {
    expect(t("train:outsideApp.pace")).toBe("Average");
    // The run screen puts the unit in its label; the Activity puts it beside the figure.
    expect(t("screens:run.index.average", { paceUnit: "/mi" })).toBe(`${t("train:outsideApp.pace")} /mi`);
    expect(src("lib/outside-app.ts")).toContain('pace: t("train:outsideApp.pace")');
  });

  it("Audio apps says what 4Core sees on this phone, and the access line only to a member who gave access", () => {
    const apps = src("app/music/apps.tsx");
    expect(apps).toContain('audioAppsNote(musicReach({ anyControl: AUDIO_APPS.some((a) => capability(a.id) === "control"), mediaControls: hasMediaControls, hasAccess: hasNotificationAccess() }))');
    expect(apps).toContain("showTurnOffAccess({ mediaControls: hasMediaControls, hasAccess: hasNotificationAccess() })");
    expect(apps).not.toContain('{hasMediaControls ? <Text variant="caption" tone="muted">{t("screens:music.apps.turnOffAccess")}');
  });

  it("Training > Music app says what the button does, and marks an app not on this phone", () => {
    expect(t("screens:settings.training.opensFromTheMusicButton")).toBe("Tap the music button in a workout to open this app.");
    const training = src("app/settings/training.tsx");
    expect(training).toContain("musicAppRowNote(installed === null ? null : installed.includes(a.id))");
    expect(training).toContain("disabled={note !== null}");
  });
});

describe("Health Connect, when it is on", () => {
  it("says calories burned, as Android's permission sheet does, and weight in Connected apps", () => {
    expect(t("screens:settings.healthConnect.workoutsWhy")).toContain("calories burned");
    expect(t("train:activitySources.workoutsStepsHeartRateAnd")).toContain("weight");
  });

  it("says when nothing came in on connecting", () => {
    expect(src("data/connections.ts")).toContain("return healthConnectReadResult(batch);");
    expect(src("data/connections.ts")).toContain("return { result: read };");
    expect(src("app/settings/health-connect.tsx")).toContain('t("screens:settings.healthConnect.nothingYet")');
  });

  it("says it could not read when the read failed, never that there was nothing to bring in", () => {
    expect(src("app/settings/health-connect.tsx")).toMatch(/: result === "unread"\s+\? t\("screens:settings\.healthConnect\.couldNotRead"\)/);
    expect(t("screens:settings.healthConnect.couldNotRead")).toBe("Connected, but 4Core couldn’t read Health Connect just now. Try Sync now in Connected apps.");
  });
});
