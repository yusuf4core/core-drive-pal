// A fast second tap on the music bar can land on an app row while the Audio apps sheet rises, and choose an app the
// member never meant to. The rows take no taps until the sheet settles (acceptsAppChoice in core), and the Spotify
// controls stay as they were.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(join(import.meta.dir, "..", "src", "app", "music", "apps.tsx"), "utf8");

describe("Audio apps sheet", () => {
  test("ignores a choice made as the sheet opens", () => {
    expect(src).toContain("const [openedAt] = useState(() => Date.now());");
    expect(src).toContain("if (busy || !acceptsAppChoice(openedAt, Date.now())) return;");
    // Every row goes through choose, so the guard covers them all.
    expect(src).toContain("onPress={() => void choose(a.id)}");
    expect(src.match(/chooseApp\(/g)?.length).toBe(1);
  });

  test("keeps Disconnect Spotify", () => {
    expect(src).toContain('music.active === "spotify" && music.connected ? <Button label={t("screens:music.apps.disconnectSpotify")}');
    expect(src).toContain('onPress={() => void disconnectApp("spotify")}');
  });
});
