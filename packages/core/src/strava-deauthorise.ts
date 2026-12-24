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
 * Checks with Strava an hour, across all members (each check is one to four Strava calls). Webhook events may use only
 * their own share, so forged events cannot take the sweep's: genuine checks still move at the sweep's pace. At most
 * 6 checks an hour is at most 144 a day, under a few hundred Strava calls of the app's 1,000 reads a day.
 */
export const CHECKS_PER_HOUR = { webhook: 2, sweep: 4 } as const;
/**
 * The removal brake: confirmed removals in any hour. Strava is open to allowlisted testers only, so more than this in
 * one hour is far more likely to be Strava (or our settings) refusing everyone than members leaving.
 */
export const REMOVALS_PER_HOUR = 3;
/** Once tripped, the brake holds every removal for this long, marks kept, so a person can look first. */
export const BRAKE_HOLD_MS = 24 * 3_600_000;

/** The hourly sweep: at most this many connections a run, the one waiting longest first. */
export const SWEEP_BATCH = 25;
/** Every webhook POST is answered after exactly this long, dropped or accepted, so the timing tells nothing. */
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

/** The stored tokens for one connection, and the service's refresh. */
export type TokenStore = {
  load(): Promise<HeldTokens | null>;
  refresh(refreshToken: string): Promise<{ meaning: AnswerMeaning; tokens?: HeldTokens }>;
  /**
   * Writes `next` only while the stored tokens are still `was` (a compare-and-set on both tokens). False when someone
   * else changed them meanwhile: theirs are then the newer ones.
   */
  swap(was: HeldTokens, next: HeldTokens): Promise<boolean>;
  /**
   * Waits this long. Given, a refused refresh with unchanged tokens waits REFRESH_SETTLE_MS and reads once more before
   * it counts: a refresher that won at the service may not have saved its new pair yet.
   */
  pause?(ms: number): Promise<void>;
};

export type LiveToken = { kind: "ok"; accessToken: string } | { kind: "revoked" } | { kind: "unreachable" } | { kind: "no_token" };

/** Re-reads before giving up: enough for a few refreshers of one connection at once. */
const TOKEN_TRIES = 4;

/** How long a refused refresh waits for another refresher's save before it counts (see TokenStore.pause). */
export const REFRESH_SETTLE_MS = 3_000;

const sameTokens = (a: HeldTokens, b: HeldTokens) => a.accessToken === b.accessToken && a.refreshToken === b.refreshToken;

/**
 * A working access token for a connection. Every path that refreshes (syncs, activity events, disconnect and the
 * deauthorise check) goes through this, so a refresh token the service rotates is never lost and never mistaken for a
 * revoked grant:
 * - a token that has run out (or whose expiry is unknown) is refreshed, and the new pair is saved only over the pair
 *   that was read; if another refresher saved first, theirs is read and used;
 * - `refused` is an access token the service has just refused: it is refreshed only if it is still the stored one;
 * - a refused refresh decides "revoked" only if the stored tokens are still the ones refreshed, also after a short wait
 *   for another refresher's save. If they changed, another refresher rotated them first, and the new ones are tried.
 */
export async function liveToken(store: TokenStore, now: number, refused?: string): Promise<LiveToken> {
  for (let i = 0; i < TOKEN_TRIES; i++) {
    const held = await store.load();
    if (!held) return { kind: "no_token" };
    const expired = held.expiresAt === null || held.expiresAt <= now;
    const stale = refused !== undefined && held.accessToken === refused;
    if (!expired && !stale) return { kind: "ok", accessToken: held.accessToken };
    if (!held.refreshToken) return { kind: "no_token" };
    const r = await store.refresh(held.refreshToken);
    if (r.meaning === "ok") {
      if (!r.tokens?.accessToken) return { kind: "unreachable" };
      const next: HeldTokens = { ...r.tokens, refreshToken: r.tokens.refreshToken ?? held.refreshToken };
      if (await store.swap(held, next)) return { kind: "ok", accessToken: next.accessToken };
      continue;
    }
    if (r.meaning === "unreachable") return { kind: "unreachable" };
    let after = await store.load();
    if (after && !sameTokens(after, held)) continue;
    if (store.pause) {
      await store.pause(REFRESH_SETTLE_MS);
      after = await store.load();
      if (after && !sameTokens(after, held)) continue;
    }
    return { kind: "revoked" };
  }
  return { kind: "unreachable" };
}

// ---------------------------------------------------------------- Asking Strava

export type ProbeResult = "revoked" | "works" | "unreachable" | "no_token";

/**
 * Asks Strava whether the member's access still works: a read with the stored token, refreshed first if it has run
 * out, and refreshed once more if the read is refused. Every refresh goes through liveToken. A refusal counts only if
 * the stored token is still the one refused. Any throw counts as no answer.
 */
export async function probeStravaAccess(store: TokenStore, now: number, read: (accessToken: string) => Promise<StravaAnswer>): Promise<ProbeResult> {
  try {
    let t = await liveToken(store, now);
    if (t.kind !== "ok") return t.kind;
    let r = stravaAnswerMeaning("read", await read(t.accessToken));
    if (r === "revoked") {
      const refused = t.accessToken;
      t = await liveToken(store, now, refused);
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

export type Verdict = "refused" | "works" | "unsure";

/**
 * What a check says. No tokens at all counts as a refusal only once the connection is no longer `connected` (the
 * member has been told access is gone); a connected one with no tokens is a sign-in under way, or our own failure to
 * save, and is looked at again later.
 */
export function probeVerdict(result: ProbeResult, connected: boolean): Verdict {
  if (result === "works") return "works";
  if (result === "revoked") return "refused";
  if (result === "no_token") return connected ? "unsure" : "refused";
  return "unsure";
}

export type NextStep = { remove: true } | { remove: false; mark: PendingMark | null; waitMs: number };

/**
 * After a check, by the webhook or the sweep, on a connection with a pending mark: remove (only on the sweep's refusal
 * of a mark Strava had already refused at least REFUSAL_GAP_MS before, which sweepStep guarantees), or the next mark
 * and how long until the sweep may look again. A null mark clears the check.
 */
export function nextStep(mark: PendingMark, verdict: Verdict, by: "webhook" | "sweep"): NextStep {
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

/** Which rate pool a check or removal counts in: real members share "live"; test accounts on the fake Strava count only in a pool a test names. */
export function budgetPool(input: { testAccount: boolean; fakeToken: boolean; testPool: unknown }): string | null {
  if (!input.testAccount || !input.fakeToken) return "live";
  return typeof input.testPool === "string" && /^[a-z0-9-]{1,60}$/.test(input.testPool) ? `test:${input.testPool}` : null;
}
