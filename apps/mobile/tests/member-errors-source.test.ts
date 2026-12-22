// Raw Supabase and network text never reaches a member (ux-audit A-010). The rule is in core member-error.ts; these
// checks keep the screens on it: no toast shows an error's own message, and a taken name is found by its code.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../src", path), "utf8");

/** Every site the audit listed (lib/profile-photo.ts was fixed by #104 with ownErrorWords, which keeps MemberError words too). */
const SITES = [
  "app/squad/new-post.tsx",
  "app/squad/add.tsx",
  "app/squad/post/[id].tsx",
  "app/squad/chat/[id].tsx",
  "app/squad/group/join.tsx",
  "app/squad/group/new.tsx",
  "app/squad/challenge/new.tsx",
  "components/squad/ChallengeCard.tsx",
  "app/settings/moderation.tsx",
  "app/settings/account.tsx",
  "app/settings/profile.tsx",
  "app/settings/report.tsx",
  "app/settings/connected.tsx",
  "app/(onboarding)/join.tsx",
  "app/library/new.tsx",
  "app/log/describe.tsx",
  "app/(onboarding)/username.tsx",
  "lib/profile-photo.ts",
];

// An error's own words: e.message, error.message, err.message, or (x as Error).message.
const RAW = /\b(e|err|error)\.message\b|as Error\)\.message/;

describe("errors a member sees", () => {
  test("no fixed site passes an error's own message on", () => {
    const bad = SITES.filter((f) => RAW.test(read(f)));
    expect(bad).toEqual([]);
  });

  test("each fixed site that shows a thrown error goes through memberMessage", () => {
    const missing = SITES.filter((f) => f !== "app/(onboarding)/username.tsx" && !read(f).includes("memberMessage("));
    expect(missing).toEqual([]);
  });

  test("a taken name is found by its code, never by matching the database's words", () => {
    for (const f of ["app/(onboarding)/username.tsx", "app/settings/profile.tsx", "app/library/new.tsx"]) {
      const src = read(f);
      expect([f, /duplicate\|unique/i.test(src)]).toEqual([f, false]);
      expect([f, src.includes("isUniqueViolation(e)")]).toEqual([f, true]);
    }
  });

  test("the coach's error message is always a member's: a thrown error through memberMessage", () => {
    // A streamed "error" event carries the coach function's own member words, so only the catch is checked.
    const src = read("data/coach.ts");
    expect(src).toContain('message: memberMessage(error, t("errors:coach.unavailable"))');
    expect(src).not.toMatch(/as Error\)\.message/);
  });
});
