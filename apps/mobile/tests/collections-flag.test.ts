// Collections are a big design change waiting for the owner: the flag stays off on every branch until approved, and
// every way in checks it.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");

test("FEATURES.collections is off", () => {
  expect(src("lib/features.ts")).toMatch(/\bcollections: false,/);
});

test("the strip and the screen both check the flag", () => {
  expect(src("components/collections/CollectionStrip.tsx")).toContain("if (!FEATURES.collections) return null;");
  expect(src("app/collections/[id].tsx")).toContain('if (!FEATURES.collections) return <Redirect href="/" />;');
});

test("Fuel and Train draw the strip, not the views directly", () => {
  expect(src("app/(tabs)/fuel/index.tsx")).toContain('<CollectionStrip area="fuel" />');
  expect(src("app/(tabs)/train/index.tsx")).toContain('<CollectionStrip area="train" />');
  for (const tab of ["app/(tabs)/fuel/index.tsx", "app/(tabs)/train/index.tsx"]) expect(src(tab)).not.toContain("CollectionViews");
});

test("a food opens its log screen and nothing is saved from the collection itself", () => {
  const screen = src("app/collections/[id].tsx");
  expect(screen).toContain("openConfirm(");
  expect(screen).not.toMatch(/mutate|addFood|useFuelActions/);
});
