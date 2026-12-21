import { describe, expect, it } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { FREE_FOREVER_IDS, freeForever } from "../src/free-forever.ts";
import { FREE_LINE } from "../src/onboarding-flow.ts";

describe("Free for everyone list", () => {
  it("has the spec’s list, in order", () => {
    expect(FREE_FOREVER_IDS).toEqual(["barcode", "logging", "plans", "logger", "social"]);
    const list = freeForever();
    expect(list.title).toBe("Free for everyone");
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

  it("never says “forever” to members, in any language file or the store listing", () => {
    const dir = new URL("../languages/", import.meta.url);
    const hits = [];
    const walk = (value, path) => {
      if (typeof value === "string") {
        if (/forever/i.test(value)) hits.push(`${path}: ${value}`);
      } else if (value && typeof value === "object") {
        for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`);
      }
    };
    for (const lang of readdirSync(dir)) {
      for (const file of readdirSync(new URL(`${lang}/`, dir)).filter((f) => f.endsWith(".json"))) {
        walk(JSON.parse(readFileSync(new URL(`${lang}/${file}`, dir), "utf8")), `${lang}/${file}`);
      }
    }
    const listing = readFileSync(new URL("../../../docs/store-listing.md", import.meta.url), "utf8");
    const listingBlock = listing.slice(listing.indexOf(`${freeForever().title}\n- `));
    if (/forever/i.test(listingBlock)) hits.push("docs/store-listing.md");
    expect(hits).toEqual([]);
  });
});
