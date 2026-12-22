// Route suggestions on the back end: the routes function's handler (supabase/functions/routes/handler.ts) run against
// the local database and a FAKE Overpass on this machine, as the push test does with a fake Expo. Tests never call a
// real map provider. Checks: signed-out refused, the start rounded before the provider sees anything, the exact
// request the provider gets, the map cache, provider error, timeout and oversized replies, no route, the rate limit,
// and that nothing about the member is written anywhere but the use counter. Run by test:functions, with its own
// members, deleted at the end.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { TEST_DATA } from "@4core/core/moderation";
import { overpassQuery, ROUTE_DAILY_CAP, ROUTE_USES_PER_MINUTE, roundStart, routeBox } from "@4core/core/route-suggest";
import { ATTRIBUTION, clearMapCache, handleRoutes, USER_AGENT, type Claim, type RoutesDeps } from "../../../supabase/functions/routes/handler";
import { routesBody } from "../src/routes";
import { functionsFetch, functionsLocal } from "./local-functions";

type Check = (name: string, pass: boolean, detail?: unknown) => void;
type Seen = { body: string; headers: Record<string, string>; url: string };

const fixture = readFileSync(new URL("../../core/tests/fixtures/osm-hyde-park.json", import.meta.url), "utf8");
/** Every table holding a member's rows, as delete-account and export-data list them. */
const memberTables = (): Array<[string, string]> => {
  const text = readFileSync(new URL("../../../supabase/functions/_shared/http.ts", import.meta.url), "utf8");
  return [...text.matchAll(/\["([a-z_]+)", "([a-z_]+)"/g)].map((m) => [m[1]!, m[2]!]);
};
const ukDate = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date(ms));

export async function routesChecks(url: string, publishable: string, admin: SupabaseClient, check: Check): Promise<void> {
  const run = Date.now().toString(36);
  const users: string[] = [];
  const seen: Seen[] = [];
  let mode: "ok" | "error" | "slow" | "huge" | "html" | "empty" = "ok";

  const fake = Bun.serve({
    port: 0,
    async fetch(req) {
      seen.push({ body: await req.text(), headers: Object.fromEntries(req.headers.entries()), url: req.url });
      if (mode === "error") return new Response("Too many requests", { status: 429 });
      if (mode === "slow") {
        await Bun.sleep(1500);
        return new Response(fixture, { headers: { "Content-Type": "application/json" } });
      }
      if (mode === "huge") {
        // No content length: the function must stop reading once it is over its limit.
        const chunk = new TextEncoder().encode(" ".repeat(64_000));
        let sent = 0;
        return new Response(new ReadableStream({ pull(c) { if (sent++ > 40) c.close(); else c.enqueue(chunk); } }), { headers: { "Content-Type": "application/json" } });
      }
      if (mode === "html") return new Response("<html>busy</html>", { headers: { "Content-Type": "text/html" } });
      if (mode === "empty") return Response.json({ elements: [] });
      return new Response(fixture, { headers: { "Content-Type": "application/json" } });
    },
  });

  const logs: string[] = [];
  const realError = console.error;
  console.error = (...args: unknown[]) => { logs.push(args.map(String).join(" ")); };

  const deps: RoutesDeps = {
    userId: async (token) => {
      const { data, error } = await admin.auth.getUser(token);
      return error || !data.user ? null : data.user.id;
    },
    claim: async (userId) => {
      const { data, error } = await admin.rpc("claim_route_use", { p_user: userId, p_cap: ROUTE_DAILY_CAP, p_per_minute: ROUTE_USES_PER_MINUTE });
      if (error) throw new Error(error.message);
      return data as Claim;
    },
    giveBack: async (useId) => {
      await admin.from("route_uses").delete().eq("id", useId);
    },
    overpassUrl: `http://127.0.0.1:${fake.port}/api/interpreter`,
    timeoutMs: 400,
    maxBytes: 500_000,
  };

  async function member(label: string) {
    const email = `routes-${label}-${run}@example.com`;
    const password = `Routes-${run}-${crypto.randomUUID()}`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: label, date_of_birth: "1990-01-01" } });
    if (error) throw error;
    users.push(data.user.id);
    const client = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: functionsFetch } });
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;
    return { id: data.user.id, token: signIn.data.session!.access_token, client };
  }

  // A precise point in Hyde Park (a public park, not anyone's home), and another in the same grid square.
  const precise = { lat: 51.507512, lng: -0.167488 };
  const nearby = { lat: 51.50749, lng: -0.16752 };
  const ask = (token: string | null, body: unknown) =>
    handleRoutes(new Request("http://localhost/routes", { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }), deps)
      .then(async (res) => ({ status: res.status, body: (await res.json()) as { ok: boolean; code?: string; loops?: Array<{ distanceM: number; points: number[][] }>; attribution?: string } }));
  const usesOf = async (id: string) => (await admin.from("route_uses").select("*").eq("user_id", id)).data ?? [];
  const countAll = async (id: string) => {
    const out: Record<string, number> = {};
    for (const [table, owner] of memberTables().filter(([t]) => t !== "route_uses")) {
      const { count, error } = await admin.from(table).select("*", { count: "exact", head: true }).eq(owner, id);
      out[table] = error ? -1 : count ?? 0;
    }
    return out;
  };

  try {
    const ada = await member("Ada");
    const bo = await member("Bo");
    const cy = await member("Cy");
    const before = await countAll(ada.id);

    // Signed out: refused before anything is fetched or counted.
    clearMapCache();
    const out = await ask(null, { activity: "run", distanceM: 3000, start: precise });
    check("routes: refuses a signed-out caller", out.status === 401 && out.body.code === "signed-out" && seen.length === 0, { status: out.status, fetched: seen.length });
    const forged = await ask("not.a.token", { activity: "run", distanceM: 3000, start: precise });
    check("routes: refuses a token Auth does not accept", forged.status === 401 && seen.length === 0, forged.status);
    const bad = await ask(ada.token, { activity: "swim-open", distanceM: 3000, start: precise });
    const far = await ask(ada.token, { activity: "run", distanceM: 90_000, start: precise });
    const nowhere = await ask(ada.token, { activity: "run", distanceM: 3000, start: { lat: 123, lng: 0 } });
    check("routes: refuses a bad activity, distance or start", [bad, far, nowhere].every((r) => r.status === 400 && r.body.code === "bad-request") && seen.length === 0);

    // A good request: loops back, and the provider got one request with the rounded box and nothing else.
    const good = await ask(ada.token, { activity: "run", distanceM: 3000, start: precise });
    check("routes: suggests loops near the start", good.status === 200 && good.body.ok === true && (good.body.loops?.length ?? 0) >= 1, good.body.ok ? good.body.loops?.map((l) => l.distanceM) : good.body);
    check("routes: credits OpenStreetMap", good.body.attribution === ATTRIBUTION);
    const rounded = roundStart(precise);
    const expected = overpassQuery("run", routeBox(rounded, 3000));
    const sent = seen[0];
    check("routes: the provider receives one POST of the query for the rounded box", seen.length === 1 && sent?.body === new URLSearchParams({ data: expected }).toString(), { fetched: seen.length, body: sent?.body });
    check("routes: the provider never sees the precise start", !!sent && !sent.body.includes("51.5075") && !sent.body.includes("-0.1674") && !sent.body.includes("-0.1675"), sent?.body);
    const headerNames = Object.keys(sent?.headers ?? {});
    check("routes: the provider gets no token, key, cookie or member id", !headerNames.some((h) => /authorization|apikey|cookie|x-client-info/i.test(h)) && !JSON.stringify(sent).includes(ada.id), headerNames);
    check("routes: the provider sees our service as the client", sent?.headers["user-agent"] === USER_AGENT, sent?.headers["user-agent"]);
    check("routes: the phone rounds before sending, the same way", JSON.stringify(routesBody({ activity: "run", distanceM: 3000, start: precise }).start) === JSON.stringify(rounded));

    // Same square, same distance: the map comes from memory, not the provider.
    const again = await ask(ada.token, { activity: "run", distanceM: 3000, start: nearby });
    check("routes: a nearby member in the same square is served from the map cache", again.body.ok === true && seen.length === 1, { fetched: seen.length });
    check("routes: the same square gives the same loops", JSON.stringify(again.body.loops) === JSON.stringify(good.body.loops));

    // No route: an empty map.
    mode = "empty";
    clearMapCache();
    const none = await ask(ada.token, { activity: "walk", distanceM: 3000, start: precise });
    check("routes: no loop in the map is “none”, never a bad loop", none.body.ok === false && none.body.code === "none", none.body);

    // Provider error, timeout, a reply that is not JSON, an oversized reply: all "unavailable" or "too-big", and the
    // member's use is given back.
    const usesBefore = (await usesOf(bo.id)).length;
    mode = "error";
    clearMapCache();
    const err = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    check("routes: a provider error is “unavailable”", err.body.code === "unavailable", err.body);
    mode = "slow";
    clearMapCache();
    const t0 = performance.now();
    const slow = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    check("routes: a provider that does not answer in time is “unavailable”, without waiting for it", slow.body.code === "unavailable" && performance.now() - t0 < 1400, { body: slow.body, ms: Math.round(performance.now() - t0) });
    mode = "html";
    clearMapCache();
    const html = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    check("routes: a reply that is not map data is “unavailable”", html.body.code === "unavailable", html.body);
    mode = "huge";
    clearMapCache();
    const huge = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    check("routes: an oversized reply is refused, not read to the end", huge.body.code === "too-big", huge.body);
    check("routes: a failed map gives the use back", (await usesOf(bo.id)).length === usesBefore, (await usesOf(bo.id)).length);

    // Rate limit: ROUTE_USES_PER_MINUTE a minute.
    mode = "ok";
    clearMapCache();
    const burst = [];
    for (let i = 0; i <= ROUTE_USES_PER_MINUTE; i++) burst.push(await ask(bo.token, { activity: "run", distanceM: 3000, start: precise }));
    check(`routes: more than ${ROUTE_USES_PER_MINUTE} a minute is asked to slow down`, burst.slice(0, -1).every((r) => r.body.ok) && burst.at(-1)?.body.code === "slow", burst.map((r) => r.body.code ?? "ok"));

    // Daily cap: Cy has used today's allowance (more than a minute ago). An earlier day's uses are cleared on claim.
    const today = ukDate(Date.now());
    const yesterday = ukDate(Date.now() - 86_400_000 - 3_600_000);
    const earlier = new Date(Date.now() - 5 * 60_000).toISOString();
    await admin.from("route_uses").insert(Array.from({ length: ROUTE_DAILY_CAP }, () => ({ user_id: cy.id, used_on: today, created_at: earlier })));
    await admin.from("route_uses").insert({ user_id: cy.id, used_on: yesterday, created_at: new Date(Date.now() - 86_400_000).toISOString() });
    const capped = await ask(cy.token, { activity: "run", distanceM: 3000, start: precise });
    check(`routes: more than ${ROUTE_DAILY_CAP} a day is refused`, capped.body.code === "cap", capped.body);
    const cyUses = await usesOf(cy.id);
    check("routes: uses from earlier days are cleared, so at most one day is kept", cyUses.length === ROUTE_DAILY_CAP && cyUses.every((u) => u.used_on === today), cyUses.length);

    // Nothing stored about the member: every table holding member rows is as it was, except the use counter, and
    // that holds only who and when.
    const after = await countAll(ada.id);
    const changed = Object.keys(after).filter((t) => after[t] !== before[t]);
    check("routes: nothing is written to any member table", changed.length === 0, { changed });
    const adaUses = await usesOf(ada.id);
    check("routes: the use counter holds only who and when", adaUses.length === 3 && adaUses.every((u) => Object.keys(u).sort().join() === "created_at,id,used_on,user_id"), adaUses);
    const text = JSON.stringify(adaUses);
    check("routes: the use counter holds no place", !/51\.50|-0\.16/.test(text));
    check("routes: logs hold no place and no member", logs.every((l) => !/\d+\.\d{3,}/.test(l) && !users.some((id) => l.includes(id))), logs);

    // Members cannot touch the counter or call the claim themselves.
    const own = await ada.client.from("route_uses").insert({ user_id: ada.id, used_on: today }).select("id");
    check("routes: a member cannot add uses", own.error !== null, own.error?.message ?? "insert allowed");
    const clear = await ada.client.from("route_uses").delete().eq("user_id", ada.id).select("id");
    check("routes: a member cannot clear their uses", (clear.error !== null || (clear.data ?? []).length === 0) && (await usesOf(ada.id)).length === 3, clear.error?.message);
    const rpc = await ada.client.rpc("claim_route_use", { p_user: ada.id, p_cap: 1000, p_per_minute: 1000 });
    check("routes: a member cannot call claim_route_use", rpc.error !== null, rpc.error?.message ?? "called");
    const others = await ada.client.from("route_uses").select("id").eq("user_id", bo.id);
    check("routes: a member cannot read another member’s uses", (others.data ?? []).length === 0, others.error?.message);

    // The served function (functions:local-stack) refuses signed-out callers too. It has no OVERPASS_URL there.
    if (functionsLocal) {
      const anon = await createClient(url, publishable, { global: { fetch: functionsFetch } }).functions.invoke("routes", { body: { activity: "run", distanceM: 3000, start: precise } });
      check("routes (served): refuses a signed-out caller", anon.error !== null && (anon.error as { context?: { status?: number } }).context?.status === 401, anon.error?.message);
      const dee = await member("Dee");
      const unset = await dee.client.functions.invoke("routes", { body: routesBody({ activity: "run", distanceM: 3000, start: precise }) });
      check("routes (served): without OVERPASS_URL it answers “unavailable” and fetches nothing", (unset.data as { code?: string } | null)?.code === "unavailable", unset.data ?? unset.error?.message);
    }
  } finally {
    console.error = realError;
    fake.stop(true);
    for (const id of users) await admin.auth.admin.deleteUser(id);
  }
}
