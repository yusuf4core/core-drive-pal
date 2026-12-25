// When Strava tells us a member removed 4Core (its deauthorise webhook event), and how that removal is carried out.
// Pure: the connections edge function does the reading and writing, these rules decide.
//
// Strava's webhook POST carries no signature, and a member's Strava athlete id is public. So an event on its own
// proves nothing: anyone could post one. The guiding rule: when in doubt, do not delete; look again later. Deleting a
// healthy member's history is the worst outcome; removing a deauthorised member's data some hours late is acceptable.
//
// 1. If we know our subscription id (STRAVA_SUBSCRIPTION_ID), an event from any other subscription, or with none, is
//    dropped before anything is read.
// 2. An event for an athlete we do not know is ignored.
// 3. Otherwise the event claims the connection (a mark that only one run can write) and asks Strava once, with the
//    member's stored token. The event itself never removes anything.
// 4. Data is removed only after Strava has refused the member's grant twice, at least REFUSAL_GAP_MS apart, the second
//    time asked by the hourly sweep with freshly read tokens, and only while the removal brake allows it.
// 5. A check that passes is looked at once more by the sweep before the mark is cleared, and while it waits more events
//    for that member do nothing (the cool-down).
// 6. A refusal counts only if we cannot have used the refresh token up ourselves. A call of ours (a refresh, or a
//    sign-in's code exchange) may make Strava stop accepting the stored refresh token; if its answer never reaches us,
//    or our save of it fails, or the run stops first, the stored token is dead at Strava exactly as a revoked grant's
//    is. The invariant: the stored refresh token is unmarked only if every call of ours that could change whether
//    Strava accepts it has finished with its answer read and acted on. So every such call marks the token row first
//    (refresh_unsure_at, a fresh refresh_attempt, and refresh_sent_at, the time), and nothing is sent if the mark cannot
//    be written. Only two writes clear it, each only while its own send is still the latest mark: a saved new pair, and
//    Strava's refusal of a first send, and the saved pair only if its send was the first since the mark was last
//    cleared or the latest earlier mark is at least 15 minutes old (mayClear). Nothing else clears it: not a sign-in,
//    not a database trigger. The other calls to Strava (reads with an access token, the app's webhook subscription)
//    cannot change it, and the deauthorise on a member's disconnect ends their grant on purpose, on a path that deletes
//    the data, tokens and connection. A refusal while it is marked is "refused_unsure": never a removal; the member is
//    asked to reconnect, and the sweep stops asking.
//
// The connection carries the state in last_error, and deauthorise_after says from when the sweep may look at it.

/** Strava has refused twice: the removal is under way, and is finished by any later run. */
export const DEAUTHORISED = "deauthorised";
/** A deauthorise event arrived and claimed the connection; Strava has not refused yet. Nothing is removed. */
export const DEAUTHORISE_CHECK = "deauthorise_check";
/** Strava refused once. Nothing is removed until the sweep, at least REFUSAL_GAP_MS later, hears the same. */
export const DEAUTHORISE_REFUSED = "deauthorise_refused";
/** Strava accepted the token. The sweep asks once more later, then clears the mark. Events meanwhile do nothing. */
export const DEAUTHORISE_RECHECK = "deauthorise_recheck";

/** Marks that wait for Strava: nothing is removed while one of these is on the connection. */
export type PendingMark = typeof DEAUTHORISE_CHECK | typeof DEAUTHORISE_REFUSED | typeof DEAUTHORISE_RECHECK;
export type RemovalMark = typeof DEAUTHORISED | PendingMark;

export const PENDING_MARKS: readonly PendingMark[] = [DEAUTHORISE_CHECK, DEAUTHORISE_REFUSED, DEAUTHORISE_RECHECK];
export const REMOVAL_MARKS: readonly RemovalMark[] = [DEAUTHORISED, ...PENDING_MARKS];

export const removalMark = (lastError: string | null | undefined): RemovalMark | null =>
  (REMOVAL_MARKS as readonly string[]).includes(lastError ?? "") ? (lastError as RemovalMark) : null;

export const pendingMark = (lastError: string | null | undefined): PendingMark | null =>
  (PENDING_MARKS as readonly string[]).includes(lastError ?? "") ? (lastError as PendingMark) : null;

/**
 * The order the sweep takes due marks in: confirmed removals, then second refusals (a forged event on a healthy member
 * never reaches DEAUTHORISE_REFUSED, so a flood of them cannot hold these up), then first checks, then rechecks.
 */
export const SWEEP_ORDER: readonly RemovalMark[] = [DEAUTHORISED, DEAUTHORISE_REFUSED, DEAUTHORISE_CHECK, DEAUTHORISE_RECHECK];

// ---------------------------------------------------------------- Timings and limits

/** How long a run holds a claim on a connection while it asks Strava. A stopped run's claim runs out after this. */
export const CLAIM_LEASE_MS = 15 * 60_000;
/** The least time between the two refusals that remove a member's data. */
export const REFUSAL_GAP_MS = 10 * 60_000;
/** After a check passes: when the sweep looks once more, and how long further events for that member do nothing. */
export const RECHECK_AFTER_MS = 60 * 60_000;
/** After an answer that settles nothing (Strava down, rate-limited, an answer we cannot read): look again after this. */
export const RETRY_AFTER_MS = 10 * 60_000;
/** A removal the brake held back is tried again no sooner than this. */
export const BRAKE_RETRY_MS = 60 * 60_000;

/**
 * Checks with Strava an hour, across all members. A check makes at most CALLS_PER_CHECK Strava calls (usually one or
 * two). Webhook events may use only their own share, so forged events cannot take the sweep's: genuine checks still
 * move at the sweep's pace. 6 checks an hour is at most 24 calls an hour, 576 a day.
 */
export const CHECKS_PER_HOUR = { webhook: 2, sweep: 4 } as const;
/** Refreshes one liveToken call may make (a check shares one allowance across its two calls). */
export const REFRESHES_PER_CALL = 2;
/** Strava calls one check can make at most: REFRESHES_PER_CALL refreshes and two reads. */
export const CALLS_PER_CHECK = REFRESHES_PER_CALL + 2;
/**
 * Activity events (create or update). Anyone can post one, so each read from Strava is counted, and an event past a
 * limit reads nothing and is queued instead (strava_missed_activities), to be read later by the hourly sweep
 * (CATCH_UP). An event for an athlete with no connected connection here reads nothing and counts nothing. Each read is
 * at most 1 read call and REFRESHES_PER_CALL refreshes.
 *
 * Strava's published default limits for an app are 200 calls every 15 minutes and 2,000 a day overall, of which 100
 * every 15 minutes and 1,000 a day for everything but uploads (token refreshes included, by its wording). These limits
 * keep every call that forged events can cause, at the worst, under the second pair (limitsWorstCase), leaving the rest
 * for members' own syncs. Genuine load is far below them: a new Strava app is allowed 1 athlete, 10 once upgraded, so
 * raise these when Strava raises the app's limits.
 */
export const ACTIVITY = {
  /** Reads an hour for one member's connection: a genuine athlete uploads or edits a handful of activities an hour. */
  perMemberHour: 6,
  /** Reads an hour, across all members. */
  hour: 15,
  /** Reads a day (any 24 hours), across all members. */
  day: 80,
} as const;
/** Queued activities the sweep reads, across all members: an hour, a day, and per member in one sweep. */
export const CATCH_UP = { hour: 10, day: 40, perMemberRun: 3 } as const;
/** Activities queued for one member at most (one row per activity, so repeats of one id take no more room). */
export const MISSED_PER_MEMBER = 30;
/** A queued activity Strava could not answer for (down, rate-limited) is tried this many times, then dropped. */
export const CATCH_UP_TRIES = 5;

/**
 * What a queued activity becomes after one try by the sweep: "done" (read and written, or gone at Strava: removed from
 * the queue), "later" (no answer: kept, tried again next hour, dropped after CATCH_UP_TRIES), or "wait" (the member must
 * reconnect first: kept, untried).
 */
export function catchUpAfter(result: "read" | "missing" | "unreachable" | "lost", tries: number): "done" | "later" | "drop" | "wait" {
  if (result === "read" || result === "missing") return "done";
  if (result === "lost") return "wait";
  return tries + 1 >= CATCH_UP_TRIES ? "drop" : "later";
}

/** Strava calls forged events can cause at the worst, an hour and a day: checks, live activity reads and catch-up. */
export function limitsWorstCase(): { hour: number; day: number } {
  const perRead = 1 + REFRESHES_PER_CALL;
  const checksHour = (CHECKS_PER_HOUR.webhook + CHECKS_PER_HOUR.sweep) * CALLS_PER_CHECK;
  return {
    hour: checksHour + (ACTIVITY.hour + CATCH_UP.hour) * perRead,
    day: checksHour * 24 + (ACTIVITY.day + CATCH_UP.day) * perRead,
  };
}
/**
 * The removal brake: confirmed removals in any hour. Strava is open to allowlisted testers only, so more than this in
 * one hour is far more likely to be Strava (or our settings) refusing everyone than members leaving.
 */
export const REMOVALS_PER_HOUR = 3;
/** Once tripped, the brake holds every removal for this long, marks kept, so a person can look first. */
export const BRAKE_HOLD_MS = 24 * 3_600_000;

/** The hourly sweep: at most this many connections a run (in SWEEP_ORDER, then the one waiting longest first). */
export const SWEEP_BATCH = 25;
/**
 * The sweep starts no new check or catch-up read after this long, leaving the rest for the next hour, so a slow run
 * (each check can take about 50 s at the worst) ends well inside pg_net's 120 s and the edge function's time limit.
 * A run stopped anyway is safe: the claim's lease and the token's refresh mark both hold.
 */
export const SWEEP_TIME_MS = 45_000;
/** Every call to Strava (token, reads, deauthorise, subscriptions) gives up after this long with no answer. */
export const STRAVA_CALL_TIMEOUT_MS = 8_000;
/** Every webhook POST is answered no sooner than this, dropped or accepted, so the timing tells nothing. */
export const WEBHOOK_ANSWER_MS = 1_000;

// ---------------------------------------------------------------- The event

export type StravaEventShape = { object_type?: unknown; updates?: unknown; subscription_id?: unknown };

/** Strava's event for an athlete who removed 4Core. */
export function isDeauthoriseEvent(e: StravaEventShape): boolean {
  const updates = e.updates as Record<string, unknown> | undefined;
  return e.object_type === "athlete" && !!updates && (updates["authorized"] === "false" || updates["authorized"] === false);
}

/** Compares two strings in time that depends only on the longer one's length, never on where they differ. */
export function sameText(a: string, b: string): boolean {
  const n = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

const SUBSCRIPTION_ID = /^\d{1,20}$/;

/** A subscription id as Strava sends it (a whole number, or its digits as text), or null for anything else. */
export function subscriptionText(id: unknown): string | null {
  if (typeof id === "number") return Number.isSafeInteger(id) && id >= 0 ? String(id) : null;
  if (typeof id === "string") return SUBSCRIPTION_ID.test(id.trim()) ? id.trim() : null;
  return null;
}

/**
 * Whether an event comes from our own subscription. Without our id (the setting is not there yet) every event passes
 * this step, and only the checks with Strava protect the data. A setting that is not a subscription id lets nothing
 * through (the health check reports it).
 */
export function fromOurSubscription(eventSubscriptionId: unknown, ours: string | null | undefined): boolean {
  const mine = (ours ?? "").trim();
  if (!mine) return true;
  const theirs = subscriptionText(eventSubscriptionId);
  return SUBSCRIPTION_ID.test(mine) && theirs !== null && sameText(theirs, mine);
}

/** Whether the configured id is the one Strava holds for our app. `atStrava` is null when Strava could not be asked. */
export function subscriptionHealth(ours: string | null | undefined, atStrava: unknown[] | null): "not_set" | "unknown" | "matches" | "wrong" {
  const mine = (ours ?? "").trim();
  if (!mine) return "not_set";
  if (!SUBSCRIPTION_ID.test(mine)) return "wrong";
  if (!atStrava) return "unknown";
  return atStrava.some((s) => fromOurSubscription((s as { id?: unknown } | null)?.id, mine)) ? "matches" : "wrong";
}

export type DeauthoriseStep =
  /** From another subscription: do nothing. */
  | "ignore_subscription"
  /** No connection for that athlete (never connected, or already removed): do nothing. */
  | "ignore_unknown"
  /** Strava has already refused twice: finish the removal (safe to run again). */
  | "finish"
  /** A check is already waiting, or one passed a short while ago: do nothing (the sweep looks again). */
  | "already_checking"
  /** Claim the connection (DEAUTHORISE_CHECK), and ask Strava only if this run's claim was the one written. */
  | "check";

/** What a deauthorise event does, before anything is written. */
export function deauthoriseStep(input: { subscriptionId: unknown; ours: string | null | undefined; connection: { lastError: string | null } | null }): DeauthoriseStep {
  if (!fromOurSubscription(input.subscriptionId, input.ours)) return "ignore_subscription";
  if (!input.connection) return "ignore_unknown";
  const mark = removalMark(input.connection.lastError);
  if (mark === DEAUTHORISED) return "finish";
  if (mark) return "already_checking";
  return "check";
}

// ---------------------------------------------------------------- Strava's answers

/** Strava's answer to one call. status 0 is no answer at all (network error or timeout). `body` is the parsed JSON, if any. */
export type StravaAnswer = { status: number; body?: unknown };

export type AnswerMeaning = "ok" | "revoked" | "unreachable";

type StravaFault = { resource?: unknown; field?: unknown; code?: unknown };

const faults = (body: unknown): StravaFault[] => {
  const errors = (body as { errors?: unknown } | null | undefined)?.errors;
  return Array.isArray(errors) ? (errors as StravaFault[]) : [];
};

/** Strava's own error answer: a JSON object with its message or its list of faults. An empty, HTML or other body is not. */
const stravaErrorBody = (body: unknown): boolean =>
  !!body && typeof body === "object" && !Array.isArray(body) && (typeof (body as { message?: unknown }).message === "string" || Array.isArray((body as { errors?: unknown }).errors));

/**
 * What one answer from Strava says about the member's access. `refresh` is the token refresh, `read` a call with the
 * access token. Strava documents only the status (a 401 for an invalidated token), not the error body, so a refusal
 * counts as revoked only when it carries Strava's own JSON error answer and does not name our app (a wrong client id
 * or secret in our settings says nothing about the member). A bare, empty or HTML 400 or 401 (a proxy or an incident)
 * settles nothing. Behind this rule sit the two refusals and the removal brake.
 */
export function stravaAnswerMeaning(kind: "refresh" | "read", a: StravaAnswer): AnswerMeaning {
  if (a.status >= 200 && a.status < 300) return "ok";
  if (a.status === 0 || a.status === 429 || a.status >= 500) return "unreachable";
  if (!stravaErrorBody(a.body)) return "unreachable";
  const f = faults(a.body);
  if (f.some((x) => x.resource === "Application" || x.field === "client_id" || x.field === "client_secret")) return "unreachable";
  if (kind === "refresh" && (a.status === 400 || a.status === 401)) return "revoked";
  if (kind === "read" && a.status === 401) {
    // A missing scope is a working grant that cannot read one thing: access is still there.
    if (f.length && f.every((x) => x.code === "missing")) return "ok";
    return "revoked";
  }
  return "unreachable";
}

// ---------------------------------------------------------------- Tokens: one place for every refresh

export type HeldTokens = { accessToken: string; refreshToken: string | null; expiresAt: number | null };

/**
 * Before a refresh is sent: "first" when no send of the stored refresh token was outstanding (the token row's mark was
 * clear and is now set), "again" when one may be (the mark stays, with this attempt as the latest, and `previousAt` is
 * when the latest earlier send was marked, null when unknown), "changed" when the stored tokens are no longer the ones
 * read, or another send was marked in between (nothing is sent; read again).
 */
export type Sending = { kind: "first"; attempt: string } | { kind: "again"; attempt: string; previousAt: number | null } | { kind: "changed" };
export type Sent = Exclude<Sending, { kind: "changed" }>;

/**
 * The stored tokens for one connection, and the service's refresh.
 *
 * The refresh mark keeps one invariant: the stored refresh token is unmarked only if every call of ours that could
 * change whether the service accepts it (a refresh that sent it, or a sign-in's code exchange, which the connections
 * function marks before it sends) has finished with its answer read and acted on, so that if the service stops
 * accepting it, that is not because of anything we sent. Only swap (with `clear`) and refusedFirst clear it, each under that condition; every other write
 * to the token row sets the mark or leaves it as it is.
 */
export type TokenStore = {
  load(): Promise<HeldTokens | null>;
  refresh(refreshToken: string): Promise<{ meaning: AnswerMeaning; tokens?: HeldTokens }>;
  /**
   * Writes `next` only while the stored tokens are still `was` (a compare-and-set on both tokens). Then, with `clear`
   * given, clears the refresh mark, but only while `clear` is still the latest attempt marked (no send of ours since).
   * Without `clear` the mark is left as it is. False when someone else changed the tokens first: nothing is written.
   */
  swap(was: HeldTokens, next: HeldTokens, clear: string | null): Promise<boolean>;
  /**
   * After a refresh that rotated `spent` (so the service no longer accepts it) and whose pair lost its save: writes
   * `next`, marked, only while the stored refresh token is still `spent`, whatever access token is with it (a reconnect
   * that kept the same refresh token). True when written; otherwise the stored pair is someone else's.
   */
  replaceSpent(spent: string, next: HeldTokens): Promise<boolean>;
  /** Marks the stored row, whatever it holds: a send of ours ended in a state we cannot vouch for. */
  taint(): Promise<void>;
  /**
   * Marks the stored refresh token as sent, before the request goes, so that a run which stops mid-request (or loses
   * the answer, or fails to save it) leaves the mark set. Written only while the stored tokens are still `held`.
   */
  sending(held: HeldTokens): Promise<Sending>;
  /**
   * After a refusal of the token's first send: clears the mark, but only while the tokens are still `held` and no other
   * refresher has marked a send since (`attempt` is still the latest). True when it cleared it: the refusal is then of
   * a token none of our own refreshes had used, so it is the service's answer about the grant.
   */
  refusedFirst(held: HeldTokens, attempt: string): Promise<boolean>;
  /**
   * Waits this long. Given, a refused refresh with unchanged tokens waits REFRESH_SETTLE_MS and reads once more before
   * it counts: a refresher that won at the service may not have saved its new pair yet.
   */
  pause?(ms: number): Promise<void>;
};

/**
 * "revoked": the service refused the first send of the stored refresh token. "refused_unsure": it refused a refresh
 * token one of our own refreshes may already have used up (an answer we lost, a save that failed, a run that stopped,
 * or another refresher at the same time). A lost token cannot be told from a revoked grant, so it is never a removal.
 */
export type LiveToken = { kind: "ok"; accessToken: string } | { kind: "revoked" } | { kind: "refused_unsure" } | { kind: "unreachable" } | { kind: "no_token" };

/** Re-reads before giving up: enough for a few refreshers of one connection at once. */
const TOKEN_TRIES = 4;

/** How long a refused refresh waits for another refresher's save before it counts (see TokenStore.pause). */
export const REFRESH_SETTLE_MS = 3_000;
/**
 * How long, in all, a refusal that would be "refused_unsure" waits for another refresher's save first: longer than a
 * refresh call may take (8 s in the connections function), so a refresh of ours that is only slow has saved by then.
 */
export const UNSURE_SETTLE_MS = 10_000;
/**
 * A call of ours marked at least this long ago has finished at the service, whatever became of its answer: far longer
 * than any call to the service (8 s, STRAVA_CALL_TIMEOUT_MS) or a whole function run may last. The one assumption about
 * the service that the mark relies on: it never acts on a request this long after it was sent.
 */
export const SEND_SETTLED_MS = 15 * 60_000;

const sameTokens = (a: HeldTokens, b: HeldTokens) => a.accessToken === b.accessToken && a.refreshToken === b.refreshToken;

/**
 * Whether no call of ours before this send can still be outstanding: true for the first send (the mark was clear), or
 * when the latest earlier mark of any kind (a refresh's send, the sign-in return's mark before its code exchange, a
 * sign-in's saved tokens, taint, replaceSpent: every one writes its time) is at least SEND_SETTLED_MS before `now`. A
 * mark of unknown time (the migration's default, or one left by code that does not record it) never counts as settled.
 */
export function sendSettled(sent: Sent, now: number): boolean {
  return sent.kind === "first" || (sent.previousAt !== null && sent.previousAt <= now - SEND_SETTLED_MS);
}

/**
 * Whether a working refresh may clear the mark as its new pair is saved (swap then also needs this send to still be the
 * latest marked). Exactly sendSettled: whether the refresh token rotated or not makes no difference, because a call of
 * ours other than an earlier refresh (a code exchange) may still end the new token too.
 */
export const mayClear = (sent: Sent, now: number): boolean => sendSettled(sent, now);

/**
 * A working access token for a connection. Every path that refreshes (syncs, activity events, disconnect and the
 * deauthorise check) goes through this, so a refresh token the service rotates is not overwritten by another of our
 * refreshers, and a refusal of a token we may have used up ourselves is never taken for a revoked grant:
 * - a token that has run out (or whose expiry is unknown) is refreshed, and the new pair is saved only over the pair
 *   that was read; if another refresher saved first, theirs is read and used;
 * - `refused` is an access token the service has just refused: it is refreshed only if it is still the stored one;
 * - before each refresh is sent the token is marked as sent (TokenStore.sending); a saved pair clears it only as
 *   mayClear allows;
 * - a working pair that rotated the token and lost its save is never thrown away while the stored refresh token is the
 *   one it spent (a reconnect that kept it): it replaces it. In every other lost save the stored row is marked;
 * - a refused refresh re-reads the stored tokens, also after a short wait for another refresher's save, and if they
 *   changed tries the new ones. Unchanged, it is "revoked" only if this was the first send of that token since the
 *   mark was last cleared and nobody else has sent it since (TokenStore.refusedFirst); otherwise "refused_unsure".
 * `refreshes` is the allowance of refresh calls, shared when one caller makes several liveToken calls.
 */
export async function liveToken(store: TokenStore, now: number, refused?: string, refreshes: { left: number } = { left: REFRESHES_PER_CALL }): Promise<LiveToken> {
  for (let i = 0; i < TOKEN_TRIES; i++) {
    const held = await store.load();
    if (!held) return { kind: "no_token" };
    const expired = held.expiresAt === null || held.expiresAt <= now;
    const stale = refused !== undefined && held.accessToken === refused;
    if (!expired && !stale) return { kind: "ok", accessToken: held.accessToken };
    if (!held.refreshToken) return { kind: "no_token" };
    if (refreshes.left <= 0) return { kind: "unreachable" };
    const sent = await store.sending(held);
    if (sent.kind === "changed") continue;
    refreshes.left--;
    const r = await store.refresh(held.refreshToken);
    if (r.meaning === "ok") {
      // A working answer with no usable pair: the service may have rotated the token all the same, so the mark stays.
      if (!r.tokens?.accessToken) return { kind: "unreachable" };
      const next: HeldTokens = { ...r.tokens, refreshToken: r.tokens.refreshToken ?? held.refreshToken };
      const rotated = next.refreshToken !== held.refreshToken;
      if (await store.swap(held, next, mayClear(sent, now) ? sent.attempt : null)) return { kind: "ok", accessToken: next.accessToken };
      // Someone else wrote the row meanwhile (another refresher, or a reconnect). If this send rotated the token and
      // the row still holds the spent one, ours is the only working pair: it replaces it.
      if (rotated && (await store.replaceSpent(held.refreshToken, next))) return { kind: "ok", accessToken: next.accessToken };
      // Otherwise theirs is kept, and marked: what this send did at the service no longer matches what is stored.
      await store.taint();
      continue;
    }
    // No answer, or one that settles nothing: the service may have rotated the token, so the mark stays.
    if (r.meaning === "unreachable") return { kind: "unreachable" };
    let after = await store.load();
    if (after && !sameTokens(after, held)) continue;
    if (store.pause) {
      await store.pause(REFRESH_SETTLE_MS);
      after = await store.load();
      if (after && !sameTokens(after, held)) continue;
    }
    if (sent.kind === "first" && (await store.refusedFirst(held, sent.attempt))) return { kind: "revoked" };
    // Another send of ours may still be in flight: wait past its timeout for its save before calling this unsure.
    if (store.pause) {
      await store.pause(UNSURE_SETTLE_MS - REFRESH_SETTLE_MS);
      after = await store.load();
      if (after && !sameTokens(after, held)) continue;
    }
    return { kind: "refused_unsure" };
  }
  return { kind: "unreachable" };
}

// ---------------------------------------------------------------- Asking Strava

export type ProbeResult = "revoked" | "refused_unsure" | "works" | "unreachable" | "no_token";

/**
 * Asks Strava whether the member's access still works: a read with the stored token, refreshed first if it has run
 * out, and refreshed once more if the read is refused. Every refresh goes through liveToken, and the whole check makes
 * at most CALLS_PER_CHECK calls. A refusal counts only if the stored token is still the one refused. Any throw counts
 * as no answer.
 */
export async function probeStravaAccess(store: TokenStore, now: number, read: (accessToken: string) => Promise<StravaAnswer>): Promise<ProbeResult> {
  try {
    const refreshes = { left: REFRESHES_PER_CALL };
    let t = await liveToken(store, now, undefined, refreshes);
    if (t.kind !== "ok") return t.kind;
    let r = stravaAnswerMeaning("read", await read(t.accessToken));
    if (r === "revoked") {
      const refused = t.accessToken;
      t = await liveToken(store, now, refused, refreshes);
      if (t.kind !== "ok") return t.kind;
      r = stravaAnswerMeaning("read", await read(t.accessToken));
      if (r === "revoked") {
        const held = await store.load();
        if (held?.accessToken !== t.accessToken) return "unreachable";
      }
    }
    return r === "ok" ? "works" : r;
  } catch {
    return "unreachable";
  }
}

export type Verdict = "refused" | "works" | "unsure" | "refused_unsure";

/**
 * What a check says. No tokens at all counts as a refusal only once the connection is no longer `connected` (the
 * member has been told access is gone); a connected one with no tokens is a sign-in under way, or our own failure to
 * save, and is looked at again later. A refusal of a token we may have used up ourselves is never a refusal.
 */
export function probeVerdict(result: ProbeResult, connected: boolean): Verdict {
  if (result === "works") return "works";
  if (result === "revoked") return "refused";
  if (result === "refused_unsure") return "refused_unsure";
  if (result === "no_token") return connected ? "unsure" : "refused";
  return "unsure";
}

export type NextStep = { remove: true } | { remove: false; mark: PendingMark | null; waitMs: number; reconnect?: true };

/**
 * After a check, by the webhook or the sweep, on a connection with a pending mark: remove (only on the sweep's refusal
 * of a mark Strava had already refused at least REFUSAL_GAP_MS before, which sweepStep guarantees), or the next mark
 * and how long until the sweep may look again. A null mark clears the check. A refusal of a token we may have used up
 * ourselves clears the check and asks the member to reconnect (`reconnect`): asking Strava again cannot tell a lost
 * token from a revoked grant, so the sweep stops, and the data stays until the member reconnects or disconnects.
 */
export function nextStep(mark: PendingMark, verdict: Verdict, by: "webhook" | "sweep"): NextStep {
  if (verdict === "refused_unsure") return { remove: false, mark: null, waitMs: 0, reconnect: true };
  if (verdict === "refused") {
    if (mark === DEAUTHORISE_REFUSED && by === "sweep") return { remove: true };
    return { remove: false, mark: DEAUTHORISE_REFUSED, waitMs: REFUSAL_GAP_MS };
  }
  if (verdict === "works") {
    if (mark === DEAUTHORISE_RECHECK && by === "sweep") return { remove: false, mark: null, waitMs: 0 };
    return { remove: false, mark: DEAUTHORISE_RECHECK, waitMs: RECHECK_AFTER_MS };
  }
  return { remove: false, mark, waitMs: RETRY_AFTER_MS };
}

/**
 * The status change a sync or activity event may write on a connection, given its mark. A confirmed removal is never
 * touched (null: write nothing). A pending mark is kept: the rest of the change is written, without last_error.
 */
export function statusPatch<T extends Record<string, unknown>>(lastError: string | null | undefined, patch: T): Partial<T> | null {
  const mark = removalMark(lastError);
  if (mark === DEAUTHORISED) return null;
  if (mark) {
    const { last_error: _drop, ...rest } = patch;
    return Object.keys(rest).length ? (rest as Partial<T>) : null;
  }
  return patch;
}

/**
 * What the sweep does with one Strava connection: finish a confirmed removal, or check again a pending mark whose wait
 * is over (deauthorise_after; none counts as over). A mark still waiting, or no mark, is left alone.
 */
export function sweepStep(row: { lastError: string | null; after: number | null }, now: number): "finish" | "check" | null {
  const mark = removalMark(row.lastError);
  if (!mark) return null;
  if (row.after !== null && row.after > now) return null;
  return mark === DEAUTHORISED ? "finish" : "check";
}

/**
 * Which rate pool a check, an activity event's read or a removal counts in: real members share "live"; test accounts on
 * the fake Strava count only in a pool a test names, or, without one, in none (null: no limit).
 */
export function budgetPool(input: { testAccount: boolean; fakeToken: boolean; testPool: unknown }): string | null {
  if (!input.testAccount || !input.fakeToken) return "live";
  return typeof input.testPool === "string" && /^[a-z0-9-]{1,60}$/.test(input.testPool) ? `test:${input.testPool}` : null;
}
