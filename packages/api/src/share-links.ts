// Public share links (rules in packages/core/src/share-links.ts). Made and deleted through the squad edge function,
// which checks the picture and the words before anything is public. A member reads their own links here; the public
// reads only through the share-page edge function, from the site. The pictures are in a private bucket. Every throw
// is a MemberError: its words are the squad function's own, from the language files, or our general words.
import { SHARE_LINKS_LIVE_MAX, shareLinkUrl, type ShareLinkInput } from "@4core/core/share-links";
import { currentUserId, MemberError, unwrap, type Db } from "./client";
import { callSquad, TRY_AGAIN } from "./squad-call";

export type ShareLinkResult = { ok: true; id: string; url: string } | { ok: false; reason: string; code?: string; support?: string | null };

/** Makes a public link for a card. `image` is the card as a JPEG, base64. */
export async function makeShareLink(db: Db, input: ShareLinkInput & { image: string }): Promise<ShareLinkResult> {
  const answer = await callSquad<ShareLinkResult | { error: string }>(db, { action: "share-link", ...input });
  if ("error" in answer) return { ok: false, reason: answer.error || TRY_AGAIN() };
  return answer;
}

/** Deletes one of the member's links. The page then says the link isn't working, and the picture stops loading. */
export async function deleteShareLink(db: Db, id: string): Promise<void> {
  const answer = await callSquad<{ ok: boolean; reason?: string } | { error: string }>(db, { action: "delete-share-link", id });
  if ("error" in answer || !answer.ok) throw new MemberError(("reason" in answer && answer.reason) || TRY_AGAIN());
}

/**
 * For an admin: takes a public link down, by its address or id (from a report email), or by a reported link in the
 * moderation queue. The page says the link isn't working, the picture is gone and the moderation log has it.
 */
export async function takeDownShareLink(db: Db, target: { link: string } | { reportId: string }, note = ""): Promise<void> {
  const answer = await callSquad<{ ok: boolean; reason?: string } | { error: string }>(db, {
    action: "take-down-share-link",
    ...("link" in target ? { id: target.link } : { reportId: target.reportId }),
    note,
  });
  if ("error" in answer || !answer.ok) throw new MemberError(("reason" in answer && answer.reason) || ("error" in answer && answer.error) || TRY_AGAIN());
}

/** For an admin, before a takedown: what is at that link, with a picture link that works for 5 minutes. */
export type ShareLinkLookUp = { ok: true; id: string; name: string | null; title: string; imageUrl: string | null } | { ok: false; reason: string };

/** For an admin: looks a link up by its address or id (from a report email), so they see it before taking it down. */
export async function lookUpShareLink(db: Db, link: string): Promise<ShareLinkLookUp> {
  const answer = await callSquad<ShareLinkLookUp | { error: string }>(db, { action: "look-up-share-link", id: link });
  if ("error" in answer) throw new MemberError(answer.error || TRY_AGAIN());
  return answer;
}

export type SharedLink = { id: string; url: string; imageUrl: string; kind: string; card: string; title: string; createdAt: string };

/**
 * The member's live links, newest first, with a thumbnail link that works for an hour (the bucket is private: a
 * member may read only their own live links' pictures). Never more than SHARE_LINKS_LIVE_MAX (the squad function
 * refuses another), so this one page is all of them.
 */
export async function listShareLinks(db: Db): Promise<SharedLink[]> {
  const id = await currentUserId(db);
  const rows = unwrap(await db.from("share_links").select("id, kind, card, title, image_path, created_at").eq("user_id", id).is("deleted_at", null).order("created_at", { ascending: false }).limit(SHARE_LINKS_LIVE_MAX));
  const signed = rows.length ? await db.storage.from("share-cards").createSignedUrls(rows.map((r) => r.image_path), 3600) : { data: [] };
  const urls = new Map((signed.data ?? []).map((x) => [x.path, x.signedUrl]));
  return rows.map((r) => ({
    id: r.id,
    url: shareLinkUrl(r.id),
    imageUrl: urls.get(r.image_path) ?? "",
    kind: r.kind,
    card: r.card,
    title: r.title,
    createdAt: r.created_at,
  }));
}
