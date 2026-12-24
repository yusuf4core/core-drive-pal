import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Post to Squad on the finish screens comes only through offersPostToSquad in core (tested in
// packages/core/tests/post-to-squad.test.mjs), read by useOffersPostToSquad in data/squad.ts. An under 18 whose Squad or
// posting is off does not see the button at all. These tests pin that each screen draws it only behind that one hook,
// with nothing in its place, and that no other screen offers the way in to a new post.
const SRC = join(import.meta.dir, "..", "src");
const src = (p: string) => readFileSync(join(SRC, p), "utf8");
const SCREENS = ["app/logger/index.tsx", "app/run/index.tsx", "app/workout/[id].tsx"] as const;
const NEW_POST = 'pathname: "/squad/new-post"';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p.slice(SRC.length + 1)] : [];
  });
}

describe("Post to Squad on the finish screens", () => {
  it("the hook reads the age and settings and asks the core rule, nothing else", () => {
    const data = src("data/squad.ts");
    const hook = data.slice(data.indexOf("export function useOffersPostToSquad(): boolean {"));
    const body = hook.slice(0, hook.indexOf("\n}\n"));
    expect(body).toContain("const age = useAge();");
    expect(body).toContain("const s = useSettings();");
    expect(body).toContain("return offersPostToSquad({ age, squadOn: s.data?.squad_on, postsOn: s.data?.posts_on });");
    expect(data).toMatch(/import \{[^}]*\boffersPostToSquad\b[^}]*\} from "@4core\/core\/squad";/);
  });

  for (const screen of SCREENS) {
    it(`${screen} draws the button only when the rule says so`, () => {
      const s = src(screen);
      expect(s).toContain('import { useOffersPostToSquad } from "@/data/squad";');
      expect(s.match(/useOffersPostToSquad\(\)/g)).toHaveLength(1);
      expect(s).toContain("const offersPost = useOffersPostToSquad();");
      // One way in to a new post, and it sits inside `offersPost ? ... : null`, with nothing drawn in its place.
      expect(s.split(NEW_POST)).toHaveLength(2);
      const at = s.indexOf(NEW_POST);
      const open = s.lastIndexOf("{offersPost ? ", at);
      expect(open).toBeGreaterThan(-1);
      const close = s.indexOf(": null}", at);
      expect(close).toBeGreaterThan(at);
      // The guarded part holds the button's words and its press, and the words appear nowhere else.
      const guarded = s.slice(open, close);
      expect(guarded).toMatch(/\.postToSquad"\)/);
      expect(s.match(/\.postToSquad"\)/g)).toHaveLength(1);
      // Nothing else is drawn when the rule says no: the branch ends in null, so the rest of the list closes up.
      expect(s.slice(close, close + ": null}".length)).toBe(": null}");
      expect(guarded).not.toMatch(/: null\}/);
      // No age or settings of its own for this button.
      expect(s).not.toMatch(/squad_on|posts_on|useSquadOn/);
    });
  }

  it("no other screen outside Squad opens a new post", () => {
    const openers = files(SRC).filter((p) => !p.startsWith("app/squad/") && src(p).includes(NEW_POST));
    expect(openers.sort()).toEqual([...SCREENS].sort());
  });
});
