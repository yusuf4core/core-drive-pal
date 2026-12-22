// Squad groups: make, join, invite, leave, and each group's page. Who may see and do what is the database's
// (supabase/migrations/20261219100000_groups.sql); names and descriptions are checked by the squad edge function.
import type { GroupColour } from "@4core/core/groups";
import type { SupportKind } from "@4core/core/moderation";
import { currentUserId, unwrapMaybe, unwrapRpc, unwrapRpcMaybe, type Db } from "./client";
import { callSquad, said } from "./squad-call";
import { t } from "@4core/core/i18n";

export type GroupRole = "owner" | "member" | "invited";
/** A group in the member's list. An invite has no code until it is accepted. */
export type GroupSummary = {
  id: string; name: string; description: string; colour: GroupColour; inviteCode: string | null; members: number;
  role: GroupRole; since: number; leaderId: string | null; leaderName: string | null; invitedBy: string | null;
};
/** A member as the rest of the group sees them. */
export type GroupPerson = {
  userId: string; firstName: string; username: string | null; avatarPath: string | null; role: "owner" | "member"; joinedAt: number;
  level: number; streak: number; weeklyXp: number; isLeader: boolean; isMe: boolean; isFriend: boolean;
};
export type GroupPreview = { id: string; name: string; description: string; colour: GroupColour; members: number; isMember: boolean };
/** A refusal the member should read is { ok: false, reason }. */
export type GroupSaved = { ok: true; id: string } | { ok: false; reason: string; support?: SupportKind };

const at = (iso: string) => Date.parse(iso);

export async function listGroups(db: Db): Promise<GroupSummary[]> {
  return unwrapRpc(await db.rpc("my_groups")).map((r) => ({
    id: r.id, name: r.name, description: r.description, colour: r.colour as GroupColour, inviteCode: r.invite_code, members: r.members,
    role: r.role as GroupRole, since: at(r.joined_at), leaderId: r.leader_id, leaderName: r.leader_name, invitedBy: r.invited_by,
  }));
}

export async function getGroupMembers(db: Db, groupId: string): Promise<GroupPerson[]> {
  return unwrapRpc(await db.rpc("group_detail", { g: groupId })).map((r) => ({
    userId: r.user_id, firstName: r.first_name, username: r.username, avatarPath: r.avatar_path, role: r.role as "owner" | "member", joinedAt: at(r.joined_at),
    level: r.level, streak: r.streak, weeklyXp: r.weekly_xp, isLeader: r.is_leader, isMe: r.is_me, isFriend: r.is_friend,
  }));
}

export async function groupByCode(db: Db, code: string): Promise<GroupPreview | null> {
  const r = unwrapRpc(await db.rpc("group_by_code", { code }))[0];
  return r ? { id: r.id, name: r.name, description: r.description, colour: r.colour as GroupColour, members: r.members, isMember: r.is_member } : null;
}

export async function createGroup(db: Db, group: { name: string; description: string; colour: GroupColour }): Promise<GroupSaved> {
  return callSquad<GroupSaved>(db, { action: "create-group", ...group });
}

/** Owners only: a new name, description or colour. */
export async function updateGroup(db: Db, id: string, group: { name: string; description: string; colour: GroupColour }): Promise<GroupSaved> {
  return callSquad<GroupSaved>(db, { action: "update-group", groupId: id, ...group });
}

export async function joinGroupByCode(db: Db, code: string): Promise<GroupSaved> {
  const { data, error } = await db.rpc("join_group_by_code", { code });
  const reason = said(error);
  return reason ? { ok: false, reason } : { ok: true, id: data as string };
}

export async function acceptGroupInvite(db: Db, groupId: string): Promise<GroupSaved> {
  const { data, error } = await db.rpc("accept_group_invite", { g: groupId });
  const reason = said(error) ?? (data ? null : t("errors:api.inviteGone"));
  return reason ? { ok: false, reason } : { ok: true, id: groupId };
}

export async function declineGroupInvite(db: Db, groupId: string): Promise<void> {
  const me = await currentUserId(db);
  unwrapMaybe(await db.from("group_invites").delete().eq("group_id", groupId).eq("to_id", me));
}

export async function inviteToGroup(db: Db, groupId: string, friendId: string): Promise<GroupSaved> {
  const { error } = await db.rpc("invite_to_group", { g: groupId, friend: friendId });
  const reason = said(error);
  return reason ? { ok: false, reason } : { ok: true, id: groupId };
}

export async function leaveGroup(db: Db, groupId: string): Promise<void> {
  unwrapRpcMaybe(await db.rpc("leave_group", { g: groupId }));
}

export async function removeGroupMember(db: Db, groupId: string, memberId: string): Promise<boolean> {
  return unwrapRpc(await db.rpc("remove_group_member", { g: groupId, member: memberId }));
}

/**
 * Live changes to a group's members: someone joins, leaves or is removed. Joins arrive only for fellow members (the
 * database's select policy). Deletes can't be filtered by group, so any removal is passed on and the caller reloads.
 * Returns a function that stops listening.
 */
export function watchGroup(db: Db, groupId: string, onChange: () => void): () => void {
  const channel = db
    .channel(`group:${groupId}:${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "group_members", filter: `group_id=eq.${groupId}` }, onChange)
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "group_members", filter: `group_id=eq.${groupId}` }, onChange)
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "group_members" }, onChange);
  channel.subscribe();
  return () => {
    void db.removeChannel(channel);
  };
}

