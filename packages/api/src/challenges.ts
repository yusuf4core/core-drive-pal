// Squad challenges: start one for a group or a few friends, join, leave, and everyone's progress. Progress is written
// by game-sync from the member's own logs (supabase/migrations/20261219120000_challenges.sql).
import type { ChallengeId } from "@4core/core/challenges";
import { unwrapRpc, unwrapRpcMaybe, type Db } from "./client";
import { said } from "./squad-call";
import { t } from "@4core/core/i18n";

export type ChallengePerson = { id: string; firstName: string; avatarPath: string | null; progress: number; finishedAt: number | null; me: boolean };
export type ChallengeSummary = {
  id: string; challenge: ChallengeId; groupId: string | null; groupName: string | null; startsOn: string; endsOn: string;
  /** joined, invited, or open: a group challenge the member has not joined. */
  status: "joined" | "invited" | "open"; progress: number; finishedAt: number | null; people: ChallengePerson[];
};
export type ChallengeSaved = { ok: true; id: string } | { ok: false; reason: string };

export async function listChallenges(db: Db): Promise<ChallengeSummary[]> {
  return unwrapRpc(await db.rpc("my_challenges")).map((r) => ({
    id: r.id, challenge: r.challenge as ChallengeId, groupId: r.group_id, groupName: r.group_name, startsOn: r.starts_on, endsOn: r.ends_on,
    status: r.status as ChallengeSummary["status"], progress: r.progress, finishedAt: r.finished_at ? Date.parse(r.finished_at) : null,
    people: (r.people as Array<{ id: string; firstName: string | null; avatarPath: string | null; progress: number; finishedAt: string | null; me: boolean }>).map((p) => ({
      id: p.id, firstName: p.firstName ?? t("common:people.member"), avatarPath: p.avatarPath, progress: p.progress, finishedAt: p.finishedAt ? Date.parse(p.finishedAt) : null, me: p.me,
    })),
  }));
}

/** For a group (everyone in it is asked), or for up to 5 friends. */
export async function startChallenge(db: Db, challenge: ChallengeId, to: { groupId: string } | { friendIds: string[] }): Promise<ChallengeSaved> {
  const args = "groupId" in to ? { what: challenge, g: to.groupId } : { what: challenge, friends: to.friendIds };
  const { data, error } = await db.rpc("start_challenge", args);
  const reason = said(error);
  return reason ? { ok: false, reason } : { ok: true, id: data as string };
}

export async function joinChallenge(db: Db, id: string): Promise<ChallengeSaved> {
  const { error } = await db.rpc("join_challenge", { c: id });
  const reason = said(error);
  return reason ? { ok: false, reason } : { ok: true, id };
}

/** Declines an invite or leaves. A finish already earned stays. */
export async function leaveChallenge(db: Db, id: string): Promise<void> {
  unwrapRpcMaybe(await db.rpc("leave_challenge", { c: id }));
}
