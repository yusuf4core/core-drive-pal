import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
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
    for (const fn of [body(index, "async function disconnect("), body(index, "async function removeStrava(")]) {
      const [data, tokens, connection] = order(fn);
      expect(data).toBeGreaterThan(-1);
      expect(data).toBeLessThan(tokens);
      expect(tokens).toBeLessThan(connection);
    }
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

  test("Strava's deauthorise is marked before the webhook answers, and any call for the member finishes it", () => {
    const hook = index.slice(index.indexOf("if (isDeauthorise(event))"), index.indexOf("return json({ ok: true });", index.indexOf("if (isDeauthorise(event))")));
    expect(hook.indexOf("await markDeauthorised(")).toBeGreaterThan(-1);
    expect(hook.indexOf("await markDeauthorised(")).toBeLessThan(hook.indexOf("removeStrava("));
    expect(hook).toContain("await Promise.race([removal");
    const signedIn = index.slice(index.indexOf("const me = await caller(req);"), index.indexOf("switch (body.action)"));
    expect(signedIn).toContain("await finishDeauthorise(admin, me.id)");
    const callback = body(index, "async function callback(");
    expect(callback.indexOf("await finishDeauthorise(admin, userId)")).toBeGreaterThan(-1);
    expect(callback.indexOf("await finishDeauthorise(admin, userId)")).toBeLessThan(callback.indexOf("saveTokens("));
  });
});
