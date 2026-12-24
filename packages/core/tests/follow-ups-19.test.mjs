// Follow-ups 19: one rule for “did this pull to refresh fail?”, the spinner’s time limit, and stamps after a restart.
import { describe, expect, it } from "bun:test";
import { nextStamp } from "../src/optimistic.ts";
import { REFRESH_WAIT_MS, refreshFailed } from "../src/pull-refresh.ts";

const ok = (value) => ({ status: "fulfilled", value });
const threw = () => ({ status: "rejected", reason: new Error("offline") });

describe("did this pull to refresh fail?", () => {
  it("a read that threw", () => {
    expect(refreshFailed([ok({ isError: false }), threw()])).toBe(true);
  });

  it("a read that came back with isError (a query’s refetch resolves, it does not throw)", () => {
    expect(refreshFailed([ok({ isError: false }), ok({ isError: true })])).toBe(true);
  });

  it("a mix, and reads that came back fine", () => {
    expect(refreshFailed([threw(), ok({ isError: true }), ok({ isError: false })])).toBe(true);
    expect(refreshFailed([ok({ isError: false }), ok({ isError: false }), ok(undefined), ok("saved")])).toBe(false);
    expect(refreshFailed([])).toBe(false);
  });

  it("a read that is itself a list of settled reads (Fuel’s) is looked into", () => {
    expect(refreshFailed([ok([ok({ isError: false }), ok({ isError: true })])])).toBe(true);
    expect(refreshFailed([ok([ok({ isError: false }), threw()])])).toBe(true);
    expect(refreshFailed([ok([ok({ isError: false }), ok({ isError: false })])])).toBe(false);
    // A plain list of rows is a result, not reads.
    expect(refreshFailed([ok([{ id: "a" }, { id: "b" }])])).toBe(false);
  });
});

describe("the spinner’s time limit", () => {
  it("is 10 seconds", () => {
    expect(REFRESH_WAIT_MS).toBe(10_000);
  });

  // When the message shows (at the limit, after it, once only) is refreshStep since Follow-ups 20: follow-ups-20.test.mjs.
});

describe("a write’s stamp after a restart", () => {
  it("is later than every write still held, even when the clock went back across the restart", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    const restored = [now + 60_000, now + 60_001];
    expect(nextStamp(0, now, restored)).toBe(now + 60_002);
    // With nothing held, the clock as before.
    expect(nextStamp(0, now, [])).toBe(now);
    expect(nextStamp(0, now)).toBe(now);
    // Held writes from the past change nothing.
    expect(nextStamp(0, now, [now - 5])).toBe(now);
  });
});
