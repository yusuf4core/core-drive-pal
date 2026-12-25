import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { DELETE_BATCH, inBatches, stravaDisconnectIds } from "../src/activity-sources.ts";

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("Strava disconnect: which workouts go", () => {
  test("every Strava workout goes, except those read from Health Connect", () => {
    expect(stravaDisconnectIds(["a", "b", "c", "d"], ["b", "d"])).toEqual(["a", "c"]);
  });

  test("with nothing from Health Connect, all of them go", () => {
    expect(stravaDisconnectIds(["a", "b"], [])).toEqual(["a", "b"]);
  });

  test("a Health Connect id the member no longer holds changes nothing, and each id goes once", () => {
    expect(stravaDisconnectIds(["a", "a", "b"], ["z"])).toEqual(["a", "b"]);
  });
});

describe("Strava disconnect: deletes that name rows go in small batches", () => {
  test("a year and a half of daily activities is split, in order, with nothing lost", () => {
    const ids = Array.from({ length: 600 }, (_, i) => uuid(i));
    const batches = inBatches(ids);
    expect(batches.length).toBe(6);
    expect(batches.flat()).toEqual(ids);
    expect(Math.max(...batches.map((b) => b.length))).toBe(DELETE_BATCH);
  });

  test("each batch keeps the request line well under a gateway's 8 KB", () => {
    const batch = inBatches(Array.from({ length: 1000 }, (_, i) => uuid(i)))[0];
    // As PostgREST is sent it: id=in.("…","…",…), with the quotes and commas percent-encoded.
    const query = `id=in.(${batch.map((id) => `%22${id}%22`).join("%2C")})`;
    expect(query.length).toBeLessThan(6000);
  });

  test("an uneven list keeps the remainder, and nothing gives no batches", () => {
    expect(inBatches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(inBatches([])).toEqual([]);
    expect(inBatches([1, 2], 0)).toEqual([[1], [2]]);
  });
});

describe("Strava disconnect: the edge function", () => {
  const src = readFileSync(new URL("../../../supabase/functions/_shared/health-import.ts", import.meta.url), "utf8");
  const index = readFileSync(new URL("../../../supabase/functions/connections/index.ts", import.meta.url), "utf8");
  const sql = readFileSync(new URL("../../../supabase/migrations/20270116090000_strava_sweep.sql", import.meta.url), "utf8");
  const body = (text, name) => {
    const start = text.indexOf(name);
    expect(start).toBeGreaterThan(-1);
    const next = text.indexOf("\n}\n", start);
    return text.slice(start, next);
  };

  test("never names more than one batch of ids in a delete (and nor does Health Connect's disconnect on the phone)", () => {
    const api = readFileSync(new URL("../../api/src/connections.ts", import.meta.url), "utf8");
    for (const fn of [body(src, "export async function deleteSourceData"), body(api, "async function disconnectHealthConnect")]) {
      // Every .in("id", ...) is fed one batch from inBatches.
      const ins = [...fn.matchAll(/\.in\("id", ([a-z]+)\)/g)].map((m) => m[1]);
      expect(ins.length).toBeGreaterThan(0);
      for (const name of ins) expect(fn).toMatch(new RegExp(`for \\(const ${name} of inBatches\\(`));
    }
  });

  test("the data goes before the tokens and the connection, on disconnect and on Strava's deauthorise", () => {
    const order = (fn) => ["deleteSourceData(", `from("health_tokens").delete()`, `from("health_connections").delete()`].map((s) => fn.indexOf(s));
    const [data, tokens, connection] = order(body(index, "async function disconnect("));
    expect(data).toBeGreaterThan(-1);
    expect(data).toBeLessThan(tokens);
    expect(tokens).toBeLessThan(connection);
    // Strava's deauthorise: one database function, the data then the tokens then the connection, in one transaction
    // with the connection row locked, only while it is still marked.
    const remove = body(index, "async function removeStrava(");
    expect(remove).toContain(`rpc("strava_finish_removal"`);
    expect(remove).not.toContain(".delete()");
    expect(remove).not.toContain("deleteSourceData(");
    const fn = sql.slice(sql.indexOf("create function public.strava_finish_removal"), sql.indexOf("$$;", sql.indexOf("create function public.strava_finish_removal")));
    expect(fn).toContain("c.last_error = 'deauthorised'");
    const steps = ["for update", "delete from public.workouts", "delete from public.cardio_sessions", "Strava data still held", "delete from public.health_tokens", "delete from public.health_connections"].map((s) => fn.indexOf(s));
    for (const at of steps) expect(at).toBeGreaterThan(-1);
    for (let i = 1; i < steps.length; i++) expect(steps[i - 1]).toBeLessThan(steps[i]);
    // Strava runs read through Health Connect stay, as in deleteSourceData.
    expect(fn).toContain("h.external_id like 'hc:%'");
    expect(fn).toContain("s.external_id not like 'hc:%'");
  });

  test("a Strava disconnect checks nothing is left before it returns", () => {
    const fn = body(src, "export async function deleteSourceData");
    const strava = fn.slice(fn.indexOf(`if (provider === "strava")`), fn.indexOf("return;"));
    expect(strava).toContain("still held");
    expect(strava.indexOf("throw new Error(`Strava data still held")).toBeGreaterThan(strava.lastIndexOf(".delete()"));
  });

  test("reads every row by id pages until an empty one, never by offset or a short page", () => {
    const api = readFileSync(new URL("../../api/src/connections.ts", import.meta.url), "utf8");
    for (const fn of [body(src, "export async function deleteSourceData") + body(src, "async function everyRow"), body(api, "async function disconnectHealthConnect")]) {
      expect(fn).not.toMatch(/\.range\(/);
      expect(fn).not.toMatch(/length < \d/);
      expect(fn).toMatch(/\.gt\("id", after\)/);
      expect(fn).toMatch(/if \(!(data\?|page)\.length\) (return out|break)/);
    }
  });


  test("Strava's deauthorise is claimed before the webhook answers, and any call for the member finishes a confirmed one", () => {
    const hook = index.slice(index.indexOf("} else if (isDeauthoriseEvent(event))"), index.indexOf("return failed ?"));
    expect(hook).toContain("stravaDeauthorise(admin, event)");
    expect(hook).toContain("const failed = await ready");
    // The claim is written only over no mark, read back, and only then is the check handed back to run.
    const step = body(index, "async function stravaDeauthorise(");
    expect(step).toContain("last_error: DEAUTHORISE_CHECK");
    expect(step).toContain("last_error.not.in.(${REMOVAL_MARKS.join(\",\")})");
    expect(step).toContain(".select(CONNECTION)");
    expect(step.indexOf("if (!claimed) return null;")).toBeLessThan(step.indexOf("confirmDeauthorise(admin, claimed"));
    const signedIn = index.slice(index.indexOf("const me = await caller(req);"), index.indexOf("switch (body.action)"));
    expect(signedIn).toContain("await finishDeauthorise(admin, me.id)");
    const callback = body(index, "async function callback(");
    expect(callback.indexOf("await finishDeauthorise(admin, userId)")).toBeGreaterThan(-1);
    expect(callback.indexOf("await finishDeauthorise(admin, userId)")).toBeLessThan(callback.indexOf("saveTokens("));
    expect(callback.indexOf("deauthorise_after: null")).toBeLessThan(callback.indexOf("saveTokens("));
  });

  test("every webhook POST is answered after the same fixed time, dropped or accepted", () => {
    const route = index.slice(index.indexOf("if (path === \"/strava/webhook\")"), index.indexOf("if (req.method !== \"POST\") return json({ error: \"Use POST.\" }, 405);\n    const me"));
    expect(route).toContain("const answerAt = Date.now() + WEBHOOK_ANSWER_MS;");
    expect(route).toContain("setTimeout(r, Math.max(0, answerAt - Date.now()))");
    // One answer at the end for every path: no early return after the subscription check.
    const post = route.slice(route.indexOf("const answerAt"));
    expect(post.match(/return (json|failed|new Response)/g)?.length).toBe(1);
    expect(route).toContain("sameText(url.searchParams.get(\"hub.verify_token\")");
  });

  test("nothing is removed until the sweep hears a second refusal, every step is a compare-and-set, and the brake comes first", () => {
    const confirm = body(index, "async function confirmDeauthorise(");
    const at = (s) => confirm.indexOf(s);
    expect(at("probeStravaAccess(")).toBeGreaterThan(-1);
    expect(at("nextStep(mark, verdict, by)")).toBeGreaterThan(at("probeStravaAccess("));
    expect(at(`allow(admin, pool, "removal"`)).toBeGreaterThan(at("if (step.remove)"));
    expect(at("last_error: DEAUTHORISED")).toBeGreaterThan(at(`allow(admin, pool, "removal"`));
    expect(at("removeStrava(")).toBeGreaterThan(at("last_error: DEAUTHORISED"));
    expect(confirm).not.toMatch(/\.from\("health_connections"\)\.update/);
    const move = body(index, "async function moveMark(");
    expect(move).toContain(`.eq("last_error", row.last_error)`);
    expect(move).toContain(`q.is("deauthorise_after", null) : q.eq("deauthorise_after", row.deauthorise_after)`);
    // removeStrava is reached only from a confirmed mark: the check, finishDeauthorise, the sweep, a replay.
    for (const m of index.matchAll(/removeStrava\(admin, ([a-zA-Z.{}: ,_]+)\)/g)) expect(["conn", "row", "confirmed", "{ id: data.id, user_id: userId }"]).toContain(m[1]);
    // The sweep claims each pending row before it asks Strava.
    const sw = body(index, "async function sweep(");
    expect(sw.indexOf("moveMark(admin, row, { deauthorise_after")).toBeLessThan(sw.indexOf("confirmDeauthorise(admin, claimed, \"sweep\")"));
    expect(sw).toContain(`log("strava-deauthorise-brake", { held: out.braked })`);
  });

  test("every refresh goes through one place, with a compare-and-set on the stored tokens", () => {
    expect(index).not.toContain("strava.refresh(");
    expect(index.match(/google\.refresh\(/g)?.length).toBe(1);
    expect(body(index, "function tokenStore(")).toContain("google.refresh(");
    const swap = body(index, "function tokenStore(");
    expect(swap).toContain(`.eq("access_token", was.accessToken)`);
    expect(swap).toContain(`q.eq("refresh_token", was.refreshToken)`);
    expect(body(index, "async function accessToken(")).toContain("liveToken(tokenStore(");
    expect(body(index, "async function confirmDeauthorise(")).toContain("tokenStore(admin, claimed.user_id");
  });

  test("a sync never clears or overwrites a removal mark, and says so when its status could not be saved", () => {
    const set = body(index, "async function setStatus(");
    expect(set).toContain("statusPatch(lastError, patch)");
    expect(set).toMatch(/q\.is\("last_error", null\) : q\.eq\("last_error", lastError\)/);
    expect(set).toContain(`log("connection-status-not-saved"`);
    expect(set).toContain("return false;");
    expect(body(index, "async function syncProvider(")).toContain("statusSaved = await setStatus(");
  });

  test("the sign-in return never shows JSON: a failure goes back to the app with a plain error", () => {
    const route = index.slice(index.indexOf("if (req.method === \"GET\" && cb)"), index.indexOf("if (path === \"/strava/sweep\")"));
    expect(route).toContain(".catch(");
    expect(route).toContain(`backToApp(cb[1] as Remote, "error")`);
  });

  test("the sweep and the health check need the sweep's secret, and comments make no claim that a removal can never be lost", () => {
    const allowed = body(index, "const sweepAllowed");
    expect(allowed).toContain(`Deno.env.get("STRAVA_SWEEP_SECRET")`);
    expect(allowed).toMatch(/!!secret && sameText\(/);
    for (const path of ["/strava/sweep", "/strava/health"]) {
      const route = index.slice(index.indexOf(`if (path === "${path}")`), index.indexOf("}\n", index.indexOf(`if (path === "${path}")`) + 200));
      expect(route).toContain("if (!sweepAllowed(req)) return json({ error: \"Not allowed.\" }, 401);");
    }
    for (const text of [index, src]) expect(text).not.toMatch(/never (be )?lost/i);
  });

  test("a refresh token we may have used up ourselves: marked before the send, cleared only by a save that may clear it or a first refusal", () => {
    const store = body(index, "function tokenStore(");
    expect(store).toContain(`.is("refresh_unsure_at", null)`);
    expect(store).toContain(`.eq("refresh_attempt", attempt)`);
    // The two places that clear the mark, each only while the send is still the latest marked; nothing else here does.
    expect(store.match(/refresh_unsure_at: null/g)?.length).toBe(2);
    const swap = store.slice(store.indexOf("async swap("), store.indexOf("async replaceSpent("));
    expect(swap).toContain(`if (clear) await wrote(held(next, { refresh_unsure_at: null`);
    expect(swap).toContain(`.eq("refresh_attempt", clear)`);
    expect(store.slice(store.indexOf("async refusedFirst("))).toContain(`.eq("refresh_attempt", attempt)`);
    // A sign-in sets the mark (a reconnect may hand back the refresh token a refresh of ours is sending).
    expect(body(index, "async function saveTokens(")).toContain("...refreshMarked()");
    expect(body(index, "function refreshMarked(")).not.toContain(": null");
    // Nothing else in the function clears it.
    const code = (text) => text.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l)).join("\n");
    expect(code(index).match(/refresh_unsure_at: null/g)?.length).toBe(2);
    // A refusal while marked ends the check and asks the member to reconnect: never a removal.
    const confirm = body(index, "async function confirmDeauthorise(");
    expect(confirm.indexOf("if (step.reconnect)")).toBeGreaterThan(confirm.indexOf("if (step.remove)"));
    expect(confirm.slice(confirm.indexOf("if (step.reconnect)"), confirm.indexOf("return \"unsure\"")).match(/removeStrava|DEAUTHORISED/)).toBeNull();
    // The columns, no trigger that clears the mark (code that does not know it must never leave a token unmarked), and
    // the existing Strava tokens marked once.
    // Every row, existing or new, starts marked: the column's default.
    expect(sql).toContain("alter table public.health_tokens add column refresh_unsure_at timestamptz default now();");
    expect(sql).toContain("alter table public.health_tokens add column refresh_sent_at timestamptz;");
    expect(sql).not.toMatch(/create (or replace )?trigger/i);
    expect(sql).not.toMatch(/refresh_unsure_at\s*(:=|=)\s*null/);
    // Activity events count against their limits (per member, an hour, a day) before any Strava read, and one past a
    // limit is queued for the sweep instead.
    const ev = body(index, "async function stravaEvent(");
    expect(ev.indexOf(`allow(admin, pool, "activity_event"`)).toBeGreaterThan(-1);
    expect(ev.indexOf(`allow(admin, pool, "activity_event"`)).toBeLessThan(ev.indexOf("importActivity(admin, userId"));
    expect(ev).toContain("perConnection: ACTIVITY.perMemberHour");
    expect(ev).toContain("day: ACTIVITY.day");
    expect(ev).toContain("queueMissed(admin, conn.id, id)");
    expect(ev.indexOf("if (!conn) return;")).toBeLessThan(ev.indexOf("stravaReader("));
    const cu = body(index, "async function catchUp(");
    expect(cu.indexOf(`allow(admin, pool, "activity_catchup"`)).toBeLessThan(cu.indexOf("importActivity(admin, userId"));
    expect(cu).toContain(`.eq("health_connections.status", "connected")`);
    expect(body(index, "async function sweep(")).toContain("await catchUp(admin, { users: opts.users, until })");
    // The sweep takes marks in SWEEP_ORDER.
    expect(body(index, "async function sweep(")).toContain("for (const mark of SWEEP_ORDER)");
  });

  // A tripwire, not a proof: it reads the source, so a write it cannot recognise (built from strings, or through a
  // client it does not know) gets past it. What it does catch: any write of the three mark columns anywhere in the back
  // end (every edge function, every migration, the api package's scripts), in any spacing or case, as an
  // object key, a JSON key, an assignment or SQL, and any value written to refresh_unsure_at other than the two we know.
  test("the refresh mark is written only by the connections function, and cleared only in swap and refusedFirst", () => {
    const root = new URL("../../../", import.meta.url).pathname;
    const files = [];
    const walk = (dir) => {
      for (const name of readdirSync(dir)) {
        if (name === "node_modules" || name.startsWith(".")) continue;
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx|mjs|js|sql|json|toml)$/.test(name)) files.push(p);
      }
    };
    // Not packages/api/src: its generated database types name the columns with their types.
    for (const dir of ["supabase", "packages/api/scripts"]) walk(join(root, dir));
    expect(files.some((f) => f.endsWith("supabase/functions/connections/index.ts"))).toBe(true);
    expect(files.filter((f) => f.includes("supabase/migrations/")).length).toBeGreaterThan(50);
    const uncommented = (text) => text.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*\*|--)/.test(l)).join("\n");
    const write = /\brefresh_(unsure_at|attempt|sent_at)\b["'`]?\]?\s*(:=|:|=(?!=))\s*([^,;}\s)]+)/gi;
    const writes = [];
    for (const f of files) {
      for (const m of uncommented(readFileSync(f, "utf8")).matchAll(write)) writes.push({ file: f.slice(root.length), column: m[1].toLowerCase(), value: m[3], at: m.index });
    }
    // Only the connections function writes the columns (the migration only adds them, with the mark as the default).
    expect([...new Set(writes.map((w) => w.file))]).toEqual(["supabase/functions/connections/index.ts"]);
    // The simpler guard, which needs no pattern for the shape of a write (an insert's value list, a tuple set, a
    // dropped default): no file in the back end may even mention the columns, comments included, except the
    // connections function and the one migration that adds them; and in that migration the only lines that name them,
    // comments aside, are the three that add them, the mark's with its default. A later migration that must touch them
    // has to change this test on purpose.
    const column = /refresh_(unsure_at|attempt|sent_at)/i;
    const mentions = files.filter((f) => column.test(readFileSync(f, "utf8"))).map((f) => f.slice(root.length)).sort();
    expect(mentions).toEqual(["supabase/functions/connections/index.ts", "supabase/migrations/20270116090000_strava_sweep.sql"]);
    const sweepLines = uncommented(sql).split("\n").filter((l) => column.test(l)).map((l) => l.trim());
    expect(sweepLines).toEqual([
      "alter table public.health_tokens add column refresh_unsure_at timestamptz default now();",
      "alter table public.health_tokens add column refresh_attempt uuid;",
      "alter table public.health_tokens add column refresh_sent_at timestamptz;",
    ]);
    // refresh_unsure_at is only ever set to the time of a send (`at`) or cleared (null): no constant, no other value.
    const unsureValues = writes.filter((w) => w.column === "unsure_at").map((w) => w.value.toLowerCase());
    expect([...new Set(unsureValues)].sort()).toEqual(["at", "null"]);
    // Exactly two clears of each column, and both inside swap (with clear) and refusedFirst.
    const code = uncommented(index);
    const swapAt = [code.indexOf("async swap("), code.indexOf("async replaceSpent(")];
    const refusedAt = [code.indexOf("async refusedFirst("), code.indexOf("}", code.indexOf(".eq(\"refresh_attempt\", attempt)", code.indexOf("async refusedFirst(")))];
    for (const column of ["unsure_at", "attempt", "sent_at"]) {
      const clears = writes.filter((w) => w.column === column && w.value.toLowerCase() === "null");
      expect(clears.length).toBe(2);
      expect(clears.filter((w) => w.at > swapAt[0] && w.at < swapAt[1]).length).toBe(1);
      expect(clears.filter((w) => w.at > refusedAt[0] && w.at < refusedAt[1]).length).toBe(1);
    }
    // The pattern itself catches the shapes a review named.
    const probe = (s) => [...s.matchAll(write)].length;
    expect(probe("{ refresh_unsure_at:null }")).toBe(1);
    expect(probe("{ REFRESH_UNSURE_AT : NONE }")).toBe(1);
    expect(probe("update public.health_tokens set refresh_unsure_at = NULL;")).toBe(1);
    expect(probe("new.refresh_unsure_at := null;")).toBe(1);
    expect(probe(`{ "refresh_unsure_at": null }`)).toBe(1);
    expect(probe(`row["refresh_unsure_at"] = null`)).toBe(1);
    expect(probe(`.is("refresh_unsure_at", null)`)).toBe(0);
  });

  test("the sign-in return marks the held Strava token before it sends the code, and sends nothing if it cannot", () => {
    const cb = body(index, "async function callback(");
    expect(cb.indexOf("await markBeforeExchange(admin, userId);")).toBeGreaterThan(-1);
    expect(cb.indexOf("await markBeforeExchange(admin, userId);")).toBeLessThan(cb.indexOf("strava.exchangeCode("));
    const mark = body(index, "async function markBeforeExchange(");
    expect(mark).toContain(`.update(refreshMarked()).eq("user_id", userId).eq("provider", "strava")`);
    expect(mark).toContain("if (error) throw new Error(error.message);");
    // The function's only code exchange with Strava is this one.
    expect(index.match(/strava\.exchangeCode\(/g)?.length).toBe(1);
  });

  test("the queue of missed activity events is capped in one locked database call", () => {
    expect(body(index, "async function queueMissed(")).toContain(`admin.rpc("strava_queue_missed", { p_connection: connectionId, p_activity: id, p_limit: MISSED_PER_MEMBER })`);
    expect(body(index, "async function queueMissed(")).not.toContain(`from("strava_missed_activities")`);
    const fn = sql.slice(sql.indexOf("create function public.strava_queue_missed("), sql.indexOf("$$;", sql.indexOf("create function public.strava_queue_missed(")));
    expect(fn.indexOf("pg_advisory_xact_lock(")).toBeGreaterThan(-1);
    expect(fn.indexOf("pg_advisory_xact_lock(")).toBeLessThan(fn.indexOf("count(*)"));
    expect(sql).toContain("revoke all on function public.strava_queue_missed(uuid, text, integer) from public, anon, authenticated;");
    expect(sql).toContain("grant execute on function public.strava_queue_missed(uuid, text, integer) to service_role;");
  });

  test("every call to Strava gives up after the same timeout", () => {
    const strava = readFileSync(new URL("../../../supabase/functions/connections/strava.ts", import.meta.url), "utf8");
    const calls = [...strava.matchAll(/await fetch\(/g)].map((m) => strava.slice(m.index, strava.indexOf(");", m.index) + 2));
    expect(calls.length).toBe(7);
    for (const call of calls) expect(call).toContain("signal: AbortSignal.timeout(CALL_TIMEOUT_MS)");
    expect(strava).toContain("const CALL_TIMEOUT_MS = STRAVA_CALL_TIMEOUT_MS;");
    // No other file in the back end calls Strava.
    expect(index).not.toMatch(/strava\.com/);
  });

  test("the budget and the brake live in the database, counted per pool, server only", () => {
    expect(sql).toContain("alter table public.strava_deauthorise_budget enable row level security;");
    expect(sql).toContain("revoke all on public.strava_deauthorise_budget from public, anon, authenticated;");
    expect(sql).toContain("pg_advisory_xact_lock(");
    expect(sql).toContain("grant execute on function public.strava_deauthorise_allow(text, text, integer, integer, integer, uuid, integer) to service_role;");
    expect(sql).not.toMatch(/grant [a-z, ]+ on (table )?public\.strava_deauthorise_budget/);
    // The queue of activity events past a limit: server only too.
    expect(sql).toContain("alter table public.strava_missed_activities enable row level security;");
    expect(sql).toContain("revoke all on public.strava_missed_activities from public, anon, authenticated;");
    expect(sql).not.toMatch(/grant [a-z, ]+ on (table )?public\.strava_missed_activities/);
    expect(sql).not.toMatch(/create policy [^;]* on public\.strava_(missed_activities|deauthorise_budget)/);
  });
});
