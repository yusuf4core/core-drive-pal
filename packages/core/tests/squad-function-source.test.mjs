// Wiring in the squad edge function that no live suite can see. Alerts for test accounts are logged, not emailed, so
// the alert wording's source never shows in a run; and the local stack has no moderation key, so no run can show that
// OpenAI was not asked about a Strava post. This reads the functions' source, as coach-sent-source.test.mjs does.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const functions = join(import.meta.dir, "../../../supabase/functions");
const read = (path) => readFileSync(join(functions, path), "utf8");
const files = (dir) => readdirSync(join(functions, dir)).flatMap((n) => (statSync(join(functions, dir, n)).isDirectory() ? files(join(dir, n)) : n.endsWith(".ts") ? [join(dir, n)] : []));

describe("a child safety alert always says which check found it", () => {
  const alerts = read("_shared/alerts.ts");

  test("foundBy is required on a minors alert, and has no default", () => {
    expect(alerts).toMatch(/\{ kind: "minors"; itemId: string; what: string; foundBy: UrgentFoundBy \}/);
    expect(alerts).toContain("minorsAlertLine(alert.what, alert.foundBy)");
    expect(alerts).not.toMatch(/foundBy\s*\?\?/);
    expect(alerts).not.toMatch(/foundBy\?:/);
  });

  test("every minors alert passes which check found it, from the verdict's mark", () => {
    const calls = files(".").flatMap((f) => [...read(f).matchAll(/alertTeam\(\{ kind: "minors"[^}]*\}/g)].map((m) => [f, m[0]]));
    expect(calls.length).toBeGreaterThan(0);
    for (const [, call] of calls) expect(call).toContain("foundBy: urgentFoundBy(item.verdict)");
  });

  test("the queue's verdict type carries the mark, so the compiler keeps it", () => {
    const common = read("squad/common.ts");
    expect(common).toContain("export type HeldVerdict = AiVerdict & { mark: string };");
    expect(common).toMatch(/held\?: HeldVerdict/);
    expect(common).toMatch(/verdict: HeldVerdict \}\): Promise<void>/);
  });
});

describe("a Strava post is refused before anything leaves the function", () => {
  const index = read("squad/index.ts");
  const start = index.indexOf("async function addPost");
  const post = index.slice(start, index.indexOf("\nasync function ", start + 1));
  const block = post.slice(post.indexOf("if (workout.data && isStrava("), post.indexOf("}\n", post.indexOf("if (workout.data && isStrava(")) + 1);

  test("the Strava check comes before the word filter, moderation and every photo check", () => {
    const at = post.indexOf("isStrava(");
    expect(at).toBeGreaterThan(0);
    for (const later of ["checkWords(", "checkTextWithAi(", "checkImageWithAi(", "hold(", "refuseWords("]) {
      if (post.includes(later)) expect(post.indexOf(later)).toBeGreaterThan(at);
    }
  });

  test("the refusal reads only the caption, locally, and keeps or sends nothing", () => {
    expect(block).toContain('stravaPostSupport(text(body["caption"]), who.age)');
    expect(block).toContain('no(t("errors:server.stravaPrivate")');
    expect(block).toContain("clearUploads()");
    // Nothing logged either: every logging call the functions use (console.*, or writing to Deno's stdout or stderr).
    for (const never of ["checkWords", "checkTextWithAi", "checkImageWithAi", "hold(", "raiseSupport", "alertTeam", ".insert(", ".upload(", "fetch(", 'body["title"]', "workout.data.title", "console.", "Deno.stdout", "Deno.stderr"]) {
      expect(block).not.toContain(never);
    }
  });
});
