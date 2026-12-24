import { describe, expect, it } from "bun:test";
import {
  DEFAULTS_QUERY,
  GRANTS_QUERY,
  defaultStatements,
  differingObjects,
  fingerprint,
  grantKey,
  isReadOnlyQuery,
  matchStatements,
  readOnly,
  readOnlyRows,
  testOnlyObjects,
  type DefaultRow,
  type GrantRow,
} from "../scripts/grants";
import { writeStepProblem } from "../scripts/test-project-guard";

const row = (over: Partial<GrantRow>): GrantRow => ({ kind: "table", schema: "public", name: "food_logs", detail: "", grantee: "authenticated", privilege: "SELECT", grantable: false, ...over });
const live = { SUPABASE_PROJECT_REF: "livelivelivelivelive", SUPABASE_URL: "https://livelivelivelivelive.supabase.co" };

describe("writing to the test project", () => {
  it("refuses any project not named 4core-test, and live whatever its name", () => {
    expect(writeStepProblem("4core-test", "testtesttesttesttest", live)).toBeNull();
    expect(writeStepProblem("core-drive-pal", "testtesttesttesttest", live)).toMatch(/not named 4core-test/);
    expect(writeStepProblem(undefined, "testtesttesttesttest", live)).toMatch(/not named/);
    expect(writeStepProblem("4core-test", live.SUPABASE_PROJECT_REF, live)).toMatch(/live project/);
    expect(writeStepProblem("4core-test", undefined, live)).toMatch(/No project ref/);
  });
});

describe("reading live", () => {
  it("sends only a single select, inside a read-only transaction", () => {
    expect(isReadOnlyQuery(GRANTS_QUERY)).toBe(true);
    expect(isReadOnlyQuery(DEFAULTS_QUERY)).toBe(true);
    expect(isReadOnlyQuery("select version from supabase_migrations.schema_migrations")).toBe(true);
    expect(isReadOnlyQuery("select 1; drop table public.profiles")).toBe(false);
    expect(isReadOnlyQuery("grant all on table public.profiles to anon")).toBe(false);
    expect(isReadOnlyQuery("delete from public.profiles")).toBe(false);
    const text = readOnly("select 1 as one");
    expect(text.startsWith("set transaction read only;\n")).toBe(true);
    expect(text).toContain("current_setting('transaction_read_only') as read_only");
    expect(text).toContain("from (\nselect 1 as one\n) q");
    expect(() => readOnly("update public.profiles set bio = ''")).toThrow(/Only a single select/);
  });

  it("refuses an answer that does not prove it ran read-only", () => {
    expect(readOnlyRows([{ read_only: "on", rows: [{ one: 1 }] }])).toEqual([{ one: 1 }]);
    expect(readOnlyRows([{ read_only: "on", rows: "[{\"one\":1}]" }])).toEqual([{ one: 1 }]);
    expect(readOnlyRows([{ read_only: "on", rows: [] }])).toEqual([]);
    expect(() => readOnlyRows([{ read_only: "off", rows: [{ one: 1 }] }])).toThrow(/read-only/);
    expect(() => readOnlyRows([{ one: 1 }])).toThrow(/read-only/);
    expect(() => readOnlyRows([])).toThrow(/read-only/);
    expect(() => readOnlyRows(undefined)).toThrow(/read-only/);
    expect(() => readOnlyRows([{ read_only: "on" }])).toThrow(/no rows/);
  });
});

describe("matching privileges", () => {
  it("clears the API roles, then grants live's, tables before columns", () => {
    const liveRows = [
      row({}),
      row({ privilege: "INSERT" }),
      row({ grantee: "postgres", privilege: "SELECT" }),
      row({ kind: "column", detail: "name", grantee: "anon", privilege: "UPDATE" }),
      row({ kind: "routine", name: "my_league", grantee: "authenticated", privilege: "EXECUTE" }),
      row({ name: "only_on_live" }),
    ];
    const testRows = [row({ grantee: "postgres" }), row({ kind: "routine", name: "my_league", grantee: "postgres", privilege: "EXECUTE" })];
    const out = matchStatements(liveRows, testRows);
    expect(out).toEqual([
      'revoke all on routine "public"."my_league"() from "anon", "authenticated", "service_role", public;',
      'grant execute on routine "public"."my_league"() to "authenticated";',
      'revoke all on table "public"."food_logs" from "anon", "authenticated", "service_role", public;',
      'grant select on table "public"."food_logs" to "authenticated";',
      'grant insert on table "public"."food_logs" to "authenticated";',
      'grant update ("name") on table "public"."food_logs" to "anon";',
    ]);
    // Nothing for an object the test project does not have, and never a grant to a role outside the API roles.
    expect(out.join("\n")).not.toContain("only_on_live");
    expect(out.join("\n")).not.toContain('to "postgres"');
  });

  it("leaves objects that are only on the test project exactly as they are", () => {
    const testOnly = [
      row({ kind: "routine", name: "new_rpc", detail: "p_day date", privilege: "EXECUTE" }),
      row({ name: "new_table" }),
      row({ kind: "column", name: "new_table", detail: "note", privilege: "UPDATE" }),
    ];
    expect(matchStatements([], testOnly)).toEqual([]);
    expect(testOnlyObjects([], testOnly)).toEqual(["routine public.new_rpc(p_day date)", "table public.new_table"]);
    // Beside a shared table, only the shared one is touched.
    const out = matchStatements([row({})], [row({}), ...testOnly]);
    expect(out.join("\n")).not.toContain("new_");
    expect(out).toContain('revoke all on table "public"."food_logs" from "anon", "authenticated", "service_role", public;');
    expect(testOnlyObjects([row({})], [row({}), ...testOnly])).toEqual(["routine public.new_rpc(p_day date)", "table public.new_table"]);
  });

  it("keeps a revoke made by a migration: a privilege live lacks is not granted", () => {
    const liveRows = [row({ name: "game_state", privilege: "SELECT" })];
    const testRows = [row({ name: "game_state", privilege: "SELECT" }), row({ name: "game_state", privilege: "UPDATE" })];
    const out = matchStatements(liveRows, testRows);
    expect(out.some((s) => s.startsWith("revoke all on table \"public\".\"game_state\""))).toBe(true);
    expect(out.some((s) => s.includes("grant update"))).toBe(false);
  });

  it("names only the objects that differ", () => {
    expect(differingObjects([row({}), row({ name: "water_logs" })], [row({}), row({ name: "water_logs", privilege: "INSERT" })])).toEqual(["table public.water_logs"]);
    expect(differingObjects([row({})], [row({})])).toEqual([]);
  });

  it("fingerprints the same rows the same way in any order", () => {
    const a = fingerprint([row({}), row({ privilege: "INSERT" })].map(grantKey));
    const b = fingerprint([row({ privilege: "INSERT" }), row({})].map(grantKey));
    expect(a).toEqual(b);
    expect(a.count).toBe(2);
  });
});

describe("default privileges", () => {
  it("sets the postgres role's defaults for the API roles as live has them, and can run again", () => {
    const liveRows: DefaultRow[] = [
      { role: "postgres", schema: "public", objtype: "tables", grantee: "anon", privilege: "SELECT", grantable: false },
      { role: "postgres", schema: "public", objtype: "functions", grantee: "service_role", privilege: "EXECUTE", grantable: false },
      { role: "supabase_admin", schema: "public", objtype: "tables", grantee: "anon", privilege: "SELECT", grantable: false },
    ];
    const out = defaultStatements(liveRows);
    const scope = 'alter default privileges for role postgres in schema "public"';
    expect(out).toContain(`${scope} revoke all on tables from "anon", "authenticated", "service_role", public;`);
    expect(out).toContain(`${scope} grant select on tables to "anon";`);
    expect(out).toContain(`${scope} grant execute on functions to "service_role";`);
    // Every grant follows a revoke for the same scope, so a second run ends the same.
    expect(out.filter((s) => s.includes(" revoke all ")).length).toBe(6);
    expect(out.join("\n")).not.toContain("supabase_admin");
  });
});
