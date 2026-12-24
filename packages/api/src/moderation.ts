// The moderation queue, for admins only (the database checks public.admins on every call), and the member's own
// warnings and pause. supabase/migrations/20261219130000_moderation.sql.
import type { QueueAction } from "@4core/core/moderation";
import { currentUserId, unwrapMaybe, unwrapRpc, unwrapRpcMaybe, type Db } from "./client";
import { takeDownShareLink } from "./share-links";
import { callSquad } from "./squad-call";

export type QueueItem = {
  source: "held" | "report"; id: string; kind: string; memberId: string | null; memberName: string | null; memberUsername: string | null;
  content: Record<string, unknown>; reasons: string[]; urgent: boolean; support: boolean; reports: number; status: "open" | "dismissed" | "actioned";
  at: number; warnings: number; suspendedUntil: number | null;
  /** A held item sent again by the same member within 10 minutes counts here, rather than as a new item. */
  repeats: number;
};
export type LoggedAction = { id: string; adminName: string | null; action: QueueAction; source: "held" | "report" | "share_link"; itemId: string; kind: string | null; memberName: string | null; note: string; at: number };

export async function amIAdmin(db: Db): Promise<boolean> {
  const { data, error } = await db.rpc("am_i_admin");
  return !error && data === true;
}

export async function getModerationQueue(db: Db, includeClosed = false): Promise<QueueItem[]> {
  return unwrapRpc(await db.rpc("moderation_queue", { include_closed: includeClosed })).map((r) => ({
    source: r.source as QueueItem["source"], id: r.id, kind: r.kind, memberId: r.member_id, memberName: r.member_name, memberUsername: r.member_username,
    content: (r.content ?? {}) as Record<string, unknown>, reasons: r.reasons ?? [], urgent: r.urgent, support: r.support, reports: r.reports,
    status: r.status as QueueItem["status"], at: Date.parse(r.created_at), warnings: r.warnings, suspendedUntil: r.suspended_until ? Date.parse(r.suspended_until) : null,
    repeats: r.repeats ?? 1,
  }));
}

export async function moderate(db: Db, item: Pick<QueueItem, "source" | "id"> & { kind?: string }, action: QueueAction, note = ""): Promise<void> {
  // A reported public link comes down through the squad function, which also removes its picture.
  if (action === "delete" && item.source === "report" && item.kind === "share_link") return takeDownShareLink(db, { reportId: item.id }, note);
  unwrapRpcMaybe(await db.rpc("moderate", { source: item.source, item: item.id, action, note }));
}

export async function getModerationLog(db: Db): Promise<LoggedAction[]> {
  return unwrapRpc(await db.rpc("moderation_log")).map((r) => ({
    id: r.id, adminName: r.admin_name, action: r.action as QueueAction, source: r.source as LoggedAction["source"], itemId: r.item_id, kind: r.kind ?? null, memberName: r.member_name, note: r.note, at: Date.parse(r.created_at),
  }));
}

/** A held photo, for an admin: a link that works for 5 minutes. Never for suspected child abuse material. */
export async function heldPhotoLink(db: Db, itemId: string): Promise<string | null> {
  const r = await callSquad<{ ok: boolean; url?: string }>(db, { action: "held-photo", itemId });
  return r.ok && r.url ? r.url : null;
}

/** The member's own notices: an unseen warning and a pause. */
export async function getSquadNotices(db: Db): Promise<{ warningId: string | null; warning: string | null; suspendedUntil: number | null }> {
  const r = unwrapRpc(await db.rpc("my_squad_notices"))[0];
  return { warningId: r?.warning_id ?? null, warning: r?.warning ?? null, suspendedUntil: r?.suspended_until ? Date.parse(r.suspended_until) : null };
}

export async function markWarningSeen(db: Db, warningId: string): Promise<void> {
  const me = await currentUserId(db);
  unwrapMaybe(await db.from("member_warnings").update({ seen_at: new Date().toISOString() }).eq("id", warningId).eq("user_id", me));
}
