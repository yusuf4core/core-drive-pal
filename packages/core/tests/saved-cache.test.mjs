import { describe, expect, it } from "bun:test";
import { keepsLastAnswer, savedAsLastAnswer } from "../src/saved-cache.ts";

describe("the saved copy of the app's reads", () => {
  it("keeps a read with an answer, even after a failed refresh", () => {
    expect(keepsLastAnswer({ status: "success", data: { id: "p" } })).toBe(true);
    expect(keepsLastAnswer({ status: "error", data: { id: "p" } })).toBe(true);
    // No plan is an answer too.
    expect(keepsLastAnswer({ status: "success", data: null })).toBe(true);
  });
  it("never keeps a read with nothing to show", () => {
    expect(keepsLastAnswer({ status: "error", data: undefined })).toBe(false);
    expect(keepsLastAnswer({ status: "pending", data: undefined })).toBe(false);
  });
  it("saves a failed refresh as its last answer", () => {
    const failed = { queryKey: ["u", "profile"], state: { status: "error", data: { id: "p" }, dataUpdatedAt: 5, error: new Error("offline"), fetchFailureCount: 3, fetchFailureReason: new Error("offline") } };
    const ok = { queryKey: ["u", "plan"], state: { status: "success", data: null, error: null } };
    const [a, b] = savedAsLastAnswer([failed, ok]);
    expect(a.state).toEqual({ status: "success", data: { id: "p" }, dataUpdatedAt: 5, error: null, fetchFailureCount: 0, fetchFailureReason: null });
    expect(a.queryKey).toEqual(["u", "profile"]);
    expect(b).toBe(ok);
    // The read in the app itself is left as it was.
    expect(failed.state.status).toBe("error");
  });
});
