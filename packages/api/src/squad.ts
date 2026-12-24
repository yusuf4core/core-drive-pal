// Squad: friends, the weekly league, posts, likes, comments, reports and blocks. Who may see what is decided by the
// database (supabase/migrations/20261217100000_squad.sql); words and photos are checked by the squad edge function.
import type { SupportKind } from "@4core/core/moderation";
import type { LeagueTier } from "@4core/core/game";
import type { ReportReason } from "@4core/core/moderation";
import type { PostVisibility, SharedWorkout } from "@4core/core/squad";
import { currentUserId, MemberError, unwrapMaybe, unwrapRpc, unwrapRpcMaybe, type Db } from "./client";
import { t } from "@4core/core/i18n";
import { failedCall, memberErrorFrom } from "@4core/core/member-error";

export type Relation = "self" | "friend" | "incoming" | "outgoing" | "none";
export type Member = { id: string; firstName: string; username: string | null; avatarPath: string | null; relation: Relation };
/** A friend, or a request. Level, streak and weekly XP are only ever there for a friend. */
export type SquadPerson = Member & { level: number | null; streak: number | null; weeklyXp: number | null; /** Null for a friend who is not in leagues. */ leagueTier: LeagueTier | null; since: number; nudged: boolean; nudgedMeAt: number | null };
/** Friends have a first name, others a username, and someone hidden neither. */
export type LeagueMember = { key: string; userId: string | null; firstName: string | null; username: string | null; avatarPath: string | null; weeklyXp: number; reachedAt: number; joinedAt: number; rank: number; isMe: boolean; isFriend: boolean };
export type MyLeague = { tier: LeagueTier; startsAt: number; endsAt: number; size: number; members: LeagueMember[] };
export type LastLeague = { weekKey: string; tier: LeagueTier; rank: number; size: number | null; outcome: "promoted" | "stayed" | "demoted" };
export type PostPhoto = { path: string; width: number; height: number };
export type SquadPost = {
  id: string; userId: string; firstName: string; username: string | null; avatarPath: string | null;
  title: string; caption: string; visibility: PostVisibility; workout: SharedWorkout; createdAt: number;
  photos: PostPhoto[]; likes: number; liked: boolean; likedBy: string[]; comments: number;
};
export type SquadComment = { id: string; userId: string; firstName: string; avatarPath: string | null; body: string; createdAt: number; canDelete: boolean };

/** support: the words suggest the member may need help, so show them where to find it (which help). */
export type SquadSaved = { ok: true; id: string; support: SupportKind | null } | { ok: false; reason: string; support?: SupportKind };

const POST_PHOTOS = "post-photos";
const SIGNED_FOR = 3600;
const at = (iso: string) => Date.parse(iso);

type MemberRow = { id: string; first_name: string; username: string | null; avatar_path: string | null; relation: string };
const toMember = (r: MemberRow): Member => ({ id: r.id, firstName: r.first_name, username: r.username, avatarPath: r.avatar_path, relation: r.relation as Relation });

async function callSquad<T>(db: Db, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.functions.invoke<T>("squad", { body });
  if (error || !data) throw failedCall(error);
  return data;
}

// ---------------------------------------------------------------- Friends

export async function listSquadPeople(db: Db): Promise<SquadPerson[]> {
  const rows = unwrapRpc(await db.rpc("squad_people"));
  return rows.map((r) => ({ ...toMember(r), level: r.level, streak: r.streak, weeklyXp: r.weekly_xp, leagueTier: r.league_tier ?? null, since: at(r.since), nudged: r.nudged, nudgedMeAt: r.nudged_me_at ? at(r.nudged_me_at) : null }));
}

export async function searchMembers(db: Db, term: string): Promise<Member[]> {
  return unwrapRpc(await db.rpc("search_members", { term })).map(toMember);
}

/** The member a friend code belongs to, or null. */
export async function memberByCode(db: Db, code: string): Promise<Member | null> {
  const row = unwrapRpc(await db.rpc("member_by_code", { code }))[0];
  return row ? toMember(row) : null;
}

/** 'accepted' when they had already asked. */
export async function sendFriendRequest(db: Db, id: string): Promise<"pending" | "accepted"> {
  return unwrapRpc(await db.rpc("send_friend_request", { target: id })) as "pending" | "accepted";
}

export async function acceptFriendRequest(db: Db, id: string): Promise<boolean> {
  return unwrapRpc(await db.rpc("accept_friend_request", { requester: id }));
}

/** Declines a request, takes back your own, or ends a friendship. */
export async function removeFriend(db: Db, id: string): Promise<void> {
  const me = await currentUserId(db);
  unwrapMaybe(await db.from("friendships").delete().or(`and(requester_id.eq.${me},addressee_id.eq.${id}),and(requester_id.eq.${id},addressee_id.eq.${me})`));
}

/** False when they have already had a nudge today. */
export async function nudgeFriend(db: Db, id: string): Promise<boolean> {
  return unwrapRpc(await db.rpc("nudge", { target: id }));
}

export async function blockMember(db: Db, id: string): Promise<void> {
  const me = await currentUserId(db);
  const { error } = await db.from("blocks").insert({ user_id: me, blocked_id: id });
  if (error && error.code !== "23505") throw memberErrorFrom(error, "table");
}

export async function unblockMember(db: Db, id: string): Promise<void> {
  const me = await currentUserId(db);
  unwrapMaybe(await db.from("blocks").delete().eq("user_id", me).eq("blocked_id", id));
}

export async function listBlocked(db: Db): Promise<Array<{ id: string; firstName: string; username: string | null }>> {
  return unwrapRpc(await db.rpc("blocked_members")).map((r) => ({ id: r.id, firstName: r.first_name, username: r.username }));
}

export async function reportItem(db: Db, kind: "member" | "post" | "comment" | "message" | "group", id: string, reason: ReportReason, details = ""): Promise<void> {
  unwrapRpcMaybe(await db.rpc("report_item", { what: kind, subject: id, why: reason, details }));
}

// ---------------------------------------------------------------- League

/** This week's league, or null until the member earns XP this week. */
export async function getMyLeague(db: Db): Promise<MyLeague | null> {
  const rows = unwrapRpc(await db.rpc("my_league"));
  const first = rows[0];
  if (!first) return null;
  return {
    tier: first.tier, startsAt: at(first.starts_at), endsAt: at(first.ends_at), size: first.size,
    members: rows.map((r) => ({ key: r.member_key, userId: r.user_id, firstName: r.first_name, username: r.username ?? null, avatarPath: r.avatar_path, weeklyXp: r.weekly_xp, reachedAt: at(r.reached_at), joinedAt: at(r.joined_at), rank: r.rank, isMe: r.is_me, isFriend: r.is_friend })),
  };
}

export async function getLastLeague(db: Db): Promise<LastLeague | null> {
  const row = unwrapRpc(await db.rpc("my_last_league"))[0];
  return row ? { weekKey: row.week_key, tier: row.tier, rank: row.rank, size: row.size ?? null, outcome: row.outcome } : null;
}

// ---------------------------------------------------------------- Feed

export async function listFeed(db: Db, opts: { before?: number; limit?: number } = {}): Promise<SquadPost[]> {
  return toPosts(unwrapRpc(await db.rpc("squad_feed", { ...(opts.before ? { before: new Date(opts.before).toISOString() } : {}), max_posts: opts.limit ?? 20 })));
}

export async function getPost(db: Db, id: string): Promise<SquadPost | null> {
  return toPosts(unwrapRpc(await db.rpc("squad_feed", { only_post: id, max_posts: 1 })))[0] ?? null;
}

type FeedRow = NonNullable<Awaited<ReturnType<typeof feedRows>>["data"]>[number];
const feedRows = (db: Db) => db.rpc("squad_feed", {});
function toPosts(rows: FeedRow[]): SquadPost[] {
  return rows.map((r) => ({
    id: r.id, userId: r.user_id, firstName: r.first_name, username: r.username, avatarPath: r.avatar_path,
    title: r.title, caption: r.caption, visibility: r.visibility as PostVisibility, workout: r.workout as unknown as SharedWorkout, createdAt: at(r.created_at),
    photos: r.photos as unknown as PostPhoto[], likes: r.likes, liked: r.liked, likedBy: r.liked_by, comments: r.comments,
  }));
}

/** Links to photos that work for an hour. A path the member may not see is left out. */
export async function signPaths(db: Db, bucket: "post-photos" | "avatars", paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await db.storage.from(bucket).createSignedUrls(paths, SIGNED_FOR);
  if (error) throw memberErrorFrom(error, "table");
  return Object.fromEntries(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
}

/** Uploads a photo for a post about to be made, and returns its path. The post strips it and deletes this copy. */
export async function uploadPostPhoto(db: Db, id: string, jpeg: ArrayBuffer): Promise<string> {
  const path = `${await currentUserId(db)}/in-${id}.jpg`;
  const { error } = await db.storage.from(POST_PHOTOS).upload(path, jpeg, { contentType: "image/jpeg" });
  if (error) throw new MemberError(t("errors:api.photoNotUploadedA"));
  return path;
}

export async function createPost(db: Db, post: { workoutId: string; title: string; caption: string; visibility: PostVisibility; photos: string[] }): Promise<SquadSaved> {
  return callSquad<SquadSaved>(db, { action: "post", ...post });
}

export async function setPostVisibility(db: Db, id: string, visibility: PostVisibility): Promise<void> {
  unwrapMaybe(await db.from("posts").update({ visibility }).eq("id", id));
}

export async function deletePost(db: Db, id: string): Promise<void> {
  await callSquad(db, { action: "delete-post", postId: id });
}

/** True when this workout is already a post. */
export async function postOfWorkout(db: Db, workoutId: string): Promise<string | null> {
  const me = await currentUserId(db);
  return unwrapMaybe(await db.from("posts").select("id").eq("user_id", me).eq("workout_id", workoutId).maybeSingle())?.id ?? null;
}

export async function setLiked(db: Db, postId: string, liked: boolean): Promise<void> {
  const me = await currentUserId(db);
  if (!liked) return void unwrapMaybe(await db.from("post_likes").delete().eq("post_id", postId).eq("user_id", me));
  const { error } = await db.from("post_likes").insert({ post_id: postId });
  if (error && error.code !== "23505") throw memberErrorFrom(error, "table");
}

export async function listComments(db: Db, postId: string): Promise<SquadComment[]> {
  return unwrapRpc(await db.rpc("squad_comments", { post: postId })).map((r) => ({ id: r.id, userId: r.user_id, firstName: r.first_name, avatarPath: r.avatar_path, body: r.body, createdAt: at(r.created_at), canDelete: r.can_delete }));
}

export async function addComment(db: Db, postId: string, body: string): Promise<SquadSaved> {
  return callSquad<SquadSaved>(db, { action: "comment", postId, body });
}

export async function deleteComment(db: Db, id: string): Promise<void> {
  unwrapMaybe(await db.from("post_comments").delete().eq("id", id));
}

/** Hides a post or a comment from your own Squad. */
export async function hideItem(db: Db, item: { postId: string } | { commentId: string }): Promise<void> {
  const { error } = await db.from("hidden_items").insert("postId" in item ? { post_id: item.postId } : { comment_id: item.commentId });
  if (error && error.code !== "23505") throw memberErrorFrom(error, "table");
}
