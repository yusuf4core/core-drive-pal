import { describe, expect, test } from "bun:test";
import {
  afterProbe, DEAUTHORISE_CHECK, DEAUTHORISED, deauthoriseStep, fromOurSubscription, isDeauthoriseEvent, probeStravaAccess, statusPatch,
  stravaAnswerMeaning, SWEEP_BATCH, SWEEP_MIN_AGE_MS, sweepStep,
} from "../src/strava-deauthorise.ts";

const NOW = Date.UTC(2027, 0, 16, 9, 0, 0);
const OURS = "123456";
const event = (extra = {}) => ({ object_type: "athlete", object_id: 42, owner_id: 42, aspect_type: "update", updates: { authorized: "false" }, subscription_id: 123456, ...extra });

const refused = { status: 401, body: { message: "Authorization Error", errors: [{ resource: "Athlete", field: "access_token", code: "invalid" }] } };
const refreshRefused = { status: 400, body: { message: "Bad Request", errors: [{ resource: "RefreshToken", field: "refresh_token", code: "invalid" }] } };
const ourSettingsWrong = { status: 401, body: { message: "Bad Request", errors: [{ resource: "Application", field: "client_secret", code: "invalid" }] } };

/** A fake Strava for the probe: answers in order, and records what was asked and saved. */
function fakeIo({ refresh = [], read = [] } = {}) {
  const calls = { refresh: 0, read: [], saved: [] };
  return {
    calls,
    io: {
      async refresh() {
        const a = refresh[calls.refresh++];
        if (a instanceof Error) throw a;
        return a ?? { status: 0 };
      },
      async read(token) {
        calls.read.push(token);
        const a = read[calls.read.length - 1];
        if (a instanceof Error) throw a;
        return a ?? { status: 0 };
      },
      async save(t) {
        calls.saved.push(t);
      },
    },
  };
}
const fresh = { accessToken: "a1", refreshToken: "r1", expiresAt: NOW + 3_600_000 };
const expired = { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 60_000 };
const newTokens = { status: 200, tokens: { accessToken: "a2", refreshToken: "r2", expiresAt: NOW + 6 * 3_600_000 } };

describe("Strava deauthorise: which events count", () => {
  test("an athlete update with authorized false is a deauthorise; activity events are not", () => {
    expect(isDeauthoriseEvent(event())).toBe(true);
    expect(isDeauthoriseEvent(event({ object_type: "activity" }))).toBe(false);
    expect(isDeauthoriseEvent(event({ updates: { title: "x" } }))).toBe(false);
    expect(isDeauthoriseEvent({})).toBe(false);
  });

  test("with our subscription id known, only events carrying it pass", () => {
    expect(fromOurSubscription(123456, OURS)).toBe(true);
    expect(fromOurSubscription("123456", OURS)).toBe(true);
    expect(fromOurSubscription(999, OURS)).toBe(false);
    expect(fromOurSubscription(undefined, OURS)).toBe(false);
    expect(fromOurSubscription({ id: 123456 }, OURS)).toBe(false);
  });

  test("without the setting, the subscription step lets every event through to Strava's confirmation", () => {
    expect(fromOurSubscription(999, undefined)).toBe(true);
    expect(fromOurSubscription(undefined, "")).toBe(true);
    expect(fromOurSubscription(undefined, "  ")).toBe(true);
  });
});

describe("Strava deauthorise: the first step, before anything is written", () => {
  const step = (connection, subscriptionId = 123456, ours = OURS) => deauthoriseStep({ subscriptionId, ours, connection });

  test("an event from another subscription does nothing", () => {
    expect(step({ lastError: null }, 999)).toBe("ignore_subscription");
  });

  test("an event for an athlete we do not know does nothing", () => {
    expect(step(null)).toBe("ignore_unknown");
  });

  test("a forged event with a real member's athlete id is only checked: nothing is removed at this step", () => {
    expect(step({ lastError: null })).toBe("check");
    expect(step({ lastError: "Access was removed or ran out." })).toBe("check");
  });

  test("a replay of a confirmed event finishes the removal again (safe), a replay of a waiting one asks Strava no more", () => {
    expect(step({ lastError: DEAUTHORISED })).toBe("finish");
    expect(step({ lastError: DEAUTHORISE_CHECK })).toBe("already_checking");
  });
});

describe("Strava deauthorise: what Strava's answers mean", () => {
  test("a refused grant is revoked, on a read and on a refresh", () => {
    expect(stravaAnswerMeaning("read", refused)).toBe("revoked");
    expect(stravaAnswerMeaning("refresh", refreshRefused)).toBe("revoked");
    expect(stravaAnswerMeaning("refresh", { status: 401 })).toBe("revoked");
  });

  test("rate limits, server errors and no answer are unreachable, never revoked", () => {
    for (const status of [0, 429, 500, 502, 503]) {
      expect(stravaAnswerMeaning("read", { status })).toBe("unreachable");
      expect(stravaAnswerMeaning("refresh", { status })).toBe("unreachable");
    }
  });

  test("a refusal that names our own app (a wrong client secret in our settings) says nothing about the member", () => {
    expect(stravaAnswerMeaning("refresh", ourSettingsWrong)).toBe("unreachable");
    expect(stravaAnswerMeaning("refresh", { status: 400, body: { errors: [{ resource: "x", field: "client_id", code: "invalid" }] } })).toBe("unreachable");
  });

  test("a missing scope is a working grant", () => {
    expect(stravaAnswerMeaning("read", { status: 401, body: { errors: [{ resource: "AccessToken", field: "activity:read_permission", code: "missing" }] } })).toBe("ok");
  });

  test("anything else unexpected is unreachable, so it is asked again later", () => {
    expect(stravaAnswerMeaning("read", { status: 403 })).toBe("unreachable");
    expect(stravaAnswerMeaning("read", { status: 404 })).toBe("unreachable");
    expect(stravaAnswerMeaning("read", { status: 200 })).toBe("ok");
  });
});

describe("Strava deauthorise: asking Strava (probeStravaAccess)", () => {
  test("forged event: the member's token still works, so the access works", async () => {
    const { io, calls } = fakeIo({ read: [{ status: 200 }] });
    expect(await probeStravaAccess(fresh, NOW, io)).toBe("works");
    expect(calls.refresh).toBe(0);
    expect(afterProbe("works")).toBe("keep");
  });

  test("real event: the token is refused and so is its refresh, so access is gone", async () => {
    const { io } = fakeIo({ read: [refused], refresh: [refreshRefused] });
    expect(await probeStravaAccess(fresh, NOW, io)).toBe("revoked");
    expect(afterProbe("revoked")).toBe("remove");
  });

  test("real event on a token that had also run out: the refresh is refused, so access is gone", async () => {
    const { io, calls } = fakeIo({ refresh: [refreshRefused] });
    expect(await probeStravaAccess(expired, NOW, io)).toBe("revoked");
    expect(calls.read.length).toBe(0);
  });

  test("a token that simply expired is refreshed first, kept, and then decides: still works", async () => {
    const { io, calls } = fakeIo({ refresh: [newTokens], read: [{ status: 200 }] });
    expect(await probeStravaAccess(expired, NOW, io)).toBe("works");
    expect(calls.read).toEqual(["a2"]);
    expect(calls.saved).toEqual([newTokens.tokens]);
  });

  test("a token refused before its expiry is refreshed once and tried again: works if the new one does", async () => {
    const { io, calls } = fakeIo({ read: [refused, { status: 200 }], refresh: [newTokens] });
    expect(await probeStravaAccess(fresh, NOW, io)).toBe("works");
    expect(calls.read).toEqual(["a1", "a2"]);
  });

  test("a fresh token refused even after a working refresh is revoked", async () => {
    const { io } = fakeIo({ read: [refused, refused], refresh: [newTokens] });
    expect(await probeStravaAccess(fresh, NOW, io)).toBe("revoked");
  });

  test("Strava rate-limited or down: unreachable, never revoked, and the check is kept for the sweep", async () => {
    for (const io of [
      fakeIo({ read: [{ status: 429 }] }).io,
      fakeIo({ read: [{ status: 503 }] }).io,
      fakeIo({ read: [new Error("network")] }).io,
      fakeIo({ refresh: [{ status: 429 }] }).io,
      fakeIo({ read: [refused], refresh: [{ status: 503 }] }).io,
      fakeIo({ read: [refused], refresh: [ourSettingsWrong] }).io,
    ]) {
      const r = await probeStravaAccess(fresh, NOW, io);
      expect(r).toBe("unreachable");
      expect(afterProbe(r)).toBe("retry");
    }
    expect(await probeStravaAccess(expired, NOW, fakeIo({ refresh: [{ status: 429 }] }).io)).toBe("unreachable");
    expect(await probeStravaAccess(expired, NOW, fakeIo({ refresh: [new Error("timeout")] }).io)).toBe("unreachable");
  });

  test("a refresh whose token cannot be kept is unreachable: nothing is removed on our own failure", async () => {
    const { io } = fakeIo({ refresh: [newTokens] });
    io.save = async () => {
      throw new Error("database down");
    };
    expect(await probeStravaAccess(expired, NOW, io)).toBe("unreachable");
  });

  test("no tokens held: nothing to keep access with, so the removal goes ahead", async () => {
    expect(await probeStravaAccess(null, NOW, fakeIo().io)).toBe("no_token");
    expect(afterProbe("no_token")).toBe("remove");
  });

  test("a refused token with no refresh token is revoked", async () => {
    const { io } = fakeIo({ read: [refused] });
    expect(await probeStravaAccess({ ...fresh, refreshToken: null }, NOW, io)).toBe("revoked");
  });
});

describe("Strava deauthorise: a sync never erases a removal mark (statusPatch)", () => {
  const ok = { status: "connected", last_synced_at: "2027-01-16T09:00:00Z", last_error: null };

  test("a confirmed removal is never touched by a sync", () => {
    expect(statusPatch(DEAUTHORISED, ok)).toBeNull();
    expect(statusPatch(DEAUTHORISED, { status: "needs_reconnect", last_error: "Access was removed or ran out." })).toBeNull();
    expect(statusPatch(DEAUTHORISED, { last_error: "Strava /athlete/activities: 500" })).toBeNull();
  });

  test("a waiting check keeps its mark; the rest of the change is written", () => {
    expect(statusPatch(DEAUTHORISE_CHECK, ok)).toEqual({ status: "connected", last_synced_at: ok.last_synced_at });
    expect(statusPatch(DEAUTHORISE_CHECK, { status: "needs_reconnect", last_error: "x" })).toEqual({ status: "needs_reconnect" });
    expect(statusPatch(DEAUTHORISE_CHECK, { last_error: "x" })).toBeNull();
  });

  test("with no mark, the change is written as it is", () => {
    expect(statusPatch(null, ok)).toEqual(ok);
    expect(statusPatch("Strava /athlete/activities: 500", ok)).toEqual(ok);
  });
});

describe("Strava deauthorise: the hourly sweep", () => {
  test("finishes confirmed removals and asks again about waiting checks, once the mark is five minutes old", () => {
    const old = NOW - SWEEP_MIN_AGE_MS - 1;
    expect(sweepStep({ lastError: DEAUTHORISED, updatedAt: old }, NOW)).toBe("finish");
    expect(sweepStep({ lastError: DEAUTHORISE_CHECK, updatedAt: old }, NOW)).toBe("check");
  });

  test("leaves a fresh mark to the webhook run that wrote it", () => {
    expect(sweepStep({ lastError: DEAUTHORISED, updatedAt: NOW - 60_000 }, NOW)).toBeNull();
  });

  test("never acts on a connection with no mark (one the member has reconnected)", () => {
    expect(sweepStep({ lastError: null, updatedAt: 0 }, NOW)).toBeNull();
    expect(sweepStep({ lastError: "Access was removed or ran out.", updatedAt: 0 }, NOW)).toBeNull();
  });

  test("is bounded per run", () => {
    expect(SWEEP_BATCH).toBeGreaterThan(0);
    expect(SWEEP_BATCH).toBeLessThanOrEqual(50);
  });
});
