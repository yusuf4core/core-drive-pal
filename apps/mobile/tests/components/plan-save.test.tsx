// usePlanSave, the state behind “Saving your plan” and “Couldn’t save your plan” in the root layout. How these tests
// run: tests/README.md.
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { renderHook, waitFor } from "@testing-library/react-native/pure";
import { MemberError, OfflineError, SignedOutError } from "@4core/core/member-error";
import { usePlanSave } from "../../src/lib/plan-save";

type Props = { due: boolean; uid: string | null; run: () => Promise<void>; graceMs?: number };
const failing = (error: unknown) => () => Promise.reject(error);
const never = () => new Promise<void>(() => {});

let errors: unknown[][] = [];
let spy: ReturnType<typeof spyOn> | null = null;
beforeEach(() => {
  errors = [];
  spy = spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    errors.push(args);
  });
});
afterEach(() => spy?.mockRestore());

describe("a save that meets a session already off the phone", () => {
  test("is quiet: not saving, not failed, nothing logged, and no save tried again", async () => {
    let calls = 0;
    const run = () => {
      calls++;
      return Promise.reject(new SignedOutError(true));
    };
    const { result } = await renderHook((p: Props) => usePlanSave(p), { initialProps: { due: true, uid: "u1", run, graceMs: 60_000 } });
    await waitFor(() => expect(result.current.state).toBe("signingOut"));
    // The layout is told neither: on the plan step it shows its plain spinner until the sign-out arrives.
    expect(result.current.saving).toBe(false);
    expect(result.current.failed).toBe(false);
    expect(errors).toHaveLength(0);
    expect(calls).toBe(1);
  });

  test("the sign-out reaching the app (no account) leaves nothing due: the layout goes to the welcome screen", async () => {
    const hook = await renderHook((p: Props) => usePlanSave(p), { initialProps: { due: true, uid: "u1", run: failing(new SignedOutError(true)), graceMs: 60_000 } });
    await waitFor(() => expect(hook.result.current.state).toBe("signingOut"));
    await hook.rerender({ due: false, uid: null, run: never, graceMs: 60_000 });
    await waitFor(() => expect(hook.result.current.state).toBe("idle"));
    expect(hook.result.current.saving).toBe(false);
    expect(hook.result.current.failed).toBe(false);
    expect(errors).toHaveLength(0);
  });

  test("is never left waiting: with no sign-out in time, the failure shows with Retry", async () => {
    const { result } = await renderHook((p: Props) => usePlanSave(p), { initialProps: { due: true, uid: "u1", run: failing(new SignedOutError(true)), graceMs: 30 } });
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.state).toBe("failed");
    expect(result.current.saving).toBe(false);
  });
});

describe("every other failure behaves as on main", () => {
  for (const [name, error] of [
    ["a deleted account whose session the library keeps (403)", new SignedOutError(false)],
    ["offline", new OfflineError()],
    ["any other refusal", new MemberError("Something went wrong")],
  ] as const) {
    test(`${name}: logged, and the error with Retry`, async () => {
      const { result } = await renderHook((p: Props) => usePlanSave(p), { initialProps: { due: true, uid: "u1", run: failing(error) } });
      await waitFor(() => expect(result.current.failed).toBe(true));
      expect(result.current.saving).toBe(false);
      expect(errors).toHaveLength(1);
      expect(errors[0]![0]).toBe("Saving the plan failed");
    });
  }

  test("Retry runs the save again", async () => {
    let calls = 0;
    const run = () => (++calls === 1 ? Promise.reject(new OfflineError()) : never());
    const { result } = await renderHook((p: Props) => usePlanSave(p), { initialProps: { due: true, uid: "u1", run } });
    await waitFor(() => expect(result.current.failed).toBe(true));
    result.current.retry();
    await waitFor(() => expect(calls).toBe(2));
    expect(result.current.state).toBe("saving");
    expect(result.current.saving).toBe(true);
  });

  test("a save that went through ends idle, and with the plan there nothing is due", async () => {
    // In the app the plan query refetches after a save and `due` turns false; here a second run, while `due` is still
    // true, simply never ends, as main's hook would start one too.
    let calls = 0;
    const run = () => (++calls === 1 ? Promise.resolve() : never());
    const hook = await renderHook((p: Props) => usePlanSave(p), { initialProps: { due: true, uid: "u1", run } });
    await waitFor(() => expect(calls).toBe(2));
    // The plan now exists, so the layout's check says nothing is due.
    await hook.rerender({ due: false, uid: "u1", run });
    expect(hook.result.current.saving).toBe(false);
    expect(hook.result.current.failed).toBe(false);
    expect(errors).toHaveLength(0);
  });
});
