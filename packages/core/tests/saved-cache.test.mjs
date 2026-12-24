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
  it("leaves out a read the server answered with a failure of its own, such as no profile", () => {
    class NoProfile extends Error {}
    const isServerAnswer = (e) => e instanceof NoProfile;
    const gone = { queryKey: ["u", "profile"], state: { status: "error", data: { id: "old" }, error: new NoProfile() } };
    const unreachable = { queryKey: ["u", "plan"], state: { status: "error", data: { id: "plan" }, error: new Error("Network request failed") } };
    const ok = { queryKey: ["u", "game"], state: { status: "success", data: { xp: 1 }, error: null } };
    const saved = savedAsLastAnswer([gone, unreachable, ok], isServerAnswer);
    expect(saved.map((q) => q.queryKey[1])).toEqual(["plan", "game"]);
    expect(saved[0].state.status).toBe("success");
    // Without the check, only a lost connection is assumed.
    expect(savedAsLastAnswer([gone]).length).toBe(1);
  });
});
