// Public share links (packages/core/src/share-links.ts): make one for a share card, delete one, or (admins) take one
// down. Through the squad function because a link puts a picture and words in front of anyone, so it takes the same
// path as a post photo: the word filter and AI moderation for the words, metadata stripped and AI image moderation for
// the picture, and anything flagged held for the moderation queue. Nothing unchecked reaches a public page: without
// the moderation key, only test accounts may make a link (so the local stack can be tested), marked 'unchecked'.
//
// Off unless the environment setting PUBLIC_SHARE_LINKS is "on" (SHARE_LINKS_SWITCH): until then nothing is made,
// whatever an app sends, and the share-page function shows no page or picture. Deleting and taking down always work.
// The pictures are in a private bucket: only the share-page function serves them, after checking the link is live.
import { stripJpeg } from "../../../packages/core/src/jpeg.ts";
import { isTestData, moderateText } from "../../../packages/core/src/moderation.ts";
import {
  SHARE_IMAGE_MAX_BYTES,
  SHARE_LINK_RANDOM_BYTES,
  SHARE_LINK_REFUSALS,
  SHARE_LINKS_A_DAY,
  SHARE_LINKS_A_MINUTE,
  SHARE_LINKS_LIVE_MAX,
  SHARE_LINKS_SWITCH,
  cleanShareLinkInput,
  isShareImageSize,
  isShareLinkId,
  shareLinkId,
  publicLinkName,
  shareLinkName,
  shareLinkRefusal,
  shareLinksSwitchOn,
  shareLinkUrl,
  shareLinkWords,
  type ShareLinkClaimRefusal,
  type ShareLinkInput,
  type ShareLinkStat,
} from "../../../packages/core/src/share-links.ts";
import { aiConfigured, checkImageWithAi, checkTextWithAi } from "../_shared/ai-moderation.ts";
import { json } from "../_shared/http.ts";
import { t } from "../_shared/i18n.ts";
import { checkWords, hold, isUuid, member, no, raiseSupport, type Admin, type Body, type Checked, type Me } from "./common.ts";

export const SHARE_BUCKET = "share-cards";
/** Held pictures go where post photos are held: a folder no member can reach. */
const HELD_BUCKET = "post-photos";

function fromBase64(x: unknown): Uint8Array | null {
  if (typeof x !== "string" || !x || x.length > Math.ceil((SHARE_IMAGE_MAX_BYTES * 4) / 3) + 8) return null;
  try {
    const raw = atob(x.replace(/^data:image\/jpeg;base64,/, ""));
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/** The word filter's version of one line (mild words starred), as posts save theirs. Null if it would be stopped. */
function filtered(text: string, age: number): string | null {
  if (!text) return "";
  const r = moderateText(text, age);
  return r.ok ? r.text : null;
}

/**
 * Takes the pictures of links deleted in the database (a deleted workout, a reported link deleted from the queue) out
 * of storage. Storage cannot be changed from SQL, so the squad function does it, a few at a time, on every link action.
 */
export async function sweepSharePictures(admin: Admin): Promise<void> {
  const due = await admin.from("share_links").select("id, image_path").not("deleted_at", "is", null).is("picture_removed_at", null).limit(50);
  if (due.error || !due.data?.length) return;
  const removed = await admin.storage.from(SHARE_BUCKET).remove(due.data.map((l) => l.image_path as string));
  if (removed.error) return console.error("Could not sweep share pictures", removed.error.message);
  await admin.from("share_links").update({ picture_removed_at: new Date().toISOString() }).in("id", due.data.map((l) => l.id as string));
}

export async function makeShareLink(admin: Admin, me: Me, body: Body): Promise<Response> {
  if (!shareLinksSwitchOn(Deno.env.get(SHARE_LINKS_SWITCH))) return no(SHARE_LINK_REFUSALS.off(), { code: "off" });
  const input = cleanShareLinkInput(body);
  const who = await member(admin, me.id);
  // The age rule first: an under 18 is told the same thing whatever they sent.
  const early = shareLinkRefusal({ age: who.age, kind: body["kind"], card: body["card"], suspended: who.suspended, source: null });
  if (early) return no(SHARE_LINK_REFUSALS[early](), { code: early });
  if (!input) return json({ error: t("errors:server.tryAgain") }, 400);

  // The rate limit, claimed before any work, under a lock in the database. Every attempt counts, refused ones too, and
  // one still being made counts towards the live-link cap until it is settled here.
  const claim = await admin.rpc("claim_share_link", { p_user: me.id, p_per_minute: SHARE_LINKS_A_MINUTE, p_per_day: SHARE_LINKS_A_DAY, p_live_max: SHARE_LINKS_LIVE_MAX });
  if (claim.error) throw new Error(claim.error.message);
  const claimed = claim.data as { ok: boolean; reason?: ShareLinkClaimRefusal; attempt?: string };
  if (!claimed.ok) {
    const reason = claimed.reason ?? "slowDown";
    return no(SHARE_LINK_REFUSALS[reason](), { code: reason });
  }
  try {
    return await makeClaimed(admin, me, body, input, who);
  } finally {
    if (claimed.attempt) {
      const settled = await admin.from("share_link_attempts").update({ settled_at: new Date().toISOString() }).eq("id", claimed.attempt);
      if (settled.error) console.error("Could not settle a share link attempt", settled.error.message);
    }
  }
}

async function makeClaimed(admin: Admin, me: Me, body: Body, input: ShareLinkInput, who: { age: number }): Promise<Response> {
  // A workout card: the member's own finished workout, and never one from Strava.
  if (input.kind === "workout") {
    const workout = await admin.from("workouts").select("imported_from, cardio_sessions(source)").eq("id", input.workoutId!).eq("user_id", me.id).not("finished_at", "is", null).maybeSingle();
    if (workout.error) throw new Error(workout.error.message);
    if (!workout.data) return no(t("errors:server.workoutNotSaved"), { code: "workout" });
    const sources = [workout.data.imported_from as string | null, ...((workout.data.cardio_sessions as Array<{ source?: string | null }> | null) ?? []).map((c) => c.source ?? null)];
    const refusal = sources.map((source) => shareLinkRefusal({ age: who.age, kind: input.kind, card: input.card, source })).find(Boolean);
    if (refusal) return no(SHARE_LINK_REFUSALS[refusal](), { code: refusal });
  }

  // The picture: a whole card, a JPEG, small, stripped of everything but the picture.
  const bytes = fromBase64(body["image"]);
  if (!bytes || bytes.length > SHARE_IMAGE_MAX_BYTES) return no(SHARE_LINK_REFUSALS.image(), { code: "image" });
  const stripped = stripJpeg(bytes);
  if (!stripped.ok || !isShareImageSize(stripped.width, stripped.height)) return no(SHARE_LINK_REFUSALS.image(), { code: "image" });

  const author = await admin.auth.admin.getUserById(me.id);
  if (!aiConfigured() && !isTestData(author.data.user?.app_metadata)) return no(SHARE_LINK_REFUSALS.checkFailed(), { code: "checkFailed" });

  // The words: the title and stats, as others would read them, checked together and saved as the filter leaves them.
  const words = await checkWords(shareLinkWords(input), 1000, who.age, "post");
  if (!words.ok) {
    const refused = words as Extract<Checked, { ok: false }>;
    if (refused.held) await hold(admin, { kind: "post", userId: me.id, targetId: input.workoutId, content: { link: true, title: input.title, stats: input.stats }, verdict: refused.held });
    return no(SHARE_LINK_REFUSALS.held(), { code: "held", ...(refused.support ? { support: refused.support } : {}) });
  }
  const title = filtered(input.title, who.age);
  const stats = input.stats.map((s) => ({ id: s.id, label: filtered(s.label, who.age), value: filtered(s.value, who.age) }));
  if (title === null || stats.some((s) => s.label === null || s.value === null)) return no(SHARE_LINK_REFUSALS.held(), { code: "held" });

  const ai = await checkImageWithAi(stripped.bytes);
  if (ai.unavailable) return no(SHARE_LINK_REFUSALS.checkFailed(), { code: "checkFailed" });
  if (ai.held) {
    const kept = ai.urgent ? null : `held/${crypto.randomUUID()}.jpg`;
    if (kept) await admin.storage.from(HELD_BUCKET).upload(kept, stripped.bytes, { contentType: "image/jpeg" });
    await hold(admin, { kind: "photo", userId: me.id, targetId: input.workoutId, content: { path: kept, link: true }, verdict: ai });
    return no(SHARE_LINK_REFUSALS.held(), { code: "held", ...(ai.support ? { support: ai.support } : {}) });
  }

  // The first name, as on the card, only if the word filter passes it as it is and AI moderation does not flag it.
  // Otherwise the link is still made, with no name: the page uses its no-name words.
  const profile = await admin.from("profiles").select("first_name").eq("id", me.id).single();
  if (profile.error) throw new Error(profile.error.message);
  const shown = shareLinkName(profile.data.first_name as string | null, who.age);
  const nameAi = shown && aiConfigured() ? await checkTextWithAi(shown) : null;
  const firstName = publicLinkName(shown, who.age, Boolean(nameAi?.held || nameAi?.unavailable));
  const id = shareLinkId(crypto.getRandomValues(new Uint8Array(SHARE_LINK_RANDOM_BYTES)));
  const path = `${id}.jpg`;
  const up = await admin.storage.from(SHARE_BUCKET).upload(path, stripped.bytes, { contentType: "image/jpeg", cacheControl: "60" });
  if (up.error) throw new Error(up.error.message);
  const row = await admin
    .from("share_links")
    .insert({
      id,
      user_id: me.id,
      kind: input.kind,
      card: input.card,
      workout_id: input.workoutId,
      first_name: firstName,
      title,
      stats: stats as ShareLinkStat[],
      image_path: path,
      width: stripped.width,
      height: stripped.height,
      moderation: ai.mark === "ai" && words.mark === "ai" ? "ai" : ai.mark,
    })
    .select("ref")
    .single();
  if (row.error) {
    await admin.storage.from(SHARE_BUCKET).remove([path]);
    throw new Error(row.error.message);
  }
  // Words that suggest someone may be struggling go up, as a post's do. The link stays, as the post would.
  if (words.support) await raiseSupport(admin, "share_link", row.data.ref as string, me.id, { link: id, title, stats: stats.map((s) => `${s.label} ${s.value}`).join(", ") }, words.support);
  await sweepSharePictures(admin);
  return json({ ok: true, id, url: shareLinkUrl(id), ...(words.support ? { support: words.support } : {}) });
}

/** Deletes the member's own link: the page says the link isn’t working, and the picture is gone. Safe to repeat. */
export async function deleteShareLink(admin: Admin, me: Me, body: Body): Promise<Response> {
  const id = body["id"];
  if (!isShareLinkId(id)) return json({ error: t("errors:server.tryAgain") }, 400);
  const link = await admin.from("share_links").select("id, image_path, deleted_at").eq("id", id).eq("user_id", me.id).maybeSingle();
  if (link.error) throw new Error(link.error.message);
  // Not theirs, or not there: the same answer, so nobody learns whose a link is.
  if (!link.data) return no(t("errors:server.tryAgain"), { code: "missing" });
  await removeLink(admin, link.data.id as string, link.data.image_path as string);
  await sweepSharePictures(admin);
  return json({ ok: true });
}

async function removeLink(admin: Admin, id: string, imagePath: string) {
  const now = new Date().toISOString();
  const done = await admin.from("share_links").update({ deleted_at: now }).eq("id", id).is("deleted_at", null);
  if (done.error) throw new Error(done.error.message);
  const removed = await admin.storage.from(SHARE_BUCKET).remove([imagePath]);
  if (removed.error) throw new Error(removed.error.message);
  await admin.from("share_links").update({ picture_removed_at: now }).eq("id", id);
}

/** The link id from an id or a whole address (https://app.4corefuel.com/s/<id>), as an admin may paste either. */
const linkIdFrom = (x: unknown) => {
  const raw = typeof x === "string" ? x.trim() : "";
  const id = raw.split(/[/?#]/).filter(Boolean).find((part) => isShareLinkId(part)) ?? raw;
  return isShareLinkId(id) ? id : null;
};

/**
 * For an admin: takes a link down, from a report email (the link or its id) or from a reported link in the queue
 * (reportId). The page then says the link isn’t working, the picture is gone, and the action is in the moderation log.
 */
async function adminCheck(admin: Admin, me: Me): Promise<Response | null> {
  const isAdmin = await admin.from("admins").select("user_id").eq("user_id", me.id).maybeSingle();
  if (isAdmin.error) {
    console.error("Could not check admin", isAdmin.error.message);
    return json({ error: t("errors:server.tryAgain") }, 500);
  }
  return isAdmin.data ? null : json({ error: t("errors:server.notAllowed") }, 403);
}

/**
 * For an admin, before a takedown: the live link at this address or id, with its first name, title and a picture
 * link that works for 5 minutes, so the admin sees what they are taking down. Found whatever the server switch.
 */
export async function lookUpShareLink(admin: Admin, me: Me, body: Body): Promise<Response> {
  const refused = await adminCheck(admin, me);
  if (refused) return refused;
  const id = linkIdFrom(body["id"]);
  if (!id) return no(t("screens:settings.moderation.takeDownNotFound"), { code: "missing" });
  const link = await admin.from("share_links").select("id, first_name, title, image_path").eq("id", id).is("deleted_at", null).maybeSingle();
  if (link.error) throw new Error(link.error.message);
  if (!link.data) return no(t("screens:settings.moderation.takeDownNotFound"), { code: "missing" });
  const signed = await admin.storage.from(SHARE_BUCKET).createSignedUrl(link.data.image_path as string, 300);
  return json({ ok: true, id, name: link.data.first_name ?? null, title: link.data.title ?? "", imageUrl: signed.data?.signedUrl ?? null });
}

export async function takeDownShareLink(admin: Admin, me: Me, body: Body): Promise<Response> {
  const refused = await adminCheck(admin, me);
  if (refused) return refused;
  const note = typeof body["note"] === "string" ? body["note"].slice(0, 300) : "";
  const reportId = isUuid(body["reportId"]) ? body["reportId"] : null;
  let query = admin.from("share_links").select("id, ref, user_id, image_path, deleted_at");
  let report: { id: string; subject_id: string } | null = null;
  if (reportId) {
    const r = await admin.from("reports").select("id, subject_id").eq("id", reportId).eq("kind", "share_link").maybeSingle();
    if (r.error) throw new Error(r.error.message);
    if (!r.data) return no(t("errors:server.whichItem"), { code: "missing" });
    report = r.data as { id: string; subject_id: string };
    query = query.eq("ref", report.subject_id);
  } else {
    const id = linkIdFrom(body["id"]);
    if (!id) return no(t("errors:server.whichItem"), { code: "missing" });
    query = query.eq("id", id);
  }
  const link = await query.maybeSingle();
  if (link.error) throw new Error(link.error.message);
  if (!link.data) return no(t("errors:server.whichItem"), { code: "missing" });
  const already = Boolean(link.data.deleted_at);
  await removeLink(admin, link.data.id as string, link.data.image_path as string);
  if (report) {
    const closed = await admin.from("reports").update({ status: "actioned" }).eq("kind", "share_link").eq("subject_id", report.subject_id);
    if (closed.error) throw new Error(closed.error.message);
  }
  if (!already || report) {
    const logged = await admin.from("moderation_actions").insert({
      admin_id: me.id,
      action: "delete",
      source: report ? "report" : "share_link",
      item_id: report ? report.id : (link.data.ref as string),
      member_id: link.data.user_id,
      note,
    });
    if (logged.error) throw new Error(logged.error.message);
  }
  await sweepSharePictures(admin);
  return json({ ok: true, already });
}
