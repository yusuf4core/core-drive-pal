// A link is outside input: the system hands it to redirectSystemPath with no catch around it, so that function must
// never throw, and every other place the app reads a link or a returned URL decodes through safeDecode.
import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { takePendingLink } from "../src/lib/pending-link";
import { redirectSystemPath } from "../src/app/+native-intent";

const SRC = join(import.meta.dir, "../src");
const POST = "6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.tsx?$/.test(name) ? [full] : [];
  });
}

describe("links never throw", () => {
  test("a malformed link on a cold start is left to the router", () => {
    for (const path of ["fourcore://group/%E0%A4%A", "fourcore://invite/%E0%A4%A", "/group/%E0%A4%A", "https://app.4corefuel.com/invite/%E0%A4%A", "/group/%", "/invite/%zz", "fourcore://collections/%E0%A4%A", "https://app.4corefuel.com/collections/%E0%A4%A", "/collections/%E0%A4%A"]) {
      expect(redirectSystemPath({ path, initial: true })).toBe(path);
      expect(redirectSystemPath({ path, initial: false })).toBe(path);
      expect(takePendingLink()).toBeNull();
    }
    // A malformed Apple return still never reaches the router: open, it stays where it was; from closed, home.
    for (const path of ["fourcore://auth/apple?state=%E0%A4%A&id_token=%", "/auth/apple?code=%zz"]) {
      expect(redirectSystemPath({ path, initial: false })).toBeNull();
      expect(redirectSystemPath({ path, initial: true })).toBe("/");
      expect(takePendingLink()).toBeNull();
    }
  });

  test("a good link on a cold start is kept and the app starts as usual, as on main", () => {
    expect(redirectSystemPath({ path: "fourcore://group/abcd-2345", initial: true })).toBe("/");
    expect(takePendingLink()).toEqual({ kind: "group", code: "ABCD2345" });
    expect(redirectSystemPath({ path: `https://app.4corefuel.com/post/${POST}`, initial: true })).toBe("/");
    expect(takePendingLink()).toEqual({ kind: "post", id: POST });
    expect(redirectSystemPath({ path: "/invite/WXYZ-6789", initial: false })).toBe("/invite/WXYZ-6789");
    expect(takePendingLink()).toBeNull();
  });

  test("redirectSystemPath guards its whole body", () => {
    const src = readFileSync(join(SRC, "app/+native-intent.tsx"), "utf8");
    const body = src.slice(src.indexOf("export function redirectSystemPath"));
    // `string | null`: Apple's return link (Sign in with Apple on Android, #116) answers null while the app is open, so
    // the router does nothing. It is checked inside the same try.
    expect(body).toMatch(/^export function redirectSystemPath\([^)]*\): string \| null \{\n  try \{\n    const apple = routeForAppleReturn\(path, initial\);/);
    expect(body).toContain("} catch {\n    return path;\n  }\n}");
  });

  test("no app code calls decodeURIComponent or decodeURI itself", () => {
    const found = files(SRC).filter((f) => /\bdecodeURI(Component)?\(/.test(readFileSync(f, "utf8")));
    expect(found).toEqual([]);
  });
});
