import { describe, expect, test } from "bun:test";
import { currentUserId, type Db, memberMessage, MemberError, SignedOutError } from "../src/client";

// currentUserId says whether the session is already off the phone, so the plan save can stay quiet only then.
const db = (answer: { data: { user: { id: string } | null }; error: { status?: number; message: string } | null }) =>
  ({ auth: { getUser: async () => answer } }) as unknown as Db;
const failWith = (error: { status?: number; message: string }) => currentUserId(db({ data: { user: null }, error })).catch((x) => x);

describe("currentUserId", () => {
  test("returns the signed-in member", async () => {
    expect(await currentUserId(db({ data: { user: { id: "u1" } }, error: null }))).toBe("u1");
  });

  test("a session already off the phone is signed out with the session gone", async () => {
    const e = await failWith({ status: 400, message: "Auth session missing!" });
    expect(e).toBeInstanceOf(SignedOutError);
    expect(e.sessionGone).toBe(true);
  });

  test("a deleted account whose session the library keeps (403, 401) is not: it fails as before", async () => {
    for (const error of [{ status: 403, message: "User from sub claim in JWT does not exist" }, { status: 401, message: "invalid JWT" }]) {
      const e = await failWith(error);
      expect(e).toBeInstanceOf(SignedOutError);
      expect(e.sessionGone).toBe(false);
    }
  });

  test("offline is signed out as before, session not gone", async () => {
    const e = await failWith({ message: "Network request failed" });
    expect(e.sessionGone).toBe(false);
  });

  test("every failure keeps the words and class checks callers had", async () => {
    for (const error of [{ status: 400, message: "Auth session missing!" }, { status: 403, message: "User not found" }, { message: "Network request failed" }]) {
      const e = await failWith(error);
      expect(e).toBeInstanceOf(MemberError);
      expect(e.code).toBeUndefined();
      expect(memberMessage(e)).toBe(memberMessage(new MemberError(e.message)));
      expect(memberMessage(e)).toMatch(/signed out/i);
    }
  });
});
