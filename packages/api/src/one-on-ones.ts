// 1v1 challenges: challenge a friend, answer an invite, take one back, and the member's 1v1s with both scores. Scores
// are written by game-sync from each member's own logs, and the hourly job settles the result
// (supabase/migrations/20261231091500_one_on_ones.sql). The rules are packages/core/src/one-on-one.ts.
import type { OneOnOneMetric, OneOnOneOutcome, OneOnOneStatus } from "@4core/core/one-on-one";
import { unwrapRpc, unwrapRpcMaybe, type Db } from "./client";
import { said } from "./squad-call";
import { t } from "@4core/core/i18n";

export type OneOnOne = {
  id: string;
  metric: OneOnOneMetric;
  /** As stored, except an invite past 48 hours, which is expired. */
  status: OneOnOneStatus;
  /** The member sent it. */
  sent: boolean;
  them: { id: string; firstName: string; avatarPath: string | null };
  createdAt: number;
  expiresAt: number;
  acceptedAt: number | null;
  startsOn: string | null;
  endsOn: string | null;
  settledAt: number | null;
  myScore: number;
  theirScore: number;
  /** Once settled, from the member's side. */
  outcome: OneOnOneOutcome | null;
};

const ms = (iso: string | null) => (iso ? Date.parse(iso) : null);

export async function listOneOnOnes(db: Db): Promise<OneOnOne[]> {
  return unwrapRpc(await db.rpc("my_one_on_ones")).map((r) => ({
    id: r.id,
    metric: r.metric as OneOnOneMetric,
    status: r.status as OneOnOneStatus,
    sent: r.sent,
    them: { id: r.them, firstName: r.their_name ?? t("common:people.member"), avatarPath: r.their_avatar },
    createdAt: Date.parse(r.created_at),
    expiresAt: Date.parse(r.expires_at),
    acceptedAt: ms(r.accepted_at),
    startsOn: r.starts_on,
    endsOn: r.ends_on,
    settledAt: ms(r.settled_at),
    myScore: r.my_score,
    theirScore: r.their_score,
    outcome: (r.outcome as OneOnOneOutcome | null) ?? null,
  }));
}

export type OneOnOneSaved = { ok: true; id: string } | { ok: false; reason: string };

/** Challenges one friend. The database checks friends, blocks, the 3 a member can have on, and steps. */
export async function startOneOnOne(db: Db, friendId: string, metric: OneOnOneMetric): Promise<OneOnOneSaved> {
  const { data, error } = await db.rpc("start_one_on_one", { friend: friendId, what: metric });
  const reason = said(error);
  return reason ? { ok: false, reason } : { ok: true, id: data as string };
}

export type OneOnOneAnswered = { ok: true; status: OneOnOneStatus } | { ok: false; reason: string };

/** Accepts (the 7 days start today) or declines. An invite past 48 hours comes back expired. */
export async function answerOneOnOne(db: Db, id: string, accept: boolean): Promise<OneOnOneAnswered> {
  const { data, error } = await db.rpc("answer_one_on_one", { c: id, accept });
  const reason = said(error);
  return reason ? { ok: false, reason } : { ok: true, status: data as OneOnOneStatus };
}

/** Takes back an invite the member sent, while nobody has answered it. */
export async function cancelOneOnOne(db: Db, id: string): Promise<void> {
  unwrapRpcMaybe(await db.rpc("cancel_one_on_one", { c: id }));
}
