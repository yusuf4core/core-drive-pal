// Route suggestions on the back end: the routes function's handler (supabase/functions/routes/handler.ts) run against
// the local database and a FAKE Overpass on this machine, as the push test does with a fake Expo. Tests never call a
// real map provider. Checks: signed-out refused, the start rounded and the box built on a 2 km tile before the provider
// sees anything, the exact request the provider gets, the map cache, provider error, timeout and oversized replies,
// that no burst from one member or a few can make more provider fetches than the limits allow (uses kept once the
// provider is called, failed boxes remembered, a pause for everyone after a refusal, one fetch shared), no route, the
// rate limit, pruning, and that nothing about the member is written anywhere but the use counter. Run by
// test:functions, with its own members, deleted at the end.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { TEST_DATA } from "@4core/core/moderation";
import { MAP_FAILED_MS, overpassQuery, ROUTE_DAILY_CAP, ROUTE_USES_PER_MINUTE, roundStart, routeBox, routeTile } from "@4core/core/route-suggest";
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
  let mode: "ok" | "error" | "busy" | "down" | "slow" | "lag" | "huge" | "html" | "empty" | "junk" = "ok";

  const fake = Bun.serve({
    port: 0,
    async fetch(req) {
      seen.push({ body: await req.text(), headers: Object.fromEntries(req.headers.entries()), url: req.url });
      if (mode === "error") return new Response("Too many requests", { status: 429, headers: { "Retry-After": "1200" } });
      if (mode === "busy") return new Response("Service unavailable", { status: 503 });
      if (mode === "down") return new Response("Gateway timeout", { status: 504 });
      if (mode === "lag") {
        await Bun.sleep(200);
        return new Response(fixture, { headers: { "Content-Type": "application/json" } });
      }
      if (mode === "junk") return Response.json({ elements: [null, 5, "x", { type: "node" }, { type: "way", id: 1, nodes: null, tags: null }] });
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
    now: () => Date.now() + shift,
  };
  /** Moves the function's clock on, for the pause and the failed-box memory. */
  let shift = 0;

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
  // A point in another 2 km tile (about 5 km east, in the City), for checks that one box’s failure stays with it.
  const elsewhere = { lat: 51.5136, lng: -0.0937 };
  const ask = (token: string | null, body: unknown) =>
    handleRoutes(new Request("http://localhost/routes", { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }), deps)
      .then(async (res) => ({ status: res.status, body: (await res.json()) as { ok: boolean; code?: string; loops?: Array<{ distanceM: number; points: number[][] }>; attribution?: string } }));
  const usesOf = async (id: string) => (await admin.from("route_uses").select("*").eq("user_id", id)).data ?? [];
  /** Test scaffolding only: clears a member's uses so one scenario does not run into the last one's limit. */
  const resetUses = async (id: string) => { await admin.from("route_uses").delete().eq("user_id", id); };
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
    const eve = await member("Eve");
    const fay = await member("Fay");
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
    check("routes: the provider receives one POST of the query for the start's 2 km tile", seen.length === 1 && sent?.body === new URLSearchParams({ data: expected }).toString(), { fetched: seen.length, body: sent?.body });
    check("routes: the provider never sees the precise start", !!sent && !sent.body.includes("51.5075") && !sent.body.includes("-0.1674") && !sent.body.includes("-0.1675"), sent?.body);
    check("routes: the provider never sees the 500 m square either", !!sent && !sent.body.includes(String(rounded.lat)) && !sent.body.includes(String(rounded.lng)), { rounded, body: sent?.body });
    const headerNames = Object.keys(sent?.headers ?? {});
    check("routes: the provider gets no token, key, cookie or member id", !headerNames.some((h) => /authorization|apikey|cookie|x-client-info/i.test(h)) && !JSON.stringify(sent).includes(ada.id), headerNames);
    check("routes: the provider sees our service as the client", sent?.headers["user-agent"] === USER_AGENT, sent?.headers["user-agent"]);
    check("routes: the phone rounds before sending, the same way", JSON.stringify(routesBody({ activity: "run", distanceM: 3000, start: precise }).start) === JSON.stringify(rounded));

    // Same square, same distance: the map comes from memory, not the provider.
    const again = await ask(ada.token, { activity: "run", distanceM: 3000, start: nearby });
    check("routes: a nearby member in the same square is served from the map cache", again.body.ok === true && seen.length === 1, { fetched: seen.length });
    check("routes: the same square gives the same loops", JSON.stringify(again.body.loops) === JSON.stringify(good.body.loops));
    // Another 500 m square in the same 2 km tile: the same box, so the cache cannot tell the squares apart.
    const tile = routeTile(precise);
    const otherSquare = [{ lat: precise.lat + 0.0055, lng: precise.lng }, { lat: precise.lat - 0.0055, lng: precise.lng }, { lat: precise.lat, lng: precise.lng + 0.008 }, { lat: precise.lat, lng: precise.lng - 0.008 }]
      .find((p) => JSON.stringify(routeTile(p)) === JSON.stringify(tile) && JSON.stringify(roundStart(p)) !== JSON.stringify(rounded));
    if (otherSquare) {
      const shared = await ask(cy.token, { activity: "run", distanceM: 3000, start: otherSquare });
      check("routes: another square in the same 2 km tile asks for the same box (no new fetch)", shared.body.ok !== undefined && seen.length === 1, { fetched: seen.length });
      await resetUses(cy.id);
    } else check("routes: another square in the same 2 km tile asks for the same box (no new fetch)", false, "no test point in the tile");

    // No route: an empty map.
    mode = "empty";
    clearMapCache();
    const none = await ask(ada.token, { activity: "walk", distanceM: 3000, start: precise });
    check("routes: no loop in the map is “none”, never a bad loop", none.body.ok === false && none.body.code === "none", none.body);

    // A reply with junk in its elements: read what is a map, never a crash.
    mode = "junk";
    clearMapCache();
    const junk = await ask(eve.token, { activity: "run", distanceM: 4000, start: precise });
    check("routes: junk elements in a reply are skipped, not a crash", junk.status === 200 && junk.body.code === "none", { status: junk.status, body: junk.body });
    await resetUses(eve.id);

    // Provider failures. Once the provider has been called the use is kept, whatever it answered.
    mode = "error";
    clearMapCache();
    await resetUses(bo.id);
    let fetched = seen.length;
    const err = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    check("routes: a provider refusal (429) is “unavailable”", err.body.code === "unavailable" && seen.length === fetched + 1, err.body);
    check("routes: the use is kept once the provider was called", (await usesOf(bo.id)).length === 1, (await usesOf(bo.id)).length);
    // A 429 pauses every fetch, for every member, for as long as Retry-After asks (20 minutes here).
    fetched = seen.length;
    await resetUses(cy.id);
    const pausedOther = await ask(cy.token, { activity: "run", distanceM: 8000, start: precise });
    check("routes: after a refusal, another member’s box is not fetched", pausedOther.body.code === "unavailable" && seen.length === fetched, { fetched: seen.length - fetched });
    check("routes: nothing asked of the provider, so the use goes back", (await usesOf(cy.id)).length === 0, (await usesOf(cy.id)).length);
    shift = 6 * 60_000;
    mode = "ok";
    const stillPaused = await ask(cy.token, { activity: "run", distanceM: 8000, start: precise });
    check("routes: the pause follows the provider’s Retry-After", stillPaused.body.code === "unavailable" && seen.length === fetched, { fetched: seen.length - fetched });
    shift = 21 * 60_000;
    const resumed = await ask(cy.token, { activity: "run", distanceM: 8000, start: precise });
    // (The Hyde Park extract has no 8 km loop, so the answer is "none": what matters is that the provider was asked.)
    check("routes: after the pause, fetching starts again", resumed.status === 200 && resumed.body.code !== "unavailable" && seen.length === fetched + 1, { fetched: seen.length - fetched, body: resumed.body.code });
    shift = 0;
    await resetUses(cy.id);

    // A 503 (the provider saying it is overloaded) pauses every fetch too, for MAP_PAUSE_MS without a Retry-After.
    mode = "busy";
    clearMapCache();
    await resetUses(bo.id);
    fetched = seen.length;
    const busy = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    const busyOther = await ask(cy.token, { activity: "walk", distanceM: 5000, start: elsewhere });
    check("routes: a provider 503 is “unavailable” and pauses every fetch", busy.body.code === "unavailable" && busyOther.body.code === "unavailable" && seen.length === fetched + 1, { fetched: seen.length - fetched });
    await resetUses(cy.id);

    // Any other 5xx (a 504 here) stays with that box: another member in another tile is still fetched.
    mode = "down";
    clearMapCache();
    await resetUses(bo.id);
    fetched = seen.length;
    const down = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    const downAgain = await ask(cy.token, { activity: "run", distanceM: 5000, start: precise });
    check("routes: a provider 504 is “unavailable”, and that box is not asked for again by anyone", down.body.code === "unavailable" && downAgain.body.code === "unavailable" && seen.length === fetched + 1, { fetched: seen.length - fetched });
    mode = "ok";
    const downOther = await ask(cy.token, { activity: "run", distanceM: 5000, start: elsewhere });
    check("routes: a 504 does not pause another member in another tile", downOther.status === 200 && downOther.body.code !== "unavailable" && seen.length === fetched + 2, { fetched: seen.length - fetched, code: downOther.body.code });
    await resetUses(cy.id);

    // Our own timeout: “unavailable” without waiting for the provider, remembered against that box only. A member
    // cannot pause everyone by asking for a box that is slow on purpose.
    mode = "slow";
    clearMapCache();
    await resetUses(bo.id);
    fetched = seen.length;
    const t0 = performance.now();
    const slow = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    check("routes: a provider that does not answer in time is “unavailable”, without waiting for it", slow.body.code === "unavailable" && performance.now() - t0 < 1400, { body: slow.body, ms: Math.round(performance.now() - t0) });
    check("routes: the timed-out fetch’s use is kept", (await usesOf(bo.id)).length === 1, (await usesOf(bo.id)).length);
    const slowAgain = await ask(cy.token, { activity: "run", distanceM: 5000, start: precise });
    check("routes: the timed-out box is not asked for again, and that use goes back", slowAgain.body.code === "unavailable" && seen.length === fetched + 1 && (await usesOf(cy.id)).length === 0, { fetched: seen.length - fetched });
    mode = "ok";
    const afterSlow = await ask(cy.token, { activity: "run", distanceM: 5000, start: elsewhere });
    check("routes: member A’s timed-out box does not stop member B in another tile", afterSlow.status === 200 && afterSlow.body.code !== "unavailable" && seen.length === fetched + 2 && (await usesOf(cy.id)).length === 1, { fetched: seen.length - fetched, code: afterSlow.body.code });
    const sameTileOther = await ask(cy.token, { activity: "walk", distanceM: 5000, start: precise });
    check("routes: nor member B in the same tile with another box", sameTileOther.body.code !== "unavailable" && seen.length === fetched + 3, { fetched: seen.length - fetched, code: sameTileOther.body.code });
    await resetUses(cy.id);

    // Not map data, and an oversized reply: the box is remembered as failed and not asked for again.
    mode = "html";
    clearMapCache();
    await resetUses(bo.id);
    fetched = seen.length;
    const html = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    const htmlAgain = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    check("routes: a reply that is not map data is “unavailable”, and that box is not asked for again", html.body.code === "unavailable" && htmlAgain.body.code === "unavailable" && seen.length === fetched + 1, { fetched: seen.length - fetched });
    check("routes: the failed fetch’s use is kept, the remembered failure’s use goes back", (await usesOf(bo.id)).length === 1, (await usesOf(bo.id)).length);
    mode = "huge";
    clearMapCache();
    await resetUses(bo.id);
    fetched = seen.length;
    const huge = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    const hugeAgain = await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    check("routes: an oversized reply is refused, not read to the end, and not asked for again", huge.body.code === "too-big" && hugeAgain.body.code === "too-big" && seen.length === fetched + 1, { fetched: seen.length - fetched });
    shift = MAP_FAILED_MS + 1000;
    await resetUses(bo.id);
    await ask(bo.token, { activity: "run", distanceM: 5000, start: precise });
    check("routes: a failed box is asked for again after a while", seen.length === fetched + 2, { fetched: seen.length - fetched });
    shift = 0;

    // Bursts: one member sends 40 requests in a row, oversized every time, at 40 different distances. The provider
    // sees no more fetches than the member's per-minute uses.
    clearMapCache();
    await resetUses(bo.id);
    fetched = seen.length;
    const burstCodes: string[] = [];
    for (let i = 0; i < 40; i++) burstCodes.push((await ask(bo.token, { activity: "run", distanceM: 1000 + i * 500, start: precise })).body.code ?? "ok");
    check(`routes: 40 oversized requests from one member make at most ${ROUTE_USES_PER_MINUTE} provider fetches`, seen.length - fetched <= ROUTE_USES_PER_MINUTE && burstCodes.includes("slow"), { fetched: seen.length - fetched, codes: burstCodes.slice(0, 6) });
    // The same request 40 times: one fetch.
    clearMapCache();
    await resetUses(bo.id);
    fetched = seen.length;
    for (let i = 0; i < 40; i++) await ask(bo.token, { activity: "walk", distanceM: 4000, start: precise });
    check("routes: 40 identical oversized requests make one provider fetch", seen.length - fetched === 1, { fetched: seen.length - fetched });
    // A few members, refused by the provider (429), 10 requests each at different distances: one fetch in all.
    mode = "error";
    clearMapCache();
    fetched = seen.length;
    for (const m of [bo, eve, fay]) {
      await resetUses(m.id);
      for (let i = 0; i < 10; i++) await ask(m.token, { activity: "run", distanceM: 2000 + i * 1500, start: precise });
    }
    check("routes: 30 requests from three members against a refusing provider make one fetch", seen.length - fetched === 1, { fetched: seen.length - fetched });
    // Members asking for the same box at the same moment share one fetch.
    mode = "lag";
    clearMapCache();
    fetched = seen.length;
    for (const m of [bo, eve, fay]) await resetUses(m.id);
    const together = await Promise.all([bo, eve, fay].map((m) => ask(m.token, { activity: "hike", distanceM: 5000, start: precise })));
    check("routes: members asking for the same box at once share one fetch", seen.length - fetched === 1 && together.every((r) => r.status === 200), { fetched: seen.length - fetched });
    for (const m of [bo, eve, fay]) await resetUses(m.id);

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
    check("routes: uses from earlier days are cleared on the member’s next claim", cyUses.length === ROUTE_DAILY_CAP && cyUses.every((u) => u.used_on === today), cyUses.length);
    // And on a schedule (pg_cron runs prune_route_uses hourly) for members who never ask again.
    const seeded = await admin.from("route_uses").insert([{ user_id: fay.id, used_on: yesterday, created_at: new Date(Date.now() - 86_400_000).toISOString() }, { user_id: fay.id, used_on: today, created_at: new Date().toISOString() }]);
    if (seeded.error) throw new Error(seeded.error.message);
    const prune = await admin.rpc("prune_route_uses");
    const fayUses = await usesOf(fay.id);
    check("routes: the hourly prune removes every earlier day’s uses and keeps today’s", !prune.error && fayUses.length === 1 && fayUses[0]?.used_on === today, prune.error?.message ?? fayUses);
    const memberPrune = await ada.client.rpc("prune_route_uses");
    check("routes: a member cannot call prune_route_uses", memberPrune.error !== null, memberPrune.error?.message ?? "called");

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
