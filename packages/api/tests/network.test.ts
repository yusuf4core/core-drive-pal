import { describe, expect, it } from "bun:test";
import { requestTimeoutMs, timedFetch, UPLOAD_TIMEOUT_MS, REQUEST_TIMEOUT_MS, writeRetryDelay } from "../src/network";

// A fetch that never answers unless aborted, like a request cut off when the phone locks.
const hanging = ((_input: unknown, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal?.reason ?? new Error("aborted")));
  })) as typeof fetch;

describe("queued writes never wait on a hung request", () => {
  it("gives up on a request that hangs, so the queue behind it moves on", async () => {
    const f = timedFetch(hanging, () => 30);
    const started = Date.now();
    await expect(f("https://example.test/rest/v1/workouts", { method: "POST" })).rejects.toThrow(/timed out/);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("passes answers through and keeps the caller's own signal", async () => {
    const ok = timedFetch((async () => new Response("{}", { status: 200 })) as unknown as typeof fetch, () => 1000);
    expect((await ok("https://example.test/x")).status).toBe(200);
    const ctrl = new AbortController();
    const p = timedFetch(hanging, () => 10_000)("https://example.test/x", { signal: ctrl.signal });
    ctrl.abort(new Error("cancelled by caller"));
    await expect(p).rejects.toThrow(/cancelled by caller/);
  });

  it("gives uploads longer than reads and writes", () => {
    expect(requestTimeoutMs("https://x.supabase.co/rest/v1/workouts", "POST")).toBe(REQUEST_TIMEOUT_MS);
    expect(requestTimeoutMs("https://x.supabase.co/storage/v1/object/progress-photos/a.jpg", "POST")).toBe(UPLOAD_TIMEOUT_MS);
    expect(requestTimeoutMs("https://x.supabase.co/storage/v1/object/sign/progress-photos/a.jpg", "GET")).toBe(REQUEST_TIMEOUT_MS);
  });

  it("retries a write after 1 s, 2 s, then 4 s at most", () => {
    expect([0, 1, 2, 3, 8].map(writeRetryDelay)).toEqual([1000, 2000, 4000, 4000, 4000]);
  });
});
