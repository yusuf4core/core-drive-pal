// When Strava tells us a member removed 4Core (its deauthorise webhook event), and how that removal is carried out.
// Pure: the connections edge function does the reading and writing, these rules decide.
//
// Strava's webhook POST carries no signature, and a member's Strava athlete id is public. So an event on its own
// proves nothing: anyone could post one. The rule:
//
// 1. If we know our subscription id (STRAVA_SUBSCRIPTION_ID), an event from any other subscription is ignored.
// 2. An event for an athlete we do not know is ignored.
// 3. Otherwise nothing is removed until Strava itself confirms access is gone: the member's stored token (refreshed
//    first if it has run out) is refused by Strava. A token Strava still accepts means the event is ignored. If Strava
//    cannot be asked (down, rate-limited, our own settings refused), nothing is removed and the check is kept on the
//    connection for the hourly sweep to try again.
//
// The connection carries the state in last_error: DEAUTHORISE_CHECK while the check is waiting, DEAUTHORISED once
// Strava has confirmed it and the removal is under way. A sync never clears either (statusPatch).

/** Strava has confirmed access is gone: the removal is under way, and is finished by any later run. */
export const DEAUTHORISED = "deauthorised";
/** A deauthorise event arrived, not yet confirmed with Strava. Nothing is removed while this is the mark. */
export const DEAUTHORISE_CHECK = "deauthorise_check";

export type RemovalMark = typeof DEAUTHORISED | typeof DEAUTHORISE_CHECK;

export const removalMark = (lastError: string | null | undefined): RemovalMark | null =>
  lastError === DEAUTHORISED || lastError === DEAUTHORISE_CHECK ? lastError : null;

export type StravaEventShape = { object_type?: unknown; updates?: unknown; subscription_id?: unknown };

/** Strava's event for an athlete who removed 4Core. */
export function isDeauthoriseEvent(e: StravaEventShape): boolean {
  const updates = e.updates as Record<string, unknown> | undefined;
  return e.object_type === "athlete" && !!updates && (updates["authorized"] === "false" || updates["authorized"] === false);
}

/**
 * Whether an event comes from our own subscription. Without our id (the setting is not there yet) every event passes
 * this step, and only Strava's confirmation protects the data.
 */
export function fromOurSubscription(eventSubscriptionId: unknown, ours: string | null | undefined): boolean {
  const mine = (ours ?? "").trim();
  if (!mine) return true;
  if (typeof eventSubscriptionId !== "number" && typeof eventSubscriptionId !== "string") return false;
  return String(eventSubscriptionId).trim() === mine;
}

export type DeauthoriseStep =
  /** From another subscription: do nothing. */
  | "ignore_subscription"
  /** No connection for that athlete (never connected, or already removed): do nothing. */
  | "ignore_unknown"
  /** Already confirmed: finish the removal (a replay, or Strava sending again). Safe to run again. */
  | "finish"
  /** A check is already waiting: leave it to the run under way or the sweep, so a flood of events asks Strava once. */
  | "already_checking"
  /** Mark the connection DEAUTHORISE_CHECK, then ask Strava. */
  | "check";

/** What a deauthorise event does, before anything is written. */
export function deauthoriseStep(input: { subscriptionId: unknown; ours: string | null | undefined; connection: { lastError: string | null } | null }): DeauthoriseStep {
  if (!fromOurSubscription(input.subscriptionId, input.ours)) return "ignore_subscription";
  if (!input.connection) return "ignore_unknown";
  const mark = removalMark(input.connection.lastError);
  if (mark === DEAUTHORISED) return "finish";
  if (mark === DEAUTHORISE_CHECK) return "already_checking";
  return "check";
}

/** Strava's answer to one call. status 0 is no answer at all (network error or timeout). */
export type StravaAnswer = { status: number; body?: unknown };

export type AnswerMeaning = "ok" | "revoked" | "unreachable";

type StravaFault = { resource?: unknown; field?: unknown; code?: unknown };

const faults = (body: unknown): StravaFault[] => {
  const errors = (body as { errors?: unknown } | null | undefined)?.errors;
  return Array.isArray(errors) ? (errors as StravaFault[]) : [];
};

/**
 * What one answer from Strava says about the member's access. `refresh` is the token refresh, `read` a call with the
 * access token. Only a refusal of the member's own grant counts as revoked: a refusal that names our app (a wrong
 * client id or secret in our settings) says nothing about the member, so it is treated as Strava being unreachable.
 */
export function stravaAnswerMeaning(kind: "refresh" | "read", a: StravaAnswer): AnswerMeaning {
  if (a.status >= 200 && a.status < 300) return "ok";
  if (a.status === 0 || a.status === 429 || a.status >= 500) return "unreachable";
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

export type HeldTokens = { accessToken: string; refreshToken: string | null; expiresAt: number | null };
export type FreshTokens = { accessToken: string; refreshToken: string | null; expiresAt: number | null };

/** Strava calls the check needs. Each may throw: a throw counts as no answer. */
export type ProbeIo = {
  refresh(refreshToken: string): Promise<StravaAnswer & { tokens?: FreshTokens }>;
  read(accessToken: string): Promise<StravaAnswer>;
  /** Keeps a refreshed token, as any refresh does. */
  save(tokens: FreshTokens): Promise<void>;
};

export type ProbeResult = "revoked" | "works" | "unreachable" | "no_token";

/**
 * Asks Strava whether the member's access still works. A token that has run out is refreshed first, so a token that
 * simply expired is never read as removed. A token refused before its expiry is also refreshed once and tried again.
 */
export async function probeStravaAccess(held: HeldTokens | null, now: number, io: ProbeIo): Promise<ProbeResult> {
  if (!held) return "no_token";
  try {
    let token = held.accessToken;
    let refreshed = false;
    const refresh = async (): Promise<AnswerMeaning> => {
      if (!held.refreshToken) return "revoked";
      const r = await io.refresh(held.refreshToken);
      const meaning = stravaAnswerMeaning("refresh", r);
      if (meaning !== "ok") return meaning;
      if (!r.tokens?.accessToken) return "unreachable";
      await io.save({ ...r.tokens, refreshToken: r.tokens.refreshToken ?? held.refreshToken });
      token = r.tokens.accessToken;
      refreshed = true;
      return "ok";
    };
    if (held.expiresAt !== null && held.expiresAt <= now) {
      const r = await refresh();
      if (r !== "ok") return r === "revoked" ? "revoked" : "unreachable";
    }
    let read = stravaAnswerMeaning("read", await io.read(token));
    if (read === "revoked" && !refreshed) {
      const r = await refresh();
      if (r !== "ok") return r === "revoked" ? "revoked" : "unreachable";
      read = stravaAnswerMeaning("read", await io.read(token));
    }
    return read === "ok" ? "works" : read;
  } catch {
    return "unreachable";
  }
}

export type AfterProbe =
  /** Confirmed: mark DEAUTHORISED and remove everything from the connection. */
  | "remove"
  /** Strava still accepts the member's token: the event was not real. Clear the check and keep everything. */
  | "keep"
  /** Strava could not be asked: keep the check for the sweep, remove nothing. */
  | "retry";

export function afterProbe(result: ProbeResult): AfterProbe {
  if (result === "revoked" || result === "no_token") return "remove";
  if (result === "works") return "keep";
  return "retry";
}

/**
 * The status change a sync or activity event may write on a connection, given its mark. A confirmed removal is never
 * touched (null: write nothing). A waiting check keeps its mark: the rest of the change is written, without last_error.
 */
export function statusPatch<T extends Record<string, unknown>>(lastError: string | null | undefined, patch: T): Partial<T> | null {
  const mark = removalMark(lastError);
  if (mark === DEAUTHORISED) return null;
  if (mark === DEAUTHORISE_CHECK) {
    const { last_error: _drop, ...rest } = patch;
    return Object.keys(rest).length ? (rest as Partial<T>) : null;
  }
  return patch;
}

/** The hourly sweep: at most this many connections a run, oldest mark first. */
export const SWEEP_BATCH = 25;
/** A mark younger than this is left to the webhook run that wrote it. */
export const SWEEP_MIN_AGE_MS = 5 * 60_000;

/** What the sweep does with one Strava connection. */
export function sweepStep(row: { lastError: string | null; updatedAt: number }, now: number, minAgeMs = SWEEP_MIN_AGE_MS): "finish" | "check" | null {
  if (now - row.updatedAt < minAgeMs) return null;
  const mark = removalMark(row.lastError);
  if (mark === DEAUTHORISED) return "finish";
  if (mark === DEAUTHORISE_CHECK) return "check";
  return null;
}
