// The lines that name health apps (health-app-names.ts in core) take this phone from healthAppPhone(): the real
// platform and the real flag, as healthConnectReady() reads them. Never Health Connect on iPhone or with the flag off.
import { afterEach, describe, expect, it } from "bun:test";
import { FEATURES } from "../src/lib/features";
import { healthAppPhone, healthConnectReady } from "../src/lib/health-connect";
import { setPlatform } from "./setup/native";

const flag = FEATURES.healthConnect;
const set = (platform: "ios" | "android", on: boolean) => {
  setPlatform(platform);
  (FEATURES as { healthConnect: boolean }).healthConnect = on;
};

describe("healthAppPhone is this phone, as it is", () => {
  // The platform goes back before every test (setup); the flag goes back here.
  afterEach(() => void ((FEATURES as { healthConnect: boolean }).healthConnect = flag));

  it("with the flag off (as it lands), it never names Health Connect, on Android either", () => {
    set("android", false);
    expect(healthAppPhone()).toEqual({ platform: "android", healthConnect: false });
    expect(healthConnectReady()).toBe(false);
  });

  it("on iPhone it says iPhone", () => {
    set("ios", false);
    expect(healthAppPhone()).toEqual({ platform: "ios", healthConnect: false });
  });

  it("with the flag on, Android names Health Connect", () => {
    set("android", true);
    expect(healthAppPhone()).toEqual({ platform: "android", healthConnect: true });
    expect(healthConnectReady()).toBe(true);
  });
});
