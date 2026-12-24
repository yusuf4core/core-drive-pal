import { describe, expect, test } from "bun:test";
import { bodyFromAppsLine, burnBackLine, connectedAppsSummary, namesHealthConnect, stepsChallengeLine } from "../src/health-app-names.ts";

const iphone = { platform: "ios", healthConnect: true };
const iphoneOff = { platform: "ios", healthConnect: false };
const androidOff = { platform: "android", healthConnect: false };
const androidOn = { platform: "android", healthConnect: true };
const lines = (p) => [connectedAppsSummary(p), burnBackLine(p, "300 kcal"), bodyFromAppsLine(p), stepsChallengeLine(p)];

describe("naming Health Connect", () => {
  test("only on Android with the flag on", () => {
    expect(namesHealthConnect(androidOn)).toBe(true);
    for (const p of [iphone, iphoneOff, androidOff, { platform: "web", healthConnect: true }]) expect(namesHealthConnect(p)).toBe(false);
  });

  test("no line names it on iPhone, or on Android with the flag off", () => {
    for (const p of [iphone, iphoneOff, androidOff]) for (const line of lines(p)) expect(line).not.toContain("Health Connect");
  });

  test("each line names only what that phone can connect", () => {
    expect(connectedAppsSummary(iphone)).toBe("Strava and Google Health");
    expect(connectedAppsSummary(androidOn)).toBe("Strava, Google Health and Health Connect");
    expect(burnBackLine(iphone, "300 kcal")).toBe("Sessions from Strava or Google Health add nothing unless you turn this on. Up to 300 kcal a day.");
    expect(burnBackLine(androidOn, "300 kcal")).toContain("Health Connect");
    expect(bodyFromAppsLine(iphone)).toBe("Readings from Google Health come in by themselves once connected. One you enter wins on the same day.");
    expect(bodyFromAppsLine(androidOn)).toContain("Health Connect");
    expect(stepsChallengeLine(iphone)).toBe("10,000 steps a day comes with Google Health. Finish a challenge for 20 XP. It doesn’t count towards leagues.");
    expect(stepsChallengeLine(androidOn)).toContain("Health Connect");
  });
});
