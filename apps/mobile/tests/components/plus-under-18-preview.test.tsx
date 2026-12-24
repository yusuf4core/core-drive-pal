// The development previews of 4Core Plus for an under 18 (fourcore://dev/plus?...&age=16) say in one line that the page
// is empty on purpose, so a reviewer can tell it from a broken page. A real under 18 member still sees nothing: the
// line is drawn only by the development preview. How these tests run: tests/README.md.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react-native/pure";
import { Under18PreviewNote } from "../../src/components/plus/Under18PreviewNote";

const APP = join(import.meta.dir, "../..");
const read = (path: string) => readFileSync(join(APP, path), "utf8");
const NOTE = "Development preview: nothing of 4Core Plus shows to under 18s, so this page is empty on purpose.";

function files(dir: string): string[] {
  return readdirSync(join(APP, dir)).flatMap((name) => {
    const path = join(dir, name);
    return statSync(join(APP, path)).isDirectory() ? files(path) : [path];
  });
}
const code = () => files("src").filter((f) => /\.(ts|tsx)$/.test(f));

describe("under 18 development previews of Plus", () => {
  test("draw one plain line", async () => {
    const ui = await render(<Under18PreviewNote />);
    expect(ui.queryByText(NOTE)).not.toBeNull();
  });
  test("the paywall and Subscription previews, a feature's preview and the Profile card show it for an under 18 only", () => {
    expect(read("src/app/dev/plus.tsx")).toMatch(/if \(age < 18 && view !== "youth"\) return <Screen header=\{<Header title=\{t\("screens:settings\.subscription\.subscription"\)\} \/>\}><Under18PreviewNote \/><\/Screen>;/);
    const preview = read("src/components/plus/PlusOffersPreview.tsx");
    expect(preview).toMatch(/\{shows\("profileCard", \{ age, plus \}\) \? <ProfilePlusCard onSeePlus=\{noop\} \/> : age < 18 \? <Under18PreviewNote \/> : null\}/);
    expect(preview).toMatch(/\{age >= 18 && !plus \? <PlusFeaturePreview id=\{id\} onSeePlus=\{noop\} onBack=\{noop\} \/> : age < 18 \? <Under18PreviewNote \/> : null\}/);
  });
  test("no real screen draws it: only the development route and its preview", () => {
    const users = code().filter((f) => /plus:dev\.|Under18PreviewNote/.test(read(f)));
    expect(users.sort()).toEqual(["src/app/dev/plus.tsx", "src/components/plus/PlusOffersPreview.tsx", "src/components/plus/Under18PreviewNote.tsx"]);
    const importers = code().filter((f) => /components\/plus\/PlusOffersPreview/.test(read(f)));
    expect(importers).toEqual(["src/app/dev/plus.tsx"]);
  });
});
