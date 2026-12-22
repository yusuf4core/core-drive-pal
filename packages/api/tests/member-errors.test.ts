// Raw Supabase and network text never reaches a member: what packages/api throws carries only words a member may see.
import { describe, expect, it } from "bun:test";
import { exportMyData } from "../src/account";
import { startProfile } from "../src/auth";
import { currentUserId, isUniqueViolation, MemberError, memberMessage, OfflineError, UnderAgeError, unwrap, unwrapMaybe, unwrapRpc, unwrapRpcMaybe, type Db } from "../src/client";
import { CoachRefused } from "../src/coach";
import { listConnections } from "../src/connections";
import { nudgeFriend } from "../src/squad";
import { said } from "../src/squad-call";
import { blockMember } from "../src/squad";
import { finishProfileError } from "@4core/core/social-sign-in";

const TRY = "That didn’t work. Try again in a moment.";
const OFFLINE = "You’re offline or the signal dropped. Try again when you’re connected.";
const thrown = (fn: () => unknown): unknown => {
  try {
    fn();
  } catch (e) {
    return e;
  }
  return null;
};
const signedIn = { getUser: async () => ({ data: { user: { id: "me" } }, error: null }) };

describe("unwrap and unwrapMaybe (tables)", () => {
  for (const [name, run] of [["unwrap", unwrap], ["unwrapMaybe", unwrapMaybe]] as const) {
    it(`${name}: row level security reads as our words, with its code kept`, () => {
      const e = thrown(() => run({ data: null, error: { code: "42501", message: "new row violates row-level security policy for table \"profiles\"" } }));
      expect(e).toBeInstanceOf(MemberError);
      expect(memberMessage(e)).toBe(TRY);
      expect((e as MemberError).code).toBe("42501");
    });
    it(`${name}: 42501 is never trusted on a table, even in member-like words`, () => {
      expect(memberMessage(thrown(() => run({ data: null, error: { code: "42501", message: "Admins only." } })))).toBe(TRY);
    });
    it(`${name}: a taken username is a unique violation, whatever its words`, () => {
      const e = thrown(() => run({ data: null, error: { code: "23505", message: "duplicate key value violates unique constraint \"profiles_username_key\"" } }));
      expect(isUniqueViolation(e)).toBe(true);
      expect(memberMessage(e)).toBe(TRY);
    });
    it(`${name}: a database refusal for members keeps its words`, () => {
      expect(memberMessage(thrown(() => run({ data: null, error: { code: "P0002", message: "We couldn’t find that member." } })))).toBe("We couldn’t find that member.");
    });
    it(`${name}: a network failure says offline`, () => {
      const e = thrown(() => run({ data: null, error: { code: "", message: "TypeError: Network request failed" } }));
      expect(e).toBeInstanceOf(OfflineError);
      expect(memberMessage(e)).toBe(OFFLINE);
    });
  }

  it("unwrap: no data reads as our words, not “No data returned.”", () => {
    expect(memberMessage(thrown(() => unwrap({ data: null, error: null })))).toBe(TRY);
  });
});

describe("unwrapRpc and unwrapRpcMaybe (database functions)", () => {
  for (const [name, run] of [["unwrapRpc", unwrapRpc], ["unwrapRpcMaybe", unwrapRpcMaybe]] as const) {
    it(`${name}: our functions' 42501 refusals keep their words`, () => {
      for (const words of ["You can only nudge friends.", "Only the owner can remove members.", "Admins only.", "Sign in first."]) {
        expect(memberMessage(thrown(() => run({ data: null, error: { code: "42501", message: words } })))).toBe(words);
      }
    });
    it(`${name}: Postgres's own 42501 words are still refused`, () => {
      expect(memberMessage(thrown(() => run({ data: null, error: { code: "42501", message: "permission denied for function nudge" } })))).toBe(TRY);
    });
  }

  it("nudge goes through the rpc path, so its refusal reads as itself", async () => {
    const db = { auth: signedIn, rpc: async () => ({ data: null, error: { code: "42501", message: "You can only nudge friends." } }) } as unknown as Db;
    const e = await nudgeFriend(db, "them").catch((x: unknown) => x);
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e)).toBe("You can only nudge friends.");
  });
});

describe("the 16+ refusal on sign-up", () => {
  it("startProfile throws an UnderAgeError, and finishing the profile removes the account", async () => {
    const db = { rpc: async () => ({ data: null, error: { code: "23514", message: "You must be 16 or over to use 4Core." } }) } as unknown as Db;
    const e = await startProfile(db, { dateOfBirth: "2015-01-01", firstName: "Sam", marketingConsent: false }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(UnderAgeError);
    expect(finishProfileError(e)).toEqual({ message: "You must be 16 or over to use 4Core.", underAge: true });
  });

  it("any other failure is not the age check", async () => {
    const db = { rpc: async () => ({ data: null, error: { code: "23514", message: "A date of birth is required to use 4Core." } }) } as unknown as Db;
    const e = await startProfile(db, { dateOfBirth: "", firstName: "Sam", marketingConsent: false }).catch((x: unknown) => x);
    expect(e).not.toBeInstanceOf(UnderAgeError);
    expect(finishProfileError(e).underAge).toBe(false);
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

describe("edge functions' own words", () => {
  const refusing = (words: string) => ({
    functions: { invoke: async () => ({ data: null, error: { message: "Edge Function returned a non-2xx status code", context: { json: async () => ({ error: words }) } } }) },
    auth: signedIn,
  }) as unknown as Db;

  it("export-data's refusal is a MemberError with its words", async () => {
    const e = await exportMyData(refusing("We couldn’t gather your files. Try again.")).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e, "fallback")).toBe("We couldn’t gather your files. Try again.");
  });

  it("connections' refusal is a MemberError with its words", async () => {
    const e = await listConnections(refusing("The beta is full for now.")).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e, "fallback")).toBe("The beta is full for now.");
  });

  it("a coach refusal is a MemberError, so its words show", () => {
    const e = new CoachRefused("cap", "You’ve used today’s 10.");
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e, "Coach unavailable")).toBe("You’ve used today’s 10.");
  });
});

describe("squad", () => {
  it("said trusts 42501 from a squad function, but never raw text", () => {
    expect(said({ code: "42501", message: "Admins only." })).toBe("Admins only.");
    expect(said({ code: "42501", message: "permission denied for function moderate" })).toBe(TRY);
    expect(said({ code: "P0001", message: "They need to turn Squad on first." })).toBe("They don’t have Squad on.");
    expect(said({ code: "", message: "TypeError: Network request failed" })).toBe(OFFLINE);
    expect(said(null)).toBeNull();
  });

  it("a failed block is a MemberError in our words", async () => {
    const db = {
      auth: signedIn,
      from: () => ({ insert: async () => ({ error: { code: "42501", message: "new row violates row-level security policy for table \"blocks\"" } }) }),
    } as unknown as Db;
    const e = await blockMember(db, "them").catch((x: unknown) => x);
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e)).toBe(TRY);
  });
});
