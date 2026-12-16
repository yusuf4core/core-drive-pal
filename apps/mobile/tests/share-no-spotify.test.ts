// Spotify's rules: its content never appears on a 4Core share card. The cards are drawn from core's words and the
// share scene, so neither may reach the music player or anything from Spotify.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..", "..", "..");
const CARD_FILES = [
  "packages/core/src/share-cards.ts",
  "apps/mobile/src/components/share/scene.ts",
  "apps/mobile/src/components/share/art.ts",
  "apps/mobile/src/components/share/ShareCardView.tsx",
  "apps/mobile/src/components/share/useCardExport.tsx",
  "apps/mobile/src/lib/share-image.ts",
];

test("share cards never use music or Spotify content", () => {
  for (const f of CARD_FILES) {
    const src = readFileSync(join(root, f), "utf8");
    expect({ f, hit: /spotify|music|nowPlaying|artworkUrl/i.exec(src)?.[0] ?? null }).toEqual({ f, hit: null });
  }
});
