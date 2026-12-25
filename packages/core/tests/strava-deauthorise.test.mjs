import { describe, expect, test } from "bun:test";
import {
  ACTIVITY, CATCH_UP, CATCH_UP_TRIES, catchUpAfter, limitsWorstCase, mayClear, MISSED_PER_MEMBER, SEND_SETTLED_MS, sendSettled, STRAVA_CALL_TIMEOUT_MS, SWEEP_TIME_MS, BRAKE_HOLD_MS, budgetPool, CALLS_PER_CHECK, CHECKS_PER_HOUR, REFRESHES_PER_CALL, SWEEP_ORDER, UNSURE_SETTLE_MS, CLAIM_LEASE_MS, DEAUTHORISE_CHECK, DEAUTHORISE_RECHECK, DEAUTHORISE_REFUSED, DEAUTHORISED, deauthoriseStep, fromOurSubscription,
  isDeauthoriseEvent, liveToken, nextStep, pendingMark, probeStravaAccess, probeVerdict, RECHECK_AFTER_MS, REFRESH_SETTLE_MS, REFUSAL_GAP_MS, removalMark, REMOVALS_PER_HOUR, RETRY_AFTER_MS,
  sameText, statusPatch, stravaAnswerMeaning, subscriptionHealth, SWEEP_BATCH, sweepStep, WEBHOOK_ANSWER_MS,
} from "../src/strava-deauthorise.ts";

const NOW = Date.UTC(2027, 0, 16, 9, 0, 0);
const OURS = "123456";
const event = (extra = {}) => ({ object_type: "athlete", object_id: 42, owner_id: 42, aspect_type: "update", updates: { authorized: "false" }, subscription_id: 123456, ...extra });

const refused = { status: 401, body: { message: "Authorization Error", errors: [{ resource: "Athlete", field: "access_token", code: "invalid" }] } };
const refreshRefused = { status: 400, body: { message: "Bad Request", errors: [{ resource: "RefreshToken", field: "refresh_token", code: "invalid" }] } };
const ourSettingsWrong = { status: 401, body: { message: "Bad Request", errors: [{ resource: "Application", field: "client_secret", code: "invalid" }] } };

/**
 * A fake Strava and token table. Refresh tokens rotate as Strava's do: a refresh with the current refresh token gives a
 * new pair and invalidates the old refresh token at once; any other refresh token is refused. `answers` can override
 * a call's answer in order. `before` hooks run inside a call, to set up a race at an exact point.
 */
function world({ tokens = { accessToken: "a1", refreshToken: "r1", expiresAt: NOW + 3_600_000 }, reads = [], refreshes = [], rotate = true } = {}) {
  let stored = tokens;
  let current = tokens?.refreshToken ?? null;
  // The token row's refresh mark (refresh_unsure_at, the latest attempt and when it was marked). As in the database,
  // nothing clears it but swap (with `clear`, while that attempt is the latest) and refusedFirst: no trigger, and a
  // write by anyone else (a reconnect, `w.stored = ...`) leaves it as it is.
  let mark = null;
  let attempts = 0;
  let clock = NOW;
  const store_ = (t) => {
    stored = t;
  };
  let n = 0;
  const calls = { refresh: [], read: [], swaps: 0, lostSwaps: 0, replaced: 0, taints: 0 };
  const hooks = { beforeRefreshAnswer: [] };
  const issue = () => {
    n++;
    const rotates = typeof rotate === "function" ? rotate(n) : rotate;
    const next = { accessToken: `a-new-${n}`, refreshToken: rotates ? `r-new-${n}` : current, expiresAt: NOW + 6 * 3_600_000 };
    current = next.refreshToken;
    return next;
  };
  const same = (a, b) => !!a && !!b && a.accessToken === b.accessToken && a.refreshToken === b.refreshToken;
  const taint = () => {
    mark = { latest: `taint-${++attempts}`, at: clock };
  };
  const store = {
    async load() {
      return stored ? { ...stored } : null;
    },
    async sending(held) {
      if (!same(stored, held)) return { kind: "changed" };
      const attempt = `send-${++attempts}`;
      const before = mark;
      mark = { latest: attempt, at: clock };
      return before ? { kind: "again", attempt, previousAt: before.at ?? null } : { kind: "first", attempt };
    },
    async refusedFirst(held, attempt) {
      if (!same(stored, held) || mark?.latest !== attempt) return false;
      mark = null;
      return true;
    },
    async replaceSpent(spent, next) {
      if (!stored || stored.refreshToken !== spent) return false;
      calls.replaced++;
      stored = next;
      taint();
      return true;
    },
    async taint() {
      calls.taints++;
      if (stored) taint();
    },
    async refresh(rt) {
      calls.refresh.push(rt);
      const override = refreshes[calls.refresh.length - 1];
      const hook = hooks.beforeRefreshAnswer.shift();
      if (hook) await hook();
      if (override instanceof Error) throw override;
      if (override) return { meaning: stravaAnswerMeaning("refresh", override), tokens: override.tokens };
      if (rt !== current) return { meaning: stravaAnswerMeaning("refresh", refreshRefused) };
      return { meaning: "ok", tokens: issue() };
    },
    async swap(was, next, clear) {
      calls.swaps++;
      if (!stored || stored.accessToken !== was.accessToken || stored.refreshToken !== was.refreshToken) {
        calls.lostSwaps++;
        return false;
      }
      stored = next;
      if (clear && mark?.latest === clear) mark = null;
      return true;
    },
  };
  const read = async (token) => {
    calls.read.push(token);
    const a = reads[calls.read.length - 1];
    if (a instanceof Error) throw a;
    return a ?? { status: 200 };
  };
  return {
    store, read, calls, hooks,
    get stored() {
      return stored;
    },
    set stored(t) {
      store_(t);
    },
    get mark() {
      return mark;
    },
    set mark(m) {
      mark = m;
    },
    /** The time sends are marked at (the database's now()). */
    set clock(t) {
      clock = t;
    },
    get now() {
      return clock;
    },
    /** What Strava holds as the current refresh token. */
    get current() {
      return current;
    },
    /** Another refresher (a sync) rotating the tokens, as Strava would. */
    rotateElsewhere() {
      store_(issue());
    },
    /** Strava rotates the token, but the new pair never reaches our store (a lost answer, a failed save, a stopped run). */
    rotateAtStravaOnly() {
      issue();
    },
  };
}

describe("Strava deauthorise: which events count", () => {
  test("an athlete update with authorized false is a deauthorise; activity events are not", () => {
    expect(isDeauthoriseEvent(event())).toBe(true);
    expect(isDeauthoriseEvent(event({ updates: { authorized: false } }))).toBe(true);
    expect(isDeauthoriseEvent(event({ object_type: "activity" }))).toBe(false);
    expect(isDeauthoriseEvent(event({ updates: { title: "x" } }))).toBe(false);
    expect(isDeauthoriseEvent({})).toBe(false);
  });

  test("with our subscription id known, only events carrying it pass, as a number or its digits", () => {
    expect(fromOurSubscription(123456, OURS)).toBe(true);
    expect(fromOurSubscription("123456", OURS)).toBe(true);
    expect(fromOurSubscription(" 123456 ", ` ${OURS} `)).toBe(true);
    expect(fromOurSubscription(999, OURS)).toBe(false);
    expect(fromOurSubscription(1234567, OURS)).toBe(false);
    expect(fromOurSubscription(12345, OURS)).toBe(false);
    expect(fromOurSubscription(undefined, OURS)).toBe(false);
    expect(fromOurSubscription(null, OURS)).toBe(false);
    expect(fromOurSubscription({ id: 123456 }, OURS)).toBe(false);
    expect(fromOurSubscription([123456], OURS)).toBe(false);
    expect(fromOurSubscription(123456.5, OURS)).toBe(false);
    expect(fromOurSubscription("123456abc", OURS)).toBe(false);
    expect(fromOurSubscription(true, OURS)).toBe(false);
  });

  test("a setting that is not a subscription id lets nothing through", () => {
    expect(fromOurSubscription(123456, "abc")).toBe(false);
    expect(fromOurSubscription("abc", "abc")).toBe(false);
  });

  test("without the setting, the subscription step lets every event through to the checks with Strava", () => {
    expect(fromOurSubscription(999, undefined)).toBe(true);
    expect(fromOurSubscription(undefined, "")).toBe(true);
    expect(fromOurSubscription(undefined, "  ")).toBe(true);
  });

  test("the compare looks at every character, whatever the lengths", () => {
    expect(sameText("abc", "abc")).toBe(true);
    expect(sameText("abc", "abd")).toBe(false);
    expect(sameText("abc", "abcd")).toBe(false);
    expect(sameText("", "")).toBe(true);
    expect(sameText("", "a")).toBe(false);
    expect(sameText("a\u0000", "a")).toBe(false);
  });

  test("the health check says whether the setting is the id Strava holds for our app", () => {
    expect(subscriptionHealth(undefined, [{ id: 1 }])).toBe("not_set");
    expect(subscriptionHealth(OURS, null)).toBe("unknown");
    expect(subscriptionHealth(OURS, [{ id: 123456, callback_url: "x" }])).toBe("matches");
    expect(subscriptionHealth(OURS, [{ id: 999 }])).toBe("wrong");
    expect(subscriptionHealth(OURS, [])).toBe("wrong");
    expect(subscriptionHealth("not-a-number", null)).toBe("wrong");
  });
});

describe("Strava deauthorise: the first step, before anything is written", () => {
  const step = (connection, subscriptionId = 123456, ours = OURS) => deauthoriseStep({ subscriptionId, ours, connection });

  test("an event from another subscription does nothing; one for an athlete we do not know does nothing", () => {
    expect(step({ lastError: null }, 999)).toBe("ignore_subscription");
    expect(step(null)).toBe("ignore_unknown");
  });

  test("a forged event with a real member's athlete id is only checked: nothing is removed at this step", () => {
    expect(step({ lastError: null })).toBe("check");
    expect(step({ lastError: "Access was removed or ran out." })).toBe("check");
  });

  test("while any check waits, or just after one passed (the cool-down), more events do nothing", () => {
    for (const m of [DEAUTHORISE_CHECK, DEAUTHORISE_REFUSED, DEAUTHORISE_RECHECK]) expect(step({ lastError: m })).toBe("already_checking");
  });

  test("only a removal Strava has already refused twice is finished by an event", () => {
    expect(step({ lastError: DEAUTHORISED })).toBe("finish");
  });

  test("the marks", () => {
    expect(removalMark(DEAUTHORISED)).toBe(DEAUTHORISED);
    expect(pendingMark(DEAUTHORISED)).toBeNull();
    expect(pendingMark(DEAUTHORISE_REFUSED)).toBe(DEAUTHORISE_REFUSED);
    expect(removalMark("Access was removed or ran out.")).toBeNull();
    expect(removalMark(null)).toBeNull();
  });
});

describe("Strava deauthorise: what Strava's answers mean", () => {
  test("a refused grant, in Strava's own error answer, is revoked, on a read and on a refresh", () => {
    expect(stravaAnswerMeaning("read", refused)).toBe("revoked");
    expect(stravaAnswerMeaning("refresh", refreshRefused)).toBe("revoked");
    expect(stravaAnswerMeaning("refresh", { status: 401, body: { message: "Authorization Error" } })).toBe("revoked");
  });

  test("a bare, empty or HTML 400 or 401 (a proxy, an incident) is never revoked", () => {
    for (const body of [undefined, null, "", "<html>Unauthorized</html>", [], {}, { error: "x" }]) {
      expect(stravaAnswerMeaning("read", { status: 401, body })).toBe("unreachable");
      expect(stravaAnswerMeaning("refresh", { status: 401, body })).toBe("unreachable");
      expect(stravaAnswerMeaning("refresh", { status: 400, body })).toBe("unreachable");
    }
  });

  test("rate limits, server errors and no answer are unreachable, never revoked", () => {
    for (const status of [0, 429, 500, 502, 503]) {
      expect(stravaAnswerMeaning("read", { status, body: refused.body })).toBe("unreachable");
      expect(stravaAnswerMeaning("refresh", { status, body: refreshRefused.body })).toBe("unreachable");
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
    expect(stravaAnswerMeaning("read", { status: 403, body: refused.body })).toBe("unreachable");
    expect(stravaAnswerMeaning("read", { status: 404 })).toBe("unreachable");
    expect(stravaAnswerMeaning("read", { status: 400, body: refused.body })).toBe("unreachable");
    expect(stravaAnswerMeaning("read", { status: 200 })).toBe("ok");
  });
});

describe("Strava tokens: one place for every refresh (liveToken)", () => {
  test("a token still in date is used as it is", async () => {
    const w = world();
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "ok", accessToken: "a1" });
    expect(w.calls.refresh).toEqual([]);
  });

  test("a token that has run out, or whose expiry is unknown, is refreshed and the new pair saved over the old", async () => {
    for (const expiresAt of [NOW - 1, null]) {
      const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt } });
      expect(await liveToken(w.store, NOW)).toEqual({ kind: "ok", accessToken: "a-new-1" });
      expect(w.stored.refreshToken).toBe("r-new-1");
    }
  });

  test("two refreshers at once with the same refresh token: one wins, the other reads the winner's tokens, nothing is lost or refused", async () => {
    const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 } });
    const [x, y] = await Promise.all([liveToken(w.store, NOW), liveToken(w.store, NOW)]);
    expect(x.kind).toBe("ok");
    expect(y.kind).toBe("ok");
    expect(x.accessToken).toBe(y.accessToken);
    expect(w.stored.accessToken).toBe(x.accessToken);
    // The stored refresh token is the one Strava holds as current: the next refresh works.
    w.stored = { ...w.stored, expiresAt: NOW - 1 };
    expect((await liveToken(w.store, NOW)).kind).toBe("ok");
  });

  test("a refresh refused because another refresher rotated the token first re-reads and uses the new one", async () => {
    const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 } });
    // While our refresh is in flight, a sync refreshes with r1 first: Strava then refuses ours.
    w.hooks.beforeRefreshAnswer.push(async () => w.rotateElsewhere());
    const t = await liveToken(w.store, NOW);
    expect(t).toEqual({ kind: "ok", accessToken: "a-new-1" });
    expect(w.calls.refresh).toEqual(["r1"]);
  });

  test("a refresh that worked but lost the save to another refresher keeps theirs, never overwrites it", async () => {
    const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 }, rotate: false });
    w.hooks.beforeRefreshAnswer.push(async () => {
      w.stored = { accessToken: "theirs", refreshToken: "r1", expiresAt: NOW + 3_600_000 };
    });
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "ok", accessToken: "theirs" });
    expect(w.calls.lostSwaps).toBe(1);
    expect(w.stored.accessToken).toBe("theirs");
  });

  test("a refresh refused before the winner has saved its new pair waits, reads again and uses theirs", async () => {
    const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 } });
    // The winner has its new pair from Strava (r1 is now refused) but has not saved it yet when ours is refused.
    let winner;
    w.hooks.beforeRefreshAnswer.push(async () => {
      const keep = w.stored;
      w.rotateElsewhere();
      winner = w.stored;
      w.stored = keep;
    });
    const waits = [];
    w.store.pause = async (ms) => {
      waits.push(ms);
      w.stored = winner;
    };
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "ok", accessToken: "a-new-1" });
    expect(waits).toEqual([REFRESH_SETTLE_MS]);
    expect(w.calls.refresh).toEqual(["r1"]);
  });

  test("a refused refresh that is still unchanged after the wait is revoked", async () => {
    const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 }, refreshes: [refreshRefused] });
    let waited = 0;
    w.store.pause = async () => {
      waited++;
    };
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "revoked" });
    expect(waited).toBe(1);
  });

  test("a refresh refused while the stored tokens are unchanged is revoked", async () => {
    const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 }, refreshes: [refreshRefused] });
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "revoked" });
  });

  test("an access token just refused is refreshed only if it is still the stored one", async () => {
    const w = world();
    expect(await liveToken(w.store, NOW, "a1")).toEqual({ kind: "ok", accessToken: "a-new-1" });
    const v = world();
    expect(await liveToken(v.store, NOW, "some-older-token")).toEqual({ kind: "ok", accessToken: "a1" });
    expect(v.calls.refresh).toEqual([]);
  });

  test("no tokens, or no refresh token to renew with, is no_token; no answer is unreachable", async () => {
    expect(await liveToken(world({ tokens: null }).store, NOW)).toEqual({ kind: "no_token" });
    expect(await liveToken(world({ tokens: { accessToken: "a0", refreshToken: null, expiresAt: NOW - 1 } }).store, NOW)).toEqual({ kind: "no_token" });
    expect(await liveToken(world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 }, refreshes: [{ status: 503 }] }).store, NOW)).toEqual({ kind: "unreachable" });
    expect(await liveToken(world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 }, refreshes: [{ status: 200 }] }).store, NOW)).toEqual({ kind: "unreachable" });
  });

  test("tokens that keep changing under it end as unreachable, never revoked", async () => {
    const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 } });
    for (let i = 0; i < 10; i++) w.hooks.beforeRefreshAnswer.push(async () => {
      w.rotateElsewhere();
      w.stored = { ...w.stored, expiresAt: NOW - 1 };
    });
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "unreachable" });
  });
});

describe("Strava tokens: a refresh token we may have used up ourselves is never read as a revoked grant", () => {
  const expired = { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 };

  test("the token is marked as sent before the refresh goes, and a saved new pair clears the mark", async () => {
    const w = world({ tokens: expired });
    let markedWhileSending = null;
    w.hooks.beforeRefreshAnswer.push(async () => {
      markedWhileSending = w.mark;
    });
    expect((await liveToken(w.store, NOW)).kind).toBe("ok");
    expect(markedWhileSending).not.toBeNull();
    expect(w.mark).toBeNull();
  });

  test("Strava rotated but its answer never reached us (a timeout, a body we cannot read): the mark stays, and every later refusal is refused_unsure", async () => {
    for (const lost of [{ status: 0 }, { status: 200 }, new Error("timeout")]) {
      const w = world({ tokens: expired, refreshes: [lost] });
      w.hooks.beforeRefreshAnswer.push(async () => w.rotateAtStravaOnly());
      const first = await liveToken(w.store, NOW).catch(() => ({ kind: "threw" }));
      expect(["unreachable", "threw"]).toContain(first.kind);
      expect(w.mark).not.toBeNull();
      expect(await liveToken(w.store, NOW)).toEqual({ kind: "refused_unsure" });
      expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("refused_unsure");
      expect(w.mark).not.toBeNull();
    }
  });

  test("Strava rotated and our save of the new pair threw: the mark stays, and the next refusal is refused_unsure", async () => {
    const w = world({ tokens: expired });
    const swap = w.store.swap;
    w.store.swap = async () => {
      throw new Error("database down");
    };
    expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("unreachable");
    expect(w.mark).not.toBeNull();
    w.store.swap = swap;
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "refused_unsure" });
  });

  test("a run that stopped after marking: if Strava never saw the token, a refresh at least 15 minutes later works and clears the mark", async () => {
    const soon = world({ tokens: expired });
    soon.mark = { latest: "stopped-run", at: NOW - 60_000 };
    expect((await liveToken(soon.store, NOW)).kind).toBe("ok");
    expect(soon.mark).not.toBeNull();
    const w = world({ tokens: expired });
    w.mark = { latest: "stopped-run", at: NOW - SEND_SETTLED_MS };
    expect((await liveToken(w.store, NOW)).kind).toBe("ok");
    expect(w.mark).toBeNull();
  });

  test("a run that stopped after Strava rotated the token, before the save: refused_unsure, never revoked", async () => {
    const w = world({ tokens: expired });
    w.mark = { latest: "stopped-run" };
    w.rotateAtStravaOnly();
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "refused_unsure" });
  });

  test("two refreshers at once where the winner at Strava stops before saving: the first sender's refusal is refused_unsure", async () => {
    const w = world({ tokens: expired });
    // While ours is in flight, another refresher marks its own send, wins at Strava, and stops before saving.
    w.hooks.beforeRefreshAnswer.push(async () => {
      expect((await w.store.sending(await w.store.load())).kind).toBe("again");
      w.rotateAtStravaOnly();
    });
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "refused_unsure" });
    expect(w.mark).not.toBeNull();
  });

  test("the second of two refreshers, refused while the first is only slow: waits past the first's timeout and uses its save", async () => {
    const w = world({ tokens: expired });
    expect((await w.store.sending(await w.store.load())).kind).toBe("first");
    // The first sender won at Strava and is slow to save: its pair lands during our longer wait.
    w.rotateAtStravaOnly();
    const winner = { accessToken: "a-new-1", refreshToken: "r-new-1", expiresAt: NOW + 6 * 3_600_000 };
    const waits = [];
    w.store.pause = async (ms) => {
      waits.push(ms);
      if (waits.length === 2) w.stored = winner;
    };
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "ok", accessToken: "a-new-1" });
    expect(waits).toEqual([REFRESH_SETTLE_MS, UNSURE_SETTLE_MS - REFRESH_SETTLE_MS]);
    expect(UNSURE_SETTLE_MS).toBeGreaterThan(STRAVA_CALL_TIMEOUT_MS);
  });

  test("the second of two refreshers, refused after the first stopped without saving: refused_unsure", async () => {
    const w = world({ tokens: expired });
    expect((await w.store.sending(await w.store.load())).kind).toBe("first");
    w.rotateAtStravaOnly();
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "refused_unsure" });
  });

  test("a genuine revoke: the first send of a saved token refused is revoked, and the mark is cleared so the sweep can hear it again", async () => {
    const w = world({ tokens: expired, refreshes: [refreshRefused, refreshRefused] });
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "revoked" });
    expect(w.mark).toBeNull();
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "revoked" });
  });

  test("a genuine revoke while the token is marked (a send of ours outstanding) cannot be told from a lost token: refused_unsure", async () => {
    const w = world({ tokens: expired, refreshes: [refreshRefused] });
    w.mark = { latest: "earlier" };
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "refused_unsure" });
    expect(probeVerdict("refused_unsure", true)).toBe("refused_unsure");
    expect(probeVerdict("refused_unsure", false)).toBe("refused_unsure");
  });

  test("a refusal of an unsure token never removes: the check is cleared and the member asked to reconnect, by the webhook or the sweep", () => {
    for (const mark of [DEAUTHORISE_CHECK, DEAUTHORISE_REFUSED, DEAUTHORISE_RECHECK]) {
      for (const by of ["webhook", "sweep"]) expect(nextStep(mark, "refused_unsure", by)).toEqual({ remove: false, mark: null, waitMs: 0, reconnect: true });
    }
  });

  test("a check makes at most CALLS_PER_CHECK Strava calls, however the tokens change under it", async () => {
    const w = world({ tokens: expired, reads: [refused, refused, refused, refused] });
    for (let i = 0; i < 10; i++) w.hooks.beforeRefreshAnswer.push(async () => {
      w.rotateElsewhere();
      w.stored = { ...w.stored, expiresAt: NOW - 1 };
    });
    expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("unreachable");
    expect(w.calls.refresh.length).toBeLessThanOrEqual(REFRESHES_PER_CALL);
    expect(w.calls.refresh.length + w.calls.read.length).toBeLessThanOrEqual(CALLS_PER_CHECK);
    const v = world({ reads: [refused, refused] });
    await probeStravaAccess(v.store, NOW, v.read);
    expect(v.calls.refresh.length + v.calls.read.length).toBeLessThanOrEqual(CALLS_PER_CHECK);
    expect(CALLS_PER_CHECK).toBe(4);
  });
});

describe("Strava tokens: the mark is clear only if no send of ours can still change the stored token", () => {
  const expired = { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 };

  test("the review's race: a reconnect saves the same refresh token while our refresh of it is in flight, then Strava rotates it", async () => {
    const w = world({ tokens: expired });
    w.hooks.beforeRefreshAnswer.push(async () => {
      // The sign-in return: a new access token with the refresh token Strava already held. The mark is left alone.
      w.stored = { accessToken: "a-reconnect", refreshToken: "r1", expiresAt: NOW + 6 * 3_600_000 };
    });
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "ok", accessToken: "a-new-1" });
    // The working pair is kept, not thrown away: the stored refresh token is the one Strava holds.
    expect(w.calls.lostSwaps).toBe(1);
    expect(w.calls.replaced).toBe(1);
    expect(w.stored.refreshToken).toBe(w.current);
    expect(w.mark).not.toBeNull();
    // A refresh within 15 minutes of that mark works but keeps it, rotated or not.
    w.stored = { ...w.stored, expiresAt: NOW - 1 };
    expect((await liveToken(w.store, NOW + 60_000)).kind).toBe("ok");
    expect(w.mark).not.toBeNull();
    // Hours later the access token runs out again: the refresh works and clears the mark. Nothing is ever refused.
    const later = NOW + 6 * 3_600_000;
    w.clock = later;
    w.stored = { ...w.stored, expiresAt: later - 1 };
    expect((await liveToken(w.store, later)).kind).toBe("ok");
    expect(w.mark).toBeNull();
  });

  test("the same race where the pair could not be kept: the stored row is marked, so later refusals are only unsure", async () => {
    const w = world({ tokens: expired });
    w.hooks.beforeRefreshAnswer.push(async () => {
      // A reconnect that saved a different refresh token: ours cannot replace it, so the row is marked.
      w.stored = { accessToken: "a-reconnect", refreshToken: "r-reconnect", expiresAt: NOW - 1 };
      w.mark = null;
    });
    const t = await liveToken(w.store, NOW);
    expect(w.calls.taints).toBe(1);
    expect(t.kind).not.toBe("revoked");
    expect(w.mark).not.toBeNull();
    // Strava no longer takes the reconnect's token (we rotated the grant): refused, but never revoked.
    const v = await liveToken(w.store, NOW);
    expect(v.kind).not.toBe("revoked");
  });

  test("two refreshers at once, the first answered with the same token, the second rotating it: the second's pair is kept", async () => {
    const w = world({ tokens: expired, rotate: (n) => n > 1 });
    const [x, y] = await Promise.all([liveToken(w.store, NOW), liveToken(w.store, NOW)]);
    expect(x.kind).toBe("ok");
    expect(y.kind).toBe("ok");
    expect(w.stored.refreshToken).toBe(w.current);
    expect(w.mark).not.toBeNull();
    w.stored = { ...w.stored, expiresAt: NOW - 1 };
    expect((await liveToken(w.store, NOW)).kind).toBe("ok");
  });

  test("a working refresh that kept the same token clears the mark only if no earlier send of ours can still be outstanding", async () => {
    // The first send: clear.
    const a = world({ tokens: expired, rotate: false });
    expect((await liveToken(a.store, NOW)).kind).toBe("ok");
    expect(a.mark).toBeNull();
    // An earlier send a minute ago: kept.
    const b = world({ tokens: expired, rotate: false });
    b.mark = { latest: "earlier", at: NOW - 60_000 };
    expect((await liveToken(b.store, NOW)).kind).toBe("ok");
    expect(b.mark).not.toBeNull();
    // An earlier send of unknown time (the migration's mark): kept.
    const c = world({ tokens: expired, rotate: false });
    c.mark = { latest: "migration" };
    expect((await liveToken(c.store, NOW)).kind).toBe("ok");
    expect(c.mark).not.toBeNull();
    // An earlier send long settled: clear.
    const d = world({ tokens: expired, rotate: false });
    d.mark = { latest: "earlier", at: NOW - SEND_SETTLED_MS };
    expect((await liveToken(d.store, NOW)).kind).toBe("ok");
    expect(d.mark).toBeNull();
  });

  test("the migration's mark goes at the second same-token refresh at least SEND_SETTLED_MS after the first", async () => {
    const w = world({ tokens: expired, rotate: false });
    w.mark = { latest: "migration" };
    expect((await liveToken(w.store, NOW)).kind).toBe("ok");
    expect(w.mark).not.toBeNull();
    const later = NOW + 6 * 3_600_000;
    w.clock = later;
    w.stored = { ...w.stored, expiresAt: later - 1 };
    expect((await liveToken(w.store, later)).kind).toBe("ok");
    expect(w.mark).toBeNull();
  });

  test("a saved pair never clears a mark another send of ours made after it", async () => {
    const w = world({ tokens: expired });
    w.hooks.beforeRefreshAnswer.push(async () => {
      expect((await w.store.sending(await w.store.load())).kind).toBe("again");
    });
    expect((await liveToken(w.store, NOW)).kind).toBe("ok");
    expect(w.mark).not.toBeNull();
  });

  test("the rule for clearing, on its own", () => {
    const first = { kind: "first", attempt: "a" };
    const recent = { kind: "again", attempt: "a", previousAt: NOW - 1_000 };
    const unknown = { kind: "again", attempt: "a", previousAt: null };
    const settled = { kind: "again", attempt: "a", previousAt: NOW - SEND_SETTLED_MS };
    expect(sendSettled(first, NOW)).toBe(true);
    expect(sendSettled(recent, NOW)).toBe(false);
    expect(sendSettled(unknown, NOW)).toBe(false);
    expect(sendSettled(settled, NOW)).toBe(true);
    // mayClear is exactly sendSettled: whether the token rotated is not an argument any more.
    for (const s of [first, recent, unknown, settled]) expect(mayClear(s, NOW)).toBe(sendSettled(s, NOW));
    expect(mayClear.length).toBe(2);
    expect(SEND_SETTLED_MS).toBeGreaterThanOrEqual(CLAIM_LEASE_MS);
    // Every call that can change the token ends long before the window does.
    expect(SEND_SETTLED_MS).toBeGreaterThan(100 * STRAVA_CALL_TIMEOUT_MS);
  });

  // Every combination: first send or not, rotated or not, how old the latest earlier mark is, and what kind it was.
  // A working refresh clears the mark if and only if it was the first send since the last clear, or the latest earlier
  // mark (of any kind) is at least SEND_SETTLED_MS old.
  const kinds = {
    "a refresh's send that never reached Strava": async (w) => void (await w.store.sending(await w.store.load())),
    "the sign-in return's mark before its code exchange": async (w) => {
      w.mark = { latest: "exchange", at: w.now };
    },
    "a sign-in's saved tokens": async (w) => {
      w.stored = { accessToken: "a-signin", refreshToken: w.current, expiresAt: NOW - 1 };
      w.mark = { latest: "signin", at: w.now };
    },
    "taint": async (w) => w.store.taint(),
    "replaceSpent": async (w) => void (await w.store.replaceSpent(w.stored.refreshToken, { ...w.stored })),
  };
  const ages = [1_000, SEND_SETTLED_MS - 1_000, SEND_SETTLED_MS, 6 * 3_600_000];
  for (const rotate of [true, false]) {
    test(`first send since the last clear (${rotate ? "rotated" : "same token"}): clears`, async () => {
      const w = world({ tokens: expired, rotate });
      expect((await liveToken(w.store, NOW)).kind).toBe("ok");
      expect(w.mark).toBeNull();
    });
    test(`the migration's mark of unknown time (${rotate ? "rotated" : "same token"}): kept`, async () => {
      const w = world({ tokens: expired, rotate });
      w.mark = { latest: "migration" };
      expect((await liveToken(w.store, NOW)).kind).toBe("ok");
      expect(w.mark).not.toBeNull();
    });
    for (const [kind, make] of Object.entries(kinds)) {
      for (const age of ages) {
        const clears = age >= SEND_SETTLED_MS;
        test(`after ${kind}, ${age / 1000} s earlier (${rotate ? "rotated" : "same token"}): ${clears ? "clears" : "kept"}`, async () => {
          const w = world({ tokens: expired, rotate });
          w.clock = NOW - age;
          await make(w);
          expect(w.mark).not.toBeNull();
          w.clock = NOW;
          expect((await liveToken(w.store, NOW)).kind).toBe("ok");
          if (clears) expect(w.mark).toBeNull();
          else expect(w.mark).not.toBeNull();
        });
      }
    }
  }

  test("the fifth review's race: a refresh that starts during the code exchange never clears the exchange's mark", async () => {
    const w = world({ tokens: expired });
    // The sign-in return marks before it sends the code; the exchange is still on its way.
    w.mark = { latest: "exchange", at: NOW };
    // A refresh of ours starts a second later, is answered first, and rotates the token: saved, but the mark stays.
    expect((await liveToken(w.store, NOW + 1_000)).kind).toBe("ok");
    expect(w.stored.refreshToken).toBe(w.current);
    expect(w.mark).not.toBeNull();
    // The exchange then ends the new token, and the sign-in return fails: the dead token is still marked, so its
    // refusal is only unsure.
    w.rotateAtStravaOnly();
    w.stored = { ...w.stored, expiresAt: NOW - 1 };
    expect(await liveToken(w.store, NOW + 2_000)).toEqual({ kind: "refused_unsure" });
  });

  test("a reconnect or any other write never clears the mark, so a later refusal of the same dead token is only unsure", async () => {
    const w = world({ tokens: expired, refreshes: [refreshRefused] });
    w.mark = { latest: "ours", at: NOW };
    w.stored = { ...expired, accessToken: "a-reconnect" };
    expect(w.mark).not.toBeNull();
    expect(await liveToken(w.store, NOW)).toEqual({ kind: "refused_unsure" });
  });
});

describe("Strava deauthorise: asking Strava (probeStravaAccess)", () => {
  test("forged event: the member's token still works", async () => {
    const w = world();
    expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("works");
    expect(w.calls.refresh).toEqual([]);
  });

  test("real event: the token is refused and so is its refresh", async () => {
    const w = world({ reads: [refused], refreshes: [refreshRefused] });
    expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("revoked");
  });

  test("a token that simply expired is refreshed first, kept, and then decides: still works", async () => {
    const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 } });
    expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("works");
    expect(w.calls.read).toEqual(["a-new-1"]);
    expect(w.stored.accessToken).toBe("a-new-1");
  });

  test("the review's race: the check refreshes while a sync rotates the token first; the check re-reads and the access works", async () => {
    const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 } });
    w.hooks.beforeRefreshAnswer.push(async () => w.rotateElsewhere());
    expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("works");
  });

  test("two checks at once on an expired token whose refresh rotates: neither says revoked", async () => {
    const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 } });
    const results = await Promise.all([probeStravaAccess(w.store, NOW, w.read), probeStravaAccess(w.store, NOW, w.read)]);
    expect(results).toEqual(["works", "works"]);
  });

  test("a token refused before its expiry is refreshed once and tried again: works if the new one does", async () => {
    const w = world({ reads: [refused, { status: 200 }] });
    expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("works");
    expect(w.calls.read).toEqual(["a1", "a-new-1"]);
  });

  test("a read refused while someone else stored a newer token uses theirs instead of refreshing", async () => {
    const w = world({ reads: [refused, { status: 200 }] });
    const read = async (token) => {
      const a = await w.read(token);
      if (token === "a1") w.stored = { accessToken: "theirs", refreshToken: "r1", expiresAt: NOW + 3_600_000 };
      return a;
    };
    expect(await probeStravaAccess(w.store, NOW, read)).toBe("works");
    expect(w.calls.refresh).toEqual([]);
  });

  test("a fresh token refused even after a working refresh is revoked, only while it is still the stored one", async () => {
    const w = world({ reads: [refused, refused] });
    expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("revoked");
    const v = world({ reads: [refused, refused] });
    const read = async (token) => {
      const a = await v.read(token);
      if (v.calls.read.length === 2) v.stored = { accessToken: "reconnected", refreshToken: "rx", expiresAt: NOW + 3_600_000 };
      return a;
    };
    expect(await probeStravaAccess(v.store, NOW, read)).toBe("unreachable");
  });

  test("Strava rate-limited, down, our settings refused, or a bare 401: unreachable, never revoked", async () => {
    const cases = [
      world({ reads: [{ status: 429 }] }),
      world({ reads: [{ status: 503 }] }),
      world({ reads: [new Error("network")] }),
      world({ reads: [{ status: 401 }] }),
      world({ reads: [refused], refreshes: [{ status: 503 }] }),
      world({ reads: [refused], refreshes: [ourSettingsWrong] }),
      world({ reads: [refused], refreshes: [{ status: 401, body: undefined }] }),
      world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 }, refreshes: [{ status: 429 }] }),
      world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 }, refreshes: [new Error("timeout")] }),
    ];
    for (const w of cases) expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("unreachable");
  });

  test("a refresh whose tokens cannot be kept is unreachable: nothing is removed on our own failure", async () => {
    const w = world({ tokens: { accessToken: "a0", refreshToken: "r1", expiresAt: NOW - 1 } });
    w.store.swap = async () => {
      throw new Error("database down");
    };
    expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("unreachable");
  });

  test("no tokens held is no_token, never revoked by itself", async () => {
    const w = world({ tokens: null });
    expect(await probeStravaAccess(w.store, NOW, w.read)).toBe("no_token");
  });
});

describe("Strava deauthorise: when data goes (two refusals, the second from the sweep)", () => {
  test("what a check says: no tokens on a connected connection (a sign-in under way) settles nothing", () => {
    expect(probeVerdict("works", true)).toBe("works");
    expect(probeVerdict("revoked", true)).toBe("refused");
    expect(probeVerdict("no_token", true)).toBe("unsure");
    expect(probeVerdict("no_token", false)).toBe("refused");
    expect(probeVerdict("unreachable", false)).toBe("unsure");
  });

  test("the webhook never removes anything, whatever Strava says", () => {
    for (const mark of [DEAUTHORISE_CHECK, DEAUTHORISE_REFUSED, DEAUTHORISE_RECHECK]) {
      for (const v of ["refused", "works", "unsure"]) expect(nextStep(mark, v, "webhook").remove).toBe(false);
    }
  });

  test("a first refusal only marks, and the sweep may look again no sooner than ten minutes later", () => {
    expect(nextStep(DEAUTHORISE_CHECK, "refused", "webhook")).toEqual({ remove: false, mark: DEAUTHORISE_REFUSED, waitMs: REFUSAL_GAP_MS });
    expect(nextStep(DEAUTHORISE_CHECK, "refused", "sweep")).toEqual({ remove: false, mark: DEAUTHORISE_REFUSED, waitMs: REFUSAL_GAP_MS });
    expect(nextStep(DEAUTHORISE_RECHECK, "refused", "sweep")).toEqual({ remove: false, mark: DEAUTHORISE_REFUSED, waitMs: REFUSAL_GAP_MS });
    expect(REFUSAL_GAP_MS).toBeGreaterThanOrEqual(10 * 60_000);
  });

  test("only the sweep's refusal of a mark already refused removes", () => {
    expect(nextStep(DEAUTHORISE_REFUSED, "refused", "sweep")).toEqual({ remove: true });
  });

  test("a passing check is looked at once more by the sweep before the mark is cleared", () => {
    expect(nextStep(DEAUTHORISE_CHECK, "works", "webhook")).toEqual({ remove: false, mark: DEAUTHORISE_RECHECK, waitMs: RECHECK_AFTER_MS });
    expect(nextStep(DEAUTHORISE_REFUSED, "works", "sweep")).toEqual({ remove: false, mark: DEAUTHORISE_RECHECK, waitMs: RECHECK_AFTER_MS });
    expect(nextStep(DEAUTHORISE_RECHECK, "works", "sweep")).toEqual({ remove: false, mark: null, waitMs: 0 });
  });

  test("an answer that settles nothing keeps the mark as it is, for later", () => {
    for (const mark of [DEAUTHORISE_CHECK, DEAUTHORISE_REFUSED, DEAUTHORISE_RECHECK]) {
      expect(nextStep(mark, "unsure", "sweep")).toEqual({ remove: false, mark, waitMs: RETRY_AFTER_MS });
    }
  });

  test("the whole life of a genuine deauthorise: event refused, sweep too early does nothing, sweep after the gap removes", () => {
    let mark = DEAUTHORISE_CHECK;
    let s = nextStep(mark, "refused", "webhook");
    mark = s.mark;
    const after = NOW + s.waitMs;
    expect(sweepStep({ lastError: mark, after }, NOW + REFUSAL_GAP_MS - 1)).toBeNull();
    expect(sweepStep({ lastError: mark, after }, NOW + REFUSAL_GAP_MS)).toBe("check");
    expect(nextStep(mark, "refused", "sweep")).toEqual({ remove: true });
  });

  test("a forged event while Strava has an incident refusing everyone needs it to last past the gap, and then still meets the brake", () => {
    expect(nextStep(DEAUTHORISE_CHECK, "refused", "webhook").remove).toBe(false);
    expect(REMOVALS_PER_HOUR).toBeGreaterThan(0);
    expect(REMOVALS_PER_HOUR).toBeLessThanOrEqual(5);
    expect(BRAKE_HOLD_MS).toBeGreaterThanOrEqual(12 * 3_600_000);
  });
});

describe("Strava deauthorise: a sync never erases a removal mark (statusPatch)", () => {
  const ok = { status: "connected", last_synced_at: "2027-01-16T09:00:00Z", last_error: null };

  test("a confirmed removal is never touched by a sync", () => {
    expect(statusPatch(DEAUTHORISED, ok)).toBeNull();
    expect(statusPatch(DEAUTHORISED, { status: "needs_reconnect", last_error: "Access was removed or ran out." })).toBeNull();
  });

  test("a pending mark is kept; the rest of the change is written", () => {
    for (const m of [DEAUTHORISE_CHECK, DEAUTHORISE_REFUSED, DEAUTHORISE_RECHECK]) {
      expect(statusPatch(m, ok)).toEqual({ status: "connected", last_synced_at: ok.last_synced_at });
      expect(statusPatch(m, { status: "needs_reconnect", last_error: "x" })).toEqual({ status: "needs_reconnect" });
      expect(statusPatch(m, { last_error: "x" })).toBeNull();
    }
  });

  test("with no mark, the change is written as it is", () => {
    expect(statusPatch(null, ok)).toEqual(ok);
    expect(statusPatch("Strava /athlete/activities: 500", ok)).toEqual(ok);
  });
});

describe("Strava deauthorise: the hourly sweep", () => {
  test("finishes confirmed removals and checks pending marks once their wait is over (no time: due)", () => {
    expect(sweepStep({ lastError: DEAUTHORISED, after: NOW }, NOW)).toBe("finish");
    expect(sweepStep({ lastError: DEAUTHORISED, after: null }, NOW)).toBe("finish");
    for (const m of [DEAUTHORISE_CHECK, DEAUTHORISE_REFUSED, DEAUTHORISE_RECHECK]) {
      expect(sweepStep({ lastError: m, after: NOW - 1 }, NOW)).toBe("check");
      expect(sweepStep({ lastError: m, after: NOW + 1 }, NOW)).toBeNull();
    }
  });

  test("never acts on a connection with no mark (one the member has reconnected)", () => {
    expect(sweepStep({ lastError: null, after: null }, NOW)).toBeNull();
    expect(sweepStep({ lastError: "Access was removed or ran out.", after: 0 }, NOW)).toBeNull();
  });

  test("is bounded per run, and a claim runs out well within an hour", () => {
    expect(SWEEP_BATCH).toBeGreaterThan(0);
    expect(SWEEP_BATCH).toBeLessThanOrEqual(50);
    expect(CLAIM_LEASE_MS).toBeLessThan(60 * 60_000);
  });
});

describe("Strava deauthorise: limits on checks, and who counts", () => {
  test("checks an hour are few, and the webhook's share is smaller than the sweep's, so forged events cannot starve it", () => {
    expect(CHECKS_PER_HOUR.webhook).toBeLessThan(CHECKS_PER_HOUR.sweep);
    // At most CALLS_PER_CHECK Strava calls a check: 576 a day at most.
    expect((CHECKS_PER_HOUR.webhook + CHECKS_PER_HOUR.sweep) * 24 * CALLS_PER_CHECK).toBe(576);
  });

  test("forged events stay under Strava's default limits for everything but uploads: 100 every 15 minutes, 1,000 a day", () => {
    // Checks 24 an hour; live activity reads 15 an hour, 80 a day; catch-up 10 an hour, 40 a day; 3 calls each at most.
    expect(limitsWorstCase()).toEqual({ hour: 99, day: 936 });
    // Even all in one quarter of an hour, an hour's worth stays under 100.
    expect(limitsWorstCase().hour).toBeLessThan(100);
    expect(limitsWorstCase().day).toBeLessThan(1000);
  });

  test("activity reads: a member's own handful an hour is never limited, and there is far more room across members", () => {
    expect(ACTIVITY.perMemberHour).toBeGreaterThanOrEqual(6);
    expect(ACTIVITY.hour).toBeGreaterThan(ACTIVITY.perMemberHour * 2);
    expect(ACTIVITY.day).toBeGreaterThanOrEqual(ACTIVITY.hour * 4);
    expect(CATCH_UP.perMemberRun).toBeLessThan(CATCH_UP.hour);
    expect(MISSED_PER_MEMBER).toBeGreaterThanOrEqual(CATCH_UP.day / CATCH_UP.perMemberRun);
  });

  test("a queued activity: read or gone at Strava leaves the queue; no answer is tried again, then dropped; a lost grant waits", () => {
    expect(catchUpAfter("read", 0)).toBe("done");
    expect(catchUpAfter("missing", 3)).toBe("done");
    expect(catchUpAfter("lost", 4)).toBe("wait");
    expect(catchUpAfter("unreachable", 0)).toBe("later");
    expect(catchUpAfter("unreachable", CATCH_UP_TRIES - 2)).toBe("later");
    expect(catchUpAfter("unreachable", CATCH_UP_TRIES - 1)).toBe("drop");
  });

  test("the sweep stops starting work well inside pg_net's 120 s, even if its last check or catch-up read takes the worst time", () => {
    // Every Strava call has the timeout (a source pin in strava-disconnect.test.mjs), so each step is bounded.
    const worstCheck = CALLS_PER_CHECK * STRAVA_CALL_TIMEOUT_MS + 2 * UNSURE_SETTLE_MS;
    // A catch-up read: the access token (up to REFRESHES_PER_CALL refreshes and their settle waits), then one read.
    const worstRead = (REFRESHES_PER_CALL + 1) * STRAVA_CALL_TIMEOUT_MS + 2 * UNSURE_SETTLE_MS;
    expect(STRAVA_CALL_TIMEOUT_MS).toBe(8_000);
    expect(SWEEP_TIME_MS + worstCheck).toBeLessThan(120_000);
    expect(SWEEP_TIME_MS + worstRead).toBeLessThan(120_000);
  });

  test("the sweep takes second refusals before first checks and rechecks, so a flood of forged marks cannot hold them up", () => {
    expect(SWEEP_ORDER).toEqual([DEAUTHORISED, DEAUTHORISE_REFUSED, DEAUTHORISE_CHECK, DEAUTHORISE_RECHECK]);
  });

  test("real members share one pool; test accounts on the fake Strava count only in a pool a test names, or in none", () => {
    expect(budgetPool({ testAccount: false, fakeToken: false, testPool: undefined })).toBe("live");
    expect(budgetPool({ testAccount: false, fakeToken: true, testPool: "x" })).toBe("live");
    expect(budgetPool({ testAccount: true, fakeToken: false, testPool: "x" })).toBe("live");
    expect(budgetPool({ testAccount: true, fakeToken: true, testPool: undefined })).toBeNull();
    expect(budgetPool({ testAccount: true, fakeToken: true, testPool: "run-1" })).toBe("test:run-1");
    expect(budgetPool({ testAccount: true, fakeToken: true, testPool: "Live; drop" })).toBeNull();
  });

  test("every webhook answer takes the same time, inside Strava's two seconds", () => {
    expect(WEBHOOK_ANSWER_MS).toBeGreaterThan(0);
    expect(WEBHOOK_ANSWER_MS).toBeLessThanOrEqual(1000);
  });
});
