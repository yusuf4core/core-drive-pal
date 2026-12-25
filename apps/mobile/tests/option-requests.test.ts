// The Android option sheet's requests (ui/option-requests.ts): one at a time, each settled once.
import { describe, expect, test } from "bun:test";
import { optionRequests, type Numbered } from "../src/ui/option-requests";

type R = { name: string; onCancel?: () => void };
function setup() {
  const seen: Array<string | null> = [];
  const later: Array<() => void> = [];
  const q = optionRequests<R>((s: Numbered<R> | null) => seen.push(s ? `${s.name}#${s.id}` : null), (run) => later.push(run));
  const flush = () => later.splice(0).forEach((run) => run());
  return { q, seen, flush };
}

describe("option requests", () => {
  test("a choice closes the sheet, then runs once the sheet has gone", () => {
    const { q, seen, flush } = setup();
    const ran: string[] = [];
    const a = q.present({ name: "a" });
    expect(q.settle(a.id, () => ran.push("choice"))).toBe(true);
    expect(seen).toEqual(["a#1", null]);
    expect(ran).toEqual([]);
    flush();
    expect(ran).toEqual(["choice"]);
  });

  test("a fast double tap runs the choice once", () => {
    const { q, flush } = setup();
    const ran: string[] = [];
    const a = q.present({ name: "a" });
    q.settle(a.id, () => ran.push("add set"));
    expect(q.settle(a.id, () => ran.push("add set"))).toBe(false);
    flush();
    expect(ran).toEqual(["add set"]);
  });

  test("a request that replaces an open one cancels it, and gets its own id (a fresh sheet)", () => {
    const { q, seen } = setup();
    const cancelled: string[] = [];
    const a = q.present({ name: "a", onCancel: () => cancelled.push("a") });
    const b = q.present({ name: "b" });
    expect(cancelled).toEqual(["a"]);
    expect(b.id).not.toBe(a.id);
    expect(q.shown()?.name).toBe("b");
    // A late tap on the replaced sheet does nothing to the new one.
    expect(q.settle(a.id, () => undefined)).toBe(false);
    expect(q.shown()?.name).toBe("b");
    expect(seen).toEqual(["a#1", "b#2"]);
  });

  test("Cancel, Back or a tap outside run onCancel once", () => {
    const { q, flush } = setup();
    let cancels = 0;
    const onCancel = () => void cancels++;
    const a = q.present({ name: "a", onCancel });
    q.settle(a.id, onCancel);
    q.settle(a.id, onCancel);
    flush();
    expect(cancels).toBe(1);
    expect(q.shown()).toBeNull();
  });

  test("closing with nothing to run shows nothing next", () => {
    const { q, flush } = setup();
    const a = q.present({ name: "a" });
    expect(q.settle(a.id)).toBe(true);
    flush();
    expect(q.shown()).toBeNull();
  });
});
