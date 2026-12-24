// react-native-purchases stays on version 11.
//
// Why: this app builds iOS with CocoaPods. From version 12 the package installs on iOS through Swift Package Manager
// only (its README says CocoaPods is not supported, and that an Expo app whose native dependencies still need CocoaPods
// should stay on version 11). Version 12's podspec asks for the pod PurchasesHybridCommon 21.x, which was never
// published to CocoaPods (trunk took no new versions after the start of December 2026), so `pod install` fails and no
// iPhone build can be made. Version 11.1.1 asks for PurchasesHybridCommon 20.16.0, which is on trunk.
//
// Before this can move to 12 or later: the app must build iOS with Expo's Swift Package Manager support (every native
// dependency on it, or kept as pods alongside), proved by a local `expo prebuild --platform ios` and a simulator compile.
// Then change these tests and the line in CLAUDE.md's Mobile section together.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const root = join(import.meta.dir, "..");
const pin = (JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { dependencies: Record<string, string> }).dependencies["react-native-purchases"];
const installed = dirname(require.resolve("react-native-purchases/package.json", { paths: [root] }));
const read = (f: string) => readFileSync(join(installed, f), "utf8");

describe("react-native-purchases installs with CocoaPods", () => {
  test("pinned exactly, on major 11", () => {
    expect(pin).toMatch(/^11\.\d+\.\d+$/);
  });
  test("the installed package is the pinned one (package.json and bun.lock agree)", () => {
    expect((JSON.parse(read("package.json")) as { version: string }).version).toBe(pin);
  });
  test("its podspec asks for PurchasesHybridCommon 20.x, a pod that is on CocoaPods trunk", () => {
    const podspec = read("RNPurchases.podspec");
    expect(podspec).toMatch(/spec\.dependency\s+"PurchasesHybridCommon", '20\.\d+\.\d+'/);
  });
  test("its README does not say CocoaPods is unsupported", () => {
    expect(read("README.md")).not.toMatch(/Swift Package Manager \(SPM\) only|CocoaPods isn.t supported/i);
  });
});
