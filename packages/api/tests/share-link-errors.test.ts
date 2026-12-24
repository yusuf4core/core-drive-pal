// Public share links follow the one rule for error words (core member-error.ts): what packages/api throws for a link
// is a MemberError carrying the squad function's own words, or our offline or general words. Never raw text.
import { describe, expect, it } from "bun:test";
import { SHARE_LINK_REFUSALS } from "@4core/core/share-links";
import { MemberError, memberMessage, OfflineError, type Db } from "../src/client";
import { moderate } from "../src/moderation";
import { deleteShareLink, lookUpShareLink, makeShareLink, takeDownShareLink } from "../src/share-links";

const TRY = "That didn’t work. Try again in a moment.";
const OFFLINE = "You’re offline or the signal dropped. Try again when you’re connected.";

/** A client whose squad function answers 200 with `body`. */
const answering = (body: unknown) => ({ functions: { invoke: async () => ({ data: body, error: null }) } }) as unknown as Db;
/** A client whose squad function answers non-2xx (a 403 or 500 with `{ error }`), as supabase-js reports it. */
const refusing = (words: string) =>
  ({ functions: { invoke: async () => ({ data: null, error: { message: "Edge Function returned a non-2xx status code", context: { json: async () => ({ error: words }) } } }) } }) as unknown as Db;
/** A client whose request never got through. */
const offline = { functions: { invoke: async () => ({ data: null, error: { message: "Failed to send a request to the Edge Function: TypeError: Network request failed" } }) } } as unknown as Db;
const thrown = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);

describe("share links: refusals reach the member in their own words", () => {
  it("delete: the function's reason is a MemberError", async () => {
    const e = await thrown(deleteShareLink(answering({ ok: false, reason: "That didn’t work. Try again.", code: "missing" }), "x"));
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e)).toBe("That didn’t work. Try again.");
  });

  it("take down: the function's reason is a MemberError (the queue shows it with memberMessage)", async () => {
    const e = await thrown(takeDownShareLink(answering({ ok: false, reason: "Which item?", code: "missing" }), { reportId: "r" }));
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e)).toBe("Which item?");
  });

  it("take down from the moderation queue goes through the same words", async () => {
    const e = await thrown(moderate(answering({ ok: false, reason: "Which item?" }), { source: "report", id: "r", kind: "share_link" }, "delete"));
    expect(e).toBeInstanceOf(MemberError);
    expect(memberMessage(e)).toBe("Which item?");
  });

  it("look up: no live page is an answer, not an error", async () => {
    const r = await lookUpShareLink(answering({ ok: false, reason: "No live page at that link" }), "x");
    expect(r).toEqual({ ok: false, reason: "No live page at that link" });
  });

  it("make: a refusal is returned with its words and code", async () => {
    const reason = SHARE_LINK_REFUSALS.tooMany();
    const r = await makeShareLink(answering({ ok: false, reason, code: "tooMany" }), { kind: "workout", card: "summary", title: "", stats: [], image: "" } as never);
    expect(r).toEqual({ ok: false, reason, code: "tooMany" });
  });
});

describe("share links: a failed call never shows raw text", () => {
  const calls = {
    make: (db: Db) => makeShareLink(db, { kind: "workout", card: "summary", title: "", stats: [], image: "" } as never),
    delete: (db: Db) => deleteShareLink(db, "x"),
    "take down": (db: Db) => takeDownShareLink(db, { link: "x" }),
    "look up": (db: Db) => lookUpShareLink(db, "x"),
  };
  for (const [name, call] of Object.entries(calls)) {
    it(`${name}: a 403 or 500 is our general words`, async () => {
      const e = await thrown(call(refusing("Not allowed.")));
      expect(e).toBeInstanceOf(MemberError);
      expect(memberMessage(e)).toBe(TRY);
    });
    it(`${name}: no signal is our offline words`, async () => {
      const e = await thrown(call(offline));
      expect(e).toBeInstanceOf(OfflineError);
      expect(memberMessage(e)).toBe(OFFLINE);
    });
  }
});
