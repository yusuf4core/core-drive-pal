import { describe, expect, it } from "bun:test";
import type { GrantRow } from "../scripts/grants";
import { bootstrap, compareGrants, matchGrants, readLive, type Api, type Projects } from "../scripts/test-project-steps";

const LIVE = "livelivelivelivelive";
const TEST = "testtesttesttesttest";
const p: Projects = { testRef: TEST, live: { SUPABASE_PROJECT_REF: LIVE, SUPABASE_URL: `https://${LIVE}.supabase.co` } };
const grant = (over: Partial<GrantRow>): GrantRow => ({ kind: "table", schema: "public", name: "food_logs", detail: "", grantee: "authenticated", privilege: "SELECT", grantable: false, ...over });

/** A made-up Management API: answers by project and by what the query asks for, and records every call. */
function fakeApi(opts: { liveVersions?: string[]; testVersions?: string[]; readOnly?: string; name?: string; liveGrants?: GrantRow[]; testGrants?: GrantRow[] } = {}) {
  const calls: { ref: string; text: string }[] = [];
  const answer = (ref: string, text: string): unknown[] => {
    const versions = text.includes("schema_migrations");
    const grants = text.includes("aclexplode") && !text.includes("pg_default_acl");
    const rows = ref === LIVE
      ? versions ? (opts.liveVersions ?? ["1", "2"]).map((version) => ({ version })) : grants ? (opts.liveGrants ?? []) : []
      : versions ? (opts.testVersions ?? ["1", "2"]).map((version) => ({ version })) : grants ? (opts.testGrants ?? []) : [];
    if (ref !== LIVE) return rows;
    // Live answers only in the read-only shape, and only to a read-only transaction.
    if (!text.startsWith("set transaction read only;")) return rows;
    return [{ read_only: opts.readOnly ?? "on", rows }];
  };
  const api: Api = {
    query: async <T,>(ref: string, text: string) => {
      calls.push({ ref, text });
      return answer(ref, text) as T[];
    },
    projectName: async () => opts.name ?? "4core-test",
  };
  const writes = () => calls.filter((c) => c.text.startsWith("begin;"));
  return { api, calls, writes };
}

describe("the privilege steps' wiring", () => {
  it("reads live only through a read-only transaction, and refuses an answer not marked read-only", async () => {
    const ok = fakeApi();
    await readLive(ok.api, p, "select 1 as one");
    expect(ok.calls).toHaveLength(1);
    expect(ok.calls[0]!.ref).toBe(LIVE);
    expect(ok.calls[0]!.text.startsWith("set transaction read only;\n")).toBe(true);
    expect(ok.calls[0]!.text).toContain("current_setting('transaction_read_only')");
    await expect(readLive(fakeApi({ readOnly: "off" }).api, p, "select 1 as one")).rejects.toThrow(/read-only/);
  });

  it("never writes to live: every live call is a read-only read", async () => {
    const f = fakeApi({ liveGrants: [grant({})], testGrants: [grant({})] });
    await bootstrap(f.api, p);
    await matchGrants(f.api, p, () => {});
    await compareGrants(f.api, p, () => {});
    const liveCalls = f.calls.filter((c) => c.ref === LIVE);
    expect(liveCalls.length).toBeGreaterThan(0);
    for (const c of liveCalls) expect(c.text.startsWith("set transaction read only;\n")).toBe(true);
    for (const c of f.writes()) expect(c.ref).toBe(TEST);
  });

  it("refuses match-grants unless both have the same migrations, before writing anything", async () => {
    const f = fakeApi({ liveVersions: ["1", "2"], testVersions: ["1", "2", "3"], liveGrants: [grant({})], testGrants: [grant({})] });
    await expect(matchGrants(f.api, p, () => {})).rejects.toThrow(/same migrations/);
    expect(f.writes()).toHaveLength(0);
  });

  it("writes match-grants to the test project when the migrations agree", async () => {
    const f = fakeApi({ liveGrants: [grant({})], testGrants: [grant({}), grant({ name: "new_table" })] });
    const lines: string[] = [];
    const count = await matchGrants(f.api, p, (line) => lines.push(line));
    expect(count).toBeGreaterThan(0);
    expect(f.writes()).toHaveLength(1);
    expect(f.writes()[0]!.ref).toBe(TEST);
    expect(f.writes()[0]!.text).not.toContain("new_table");
    expect(lines.join("\n")).toContain("table public.new_table");
  });

  it("writes nothing when the test project is not named 4core-test", async () => {
    const f = fakeApi({ name: "core-drive-pal", liveGrants: [grant({})], testGrants: [grant({})] });
    await expect(bootstrap(f.api, p)).rejects.toThrow(/not named 4core-test/);
    await expect(matchGrants(f.api, p, () => {})).rejects.toThrow(/not named 4core-test/);
    expect(f.writes()).toHaveLength(0);
  });

  it("writes nothing when the test ref is live's", async () => {
    const f = fakeApi();
    await expect(bootstrap(f.api, { ...p, testRef: LIVE })).rejects.toThrow(/live project/);
    expect(f.writes()).toHaveLength(0);
  });
});
