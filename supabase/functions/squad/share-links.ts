// Public share links (packages/core/src/share-links.ts): make one for a share card, or delete one. Through the squad
// function because a link puts a picture and words in front of anyone, so it takes the same path as a post photo:
// the word filter and AI moderation for the words, metadata stripped and AI image moderation for the picture, and
// anything flagged held for the moderation queue. Nothing unchecked reaches a public page: without the moderation
// key, only test accounts may make a link (so the local stack can be tested), marked 'unchecked'.
import { stripJpeg } from "../../../packages/core/src/jpeg.ts";
import { isTestData } from "../../../packages/core/src/moderation.ts";
import {
  SHARE_IMAGE_MAX_BYTES,
  SHARE_LINK_RANDOM_BYTES,
  SHARE_LINK_REFUSALS,
  cleanShareLinkInput,
  isShareImageSize,
  isShareLinkId,
  shareLinkId,
  shareLinkName,
  shareLinkRateLimit,
  shareLinkRefusal,
  shareLinkUrl,
  shareLinkWords,
} from "../../../packages/core/src/share-links.ts";
import { aiConfigured, checkImageWithAi } from "../_shared/ai-moderation.ts";
import { json } from "../_shared/http.ts";
import { t } from "../_shared/i18n.ts";
import { checkWords, hold, member, no, type Admin, type Body, type Checked, type Me } from "./common.ts";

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

export async function makeShareLink(admin: Admin, me: Me, body: Body): Promise<Response> {
  const input = cleanShareLinkInput(body);
  const who = await member(admin, me.id);
  // The age rule first: an under 18 is told the same thing whatever they sent.
  const early = shareLinkRefusal({ age: who.age, kind: body["kind"], card: body["card"], suspended: who.suspended, source: null });
  if (early) return no(SHARE_LINK_REFUSALS[early](), { code: early });
  if (!input) return json({ error: t("errors:server.tryAgain") }, 400);

  // The rate limit, before any work. Deleted links count, so delete-and-remake does not get round it.
  const since = (ms: number) => admin.from("share_links").select("id", { count: "exact", head: true }).eq("user_id", me.id).gt("created_at", new Date(Date.now() - ms).toISOString());
  const [minute, day] = await Promise.all([since(60_000), since(86_400_000)]);
  const limited = shareLinkRateLimit({ lastMinute: minute.count ?? 0, lastDay: day.count ?? 0 });
  if (limited) return no(SHARE_LINK_REFUSALS[limited](), { code: limited });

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

  // The words: the title and stats, as others would read them.
  const words = await checkWords(shareLinkWords(input), 1000, who.age, "post");
  if (!words.ok) {
    const refused = words as Extract<Checked, { ok: false }>;
    if (refused.held) await hold(admin, { kind: "post", userId: me.id, targetId: input.workoutId, content: { link: true, title: input.title, stats: input.stats }, verdict: refused.held });
    return no(SHARE_LINK_REFUSALS.held(), { code: "held", ...(refused.support ? { support: refused.support } : {}) });
  }

  const ai = await checkImageWithAi(stripped.bytes);
  if (ai.unavailable) return no(SHARE_LINK_REFUSALS.checkFailed(), { code: "checkFailed" });
  if (ai.held) {
    const kept = ai.urgent ? null : `held/${crypto.randomUUID()}.jpg`;
    if (kept) await admin.storage.from(HELD_BUCKET).upload(kept, stripped.bytes, { contentType: "image/jpeg" });
    await hold(admin, { kind: "photo", userId: me.id, targetId: input.workoutId, content: { path: kept, link: true }, verdict: ai });
    return no(SHARE_LINK_REFUSALS.held(), { code: "held", ...(ai.support ? { support: ai.support } : {}) });
  }

  const profile = await admin.from("profiles").select("first_name").eq("id", me.id).single();
  if (profile.error) throw new Error(profile.error.message);
  const id = shareLinkId(crypto.getRandomValues(new Uint8Array(SHARE_LINK_RANDOM_BYTES)));
  const path = `${id}.jpg`;
  const up = await admin.storage.from(SHARE_BUCKET).upload(path, stripped.bytes, { contentType: "image/jpeg", cacheControl: "300" });
  if (up.error) throw new Error(up.error.message);
  const row = await admin.from("share_links").insert({
    id,
    user_id: me.id,
    kind: input.kind,
    card: input.card,
    workout_id: input.workoutId,
    first_name: shareLinkName(profile.data.first_name as string | null, who.age),
    title: input.title,
    stats: input.stats,
    image_path: path,
    width: stripped.width,
    height: stripped.height,
    moderation: ai.mark === "ai" && words.mark === "ai" ? "ai" : ai.mark,
  });
  if (row.error) {
    await admin.storage.from(SHARE_BUCKET).remove([path]);
    throw new Error(row.error.message);
  }
  return json({ ok: true, id, url: shareLinkUrl(id) });
}

/** Deletes the member's own link: the page says it has been removed, and the picture is gone. Safe to repeat. */
export async function deleteShareLink(admin: Admin, me: Me, body: Body): Promise<Response> {
  const id = body["id"];
  if (!isShareLinkId(id)) return json({ error: t("errors:server.tryAgain") }, 400);
  const link = await admin.from("share_links").select("id, image_path, deleted_at").eq("id", id).eq("user_id", me.id).maybeSingle();
  if (link.error) throw new Error(link.error.message);
  // Not theirs, or not there: the same answer, so nobody learns whose a link is.
  if (!link.data) return no(t("errors:server.tryAgain"), { code: "missing" });
  if (!link.data.deleted_at) {
    const done = await admin.from("share_links").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("user_id", me.id);
    if (done.error) throw new Error(done.error.message);
  }
  const removed = await admin.storage.from(SHARE_BUCKET).remove([link.data.image_path as string]);
  if (removed.error) throw new Error(removed.error.message);
  return json({ ok: true });
}
