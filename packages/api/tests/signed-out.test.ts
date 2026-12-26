import { describe, expect, test } from "bun:test";
import { currentUserId, type Db, SignedOutError } from "../src/client";

// Small batch 14, item 5: currentUserId says whether the session's account is gone, so a plan save can stay quiet.
const db = (answer: { data: { user: { id: string } | null }; error: { status?: number; message: string } | null }) =>
  ({ auth: { getUser: async () => answer } }) as unknown as Db;

describe("currentUserId", () => {
  test("returns the signed-in member", async () => {
    expect(await currentUserId(db({ data: { user: { id: "u1" } }, error: null }))).toBe("u1");
  });

  test("a deleted account is signed out and gone", async () => {
    const e = await currentUserId(db({ data: { user: null }, error: { status: 403, message: "User from sub claim in JWT does not exist" } })).catch((x) => x);
    expect(e).toBeInstanceOf(SignedOutError);
    expect(e.gone).toBe(true);
  });

  test("offline is signed out as before, but not gone", async () => {
    const e = await currentUserId(db({ data: { user: null }, error: { message: "Network request failed" } })).catch((x) => x);
    expect(e).toBeInstanceOf(SignedOutError);
    expect(e.gone).toBe(false);
  });

  test("a session already taken off the phone (auth signing a gone account out) is gone too", async () => {
    const e = await currentUserId(db({ data: { user: null }, error: { status: 400, message: "Auth session missing!" } })).catch((x) => x);
    expect(e).toBeInstanceOf(SignedOutError);
    expect(e.gone).toBe(true);
  });
});
