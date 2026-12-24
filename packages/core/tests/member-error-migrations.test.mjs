// The plan functions' refusals are matched by their exact words (NOT_FOR_MEMBERS in member-error.ts). This reads the
// latest definition of each function from supabase/migrations and fails if a refusal there is worded so a member
// would see it, so a reworded migration cannot slip the database's words through to a screen.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { trustedWords } from "../src/member-error.ts";

const DIR = new URL("../../../supabase/migrations/", import.meta.url);

/** Migration files in the order they are applied (by name, which starts with the timestamp). */
const migrations = () =>
  readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((name) => ({ name, sql: readFileSync(new URL(name, DIR), "utf8") }));

/**
 * The body of the last `create [or replace] function <fn>(` across the files, up to its closing `$$;`. The schema may
 * be written or left out (`public.fn`, `"public"."fn"` or plain `fn`): Postgres puts an unprefixed function in public.
 */
function latestDefinition(files, fn) {
  const start = new RegExp(`create\\s+(?:or\\s+replace\\s+)?function\\s+(?:"?public"?\\s*\\.\\s*)?"?${fn}"?\\s*\\(`, "gi");
  let found = null;
  for (const file of files) {
    for (const m of file.sql.matchAll(start)) {
      const end = file.sql.indexOf("$$;", m.index);
      found = { file: file.name, body: file.sql.slice(m.index, end === -1 ? undefined : end) };
    }
  }
  return found;
}

/** The words of every `raise exception '...'` in a body ('' is a quote inside SQL). */
const raised = (body) => [...body.matchAll(/raise\s+exception\s+'((?:[^']|'')*)'/gi)].map((m) => m[1].replaceAll("''", "'"));

/**
 * Refusals a member would see: raised as 42501, a trusted code for rpc calls, so only NOT_FOR_MEMBERS keeps their
 * words off a screen.
 */
const shownToMembers = (body) => raised(body).filter((message) => trustedWords({ code: "42501", message }, "rpc") !== null);

describe("reading the migrations", () => {
  test("takes the latest definition of a function, and the words of its refusals", () => {
    const files = [
      { name: "1_a.sql", sql: "create function public.f(x int) returns void as $$ begin raise exception 'Old words'; end; $$;" },
      { name: "2_b.sql", sql: "create or replace function public.f(x int) returns void as $$ begin raise exception 'It''s new' using errcode = '42501'; end; $$;" },
    ];
    const def = latestDefinition(files, "f");
    expect(def?.file).toBe("2_b.sql");
    expect(raised(def.body)).toEqual(["It's new"]);
  });

  test("finds a definition written without the public. prefix, or quoted", () => {
    const plain = [
      { name: "1_a.sql", sql: "create function public.apply_plan_week(x int) returns void as $$ begin raise exception 'No generated plan to update'; end; $$;" },
      { name: "2_b.sql", sql: "create or replace function apply_plan_week(x int) returns void as $$ begin raise exception 'Your plan was not found'; end; $$;" },
    ];
    expect(latestDefinition(plain, "apply_plan_week")?.file).toBe("2_b.sql");
    const quoted = [...plain, { name: "3_c.sql", sql: 'CREATE OR REPLACE FUNCTION "public"."apply_plan_week" (x int) returns void as $$ begin null; end; $$;' }];
    expect(latestDefinition(quoted, "apply_plan_week")?.file).toBe("3_c.sql");
    // Another function whose name only starts the same is not taken for it.
    const longer = [...plain, { name: "4_d.sql", sql: "create function apply_plan_week_v2(x int) returns void as $$ begin null; end; $$;" }];
    expect(latestDefinition(longer, "apply_plan_week")?.file).toBe("2_b.sql");
  });

  test("still fails when an unprefixed latest definition words a refusal a member would see", () => {
    const files = [
      { name: "1_a.sql", sql: "create function public.apply_goal_week(x int) returns void as $$ begin raise exception 'No event plan to update' using errcode = '42501'; end; $$;" },
      { name: "2_b.sql", sql: "create or replace function apply_goal_week(x int) returns void as $$ begin raise exception 'No event plan to update'; raise exception 'Event plan missing for this member' using errcode = '42501'; end; $$;" },
    ];
    expect(shownToMembers(latestDefinition(files, "apply_goal_week").body)).toEqual(["Event plan missing for this member"]);
    // The kept words alone pass.
    expect(shownToMembers(latestDefinition(files.slice(0, 1), "apply_goal_week").body)).toEqual([]);
  });
});

describe("plan refusals stay in sync with NOT_FOR_MEMBERS", () => {
  const files = migrations();
  for (const [fn, words] of [
    ["apply_plan_week", "No generated plan to update"],
    ["apply_goal_week", "No event plan to update"],
  ]) {
    test(`${fn}: every refusal in its latest definition is kept from members`, () => {
      const def = latestDefinition(files, fn);
      expect(def).not.toBeNull();
      expect(raised(def.body)).toContain(words);
      expect(shownToMembers(def.body)).toEqual([]);
    });
  }
});
