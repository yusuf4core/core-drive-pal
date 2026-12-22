// Raw Supabase and network text never reaches a member: what packages/api throws carries only words a member may see.
import { describe, expect, it } from "bun:test";
import { currentUserId, isUniqueViolation, MemberError, memberMessage, unwrap, unwrapMaybe, type Db } from "../src/client";
import { said } from "../src/squad-call";
import { blockMember } from "../src/squad";

const TRY = "That didn’t work. Check your connection and try again.";
const thrown = (fn: () => unknown): unknown => {
  try {
    fn();
  } catch (e) {
    return e;
  }
  return null;
};

describe("unwrap and unwrapMaybe", () => {
  for (const [name, run] of [["unwrap", unwrap], ["unwrapMaybe", unwrapMaybe]] as const) {
    it(`${name}: row level security reads as our words, with its code kept`, () => {
      const e = thrown(() => run({ data: null, error: { code: "42501", message: "new row violates row-level security policy for table \"profiles\"" } }));
      expect(e).toBeInstanceOf(MemberError);
      expect(memberMessage(e)).toBe(TRY);
      expect((e as MemberError).code).toBe("42501");
    });
    it(`${name}: a taken username is a unique violation, whatever its words`, () => {
      const e = thrown(() => run({ data: null, error: { code: "23505", message: "duplicate key value violates unique constraint \"profiles_username_key\"" } }));
      expect(isUniqueViolation(e)).toBe(true);
      expect(memberMessage(e)).toBe(TRY);
    });
    it(`${name}: a database refusal for members keeps its words`, () => {
      expect(memberMessage(thrown(() => run({ data: null, error: { code: "P0002", message: "We couldn’t find that member." } })))).toBe("We couldn’t find that member.");
    });
    it(`${name}: a network failure reads as our words`, () => {
      expect(memberMessage(thrown(() => run({ data: null, error: { message: "TypeError: Network request failed" } })))).toBe(TRY);
    });
  }

  it("unwrap: no data reads as our words, not “No data returned.”", () => {
    expect(memberMessage(thrown(() => unwrap({ data: null, error: null })))).toBe(TRY);
  });
});

describe("signed out", () => {
  it("currentUserId says so in our words", async () => {
    const db = { auth: { getUser: async () => ({ data: { user: null }, error: null }) } } as unknown as Db;
    const e = await currentUserId(db).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e)).toBe("You’re signed out. Sign in again to carry on.");
  });
});

describe("squad", () => {
  it("said trusts 42501 from a squad function, but never raw text", () => {
    expect(said({ code: "42501", message: "Admins only." })).toBe("Admins only.");
    expect(said({ code: "42501", message: "permission denied for function moderate" })).toBe(TRY);
    expect(said({ code: "P0001", message: "They need to turn Squad on first." })).toBe("They don’t have Squad on.");
    expect(said(null)).toBeNull();
  });

  it("a failed block reads as our words", async () => {
    const db = {
      auth: { getUser: async () => ({ data: { user: { id: "me" } }, error: null }) },
      from: () => ({ insert: async () => ({ error: { code: "42501", message: "new row violates row-level security policy for table \"blocks\"" } }) }),
    } as unknown as Db;
    const e = await blockMember(db, "them").catch((x: unknown) => x);
    expect(memberMessage(e)).toBe(TRY);
  });
});
