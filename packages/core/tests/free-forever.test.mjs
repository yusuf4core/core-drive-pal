import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { FREE_FOREVER_IDS, freeForever } from "../src/free-forever.ts";
import { FREE_LINE } from "../src/onboarding-flow.ts";

describe("Free forever list", () => {
  it("has the spec’s list, in order", () => {
    expect(FREE_FOREVER_IDS).toEqual(["barcode", "logging", "plans", "logger", "social"]);
    const list = freeForever();
    expect(list.title).toBe("Free forever");
    expect(list.items.map((i) => i.label)).toEqual([
      "Barcode scanning",
      "All logging: food, water, workouts and runs",
      "Generated and custom plans",
      "The workout logger",
      "Friends, groups and leagues",
    ]);
    expect(list.footer).toBe("These are never behind a paywall.");
  });

  it("matches the store listing word for word", () => {
    const doc = readFileSync(new URL("../../../docs/store-listing.md", import.meta.url), "utf8");
    const list = freeForever();
    const block = [list.title, ...list.items.map((i) => `- ${i.label}`), "", list.footer].join("\n");
    expect(doc).toContain(block);
  });

  it("leaves the welcome line about the whole app as it was", () => {
    expect(FREE_LINE()).toBe("Free to use. No card needed.");
  });
});
