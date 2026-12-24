// A fast second tap on the music bar can land on an app row while the Audio apps sheet rises, and choose an app the
// member never meant to. The rows take no taps until the sheet settles (acceptsAppChoice in core). Spotify's Web API
// is gone: Spotify opens, and on Android it is controlled through its media session like any other app.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Glob } from "bun";

const src = readFileSync(join(import.meta.dir, "..", "src", "app", "music", "apps.tsx"), "utf8");

describe("Audio apps sheet", () => {
  test("ignores a choice made as the sheet opens", () => {
    expect(src).toContain("const [openedAt] = useState(() => Date.now());");
    expect(src).toContain("if (busy || !acceptsAppChoice(openedAt, Date.now())) return;");
    // Every row goes through choose, so the guard covers them all.
    expect(src).toContain("onPress={() => void choose(a.id)}");
    expect(src.match(/chooseApp\(/g)?.length).toBe(1);
  });

  test("has no Spotify sign-in, client ID or Web API anywhere in the app", () => {
    const root = join(import.meta.dir, "..");
    const core = join(root, "..", "..", "packages", "core", "src");
    const hits: string[] = [];
    const scan = (dir: string, pattern: string) => {
      for (const f of new Glob(pattern).scanSync(dir)) {
        const text = readFileSync(join(dir, f), "utf8");
        if (/EXPO_PUBLIC_SPOTIFY_CLIENT_ID|spotifyClientId|accounts\.spotify\.com|api\.spotify\.com|spotify-callback|SPOTIFY_SCOPES/.test(text)) hits.push(join(dir, f));
      }
    };
    scan(root, "{src,modules}/**/*.{ts,tsx,kt,swift}");
    scan(core, "**/*.ts");
    expect(hits).toEqual([]);
    expect(readFileSync(join(root, ".env.example"), "utf8")).not.toContain("SPOTIFY");
  });
});
