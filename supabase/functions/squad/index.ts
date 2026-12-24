// POST with the user's access token: { action, ... }. Everything a member writes or uploads for others to see comes
// through here: posts, comments, group names and descriptions, chat messages, and public share links (share-links.ts). Each is checked before anyone sees
// it: the UK word filter first (packages/core/src/moderation.ts), then AI moderation (_shared/ai-moderation.ts).
// Anything flagged is held in the moderation queue, not posted, and the sender reads a kind line instead.
// A refusal the member should read is { ok: false, reason, support? }. support: show them where to find help.
import { BIO_MAX, CAPTION_MAX, COMMENT_MAX, HELD_COPY, NO_PHOTOS_UNDER_16, PHOTOS_MIN_AGE, stravaPostSupport, TITLE_MAX } from "../../../packages/core/src/moderation.ts";
import { stripJpeg } from "../../../packages/core/src/jpeg.ts";
import { isStrava } from "../../../packages/core/src/activity-sources.ts";
import { MAX_POST_PHOTOS, sharedWorkoutFromRows, type SharedWorkoutRows } from "../../../packages/core/src/squad.ts";
import { GROUP_DESCRIPTION_MAX, GROUP_NAME_MAX, GROUPS_A_DAY, GROUPS_PER_MEMBER, isGroupColour, tidyGroupDescription, tidyGroupName } from "../../../packages/core/src/groups.ts";
import { aiConfigured, checkImageWithAi } from "../_shared/ai-moderation.ts";
import { alertSetup, alertTeam } from "../_shared/alerts.ts";
import { adminClient, caller, corsHeaders, json, userClient } from "../_shared/http.ts";
import { checkWords, hold, isUuid, member, no, PAUSED, raiseSupport, refuseWords, text, type Admin, type Body, type Checked, type Me, type Who } from "./common.ts";
import { sendMessage } from "./messages.ts";
import { deleteShareLink, lookUpShareLink, makeShareLink, takeDownShareLink } from "./share-links.ts";
import { t, speaks } from "../_shared/i18n.ts";

const BUCKET = "post-photos";
const POSTS_A_DAY = 20;
const COMMENTS_A_MINUTE = 10;

// ---------------------------------------------------------------- Posts and comments

async function addPost(admin: Admin, me: Me, body: Body): Promise<Response> {
  const { workoutId, photos } = body;
  const visibility = body["visibility"] === "private" ? "private" : body["visibility"] === "groups" ? "groups" : "friends";
  const paths = Array.isArray(photos) ? photos : [];
  if (!isUuid(workoutId)) return json({ error: t("errors:server.whichWorkout") }, 400);
  // Only the caller's own uploads, by the only name they can have.
  const own = new RegExp(`^${me.id}/in-[0-9a-f-]{36}\\.jpg$`);
  if (paths.length > MAX_POST_PHOTOS || new Set(paths).size !== paths.length || !paths.every((p) => typeof p === "string" && own.test(p))) return json({ error: t("errors:server.photosCantBeUsed") }, 400);
  const files = paths as string[];
  const clearUploads = async () => {
    if (files.length) await admin.storage.from(BUCKET).remove(files);
  };
  const refuse = async (reason: string, extra: Record<string, unknown> = {}) => {
    await clearUploads();
    return no(reason, extra);
  };

  const who = await member(admin, me.id);
  if (!who.squadOn) return refuse(t("errors:server.turnSquadOn"));
  if (who.suspended) return refuse(PAUSED());
  if (!who.postsOn) return refuse(t("errors:server.postingOff"));
  if (files.length && who.age < PHOTOS_MIN_AGE) return refuse(NO_PHOTOS_UNDER_16());
  const { count } = await admin.from("posts").select("id", { count: "exact", head: true }).eq("user_id", me.id).gt("created_at", new Date(Date.now() - 86_400_000).toISOString());
  if ((count ?? 0) >= POSTS_A_DAY) return refuse(t("errors:server.tooManyPosts"));

  const [workout, muscles] = await Promise.all([
    admin.from("workouts").select("title, imported_from, duration_min, volume_kg, prs, workout_sets(exercise_position, set_position, exercise_id, exercise_name, weight_kg, reps, done, set_type), cardio_sessions(distance_km)").eq("id", workoutId).eq("user_id", me.id).not("finished_at", "is", null).maybeSingle(),
    admin.from("exercise_muscles").select("exercise_id, region, weight").eq("user_id", me.id),
  ]);
  if (workout.error || muscles.error) throw new Error(workout.error?.message ?? muscles.error?.message);
  // Strava's terms: its data is shown only to the member it belongs to. Refused before the moderation service, the
  // queue or any photo check sees anything, so nothing about a Strava workout goes anywhere or is kept. Only the
  // member's own caption is read, in this function by the local word filter, so someone who may need help still
  // sees where to find it (stravaPostSupport). Nothing is held, reported or sent for it.
  if (workout.data && isStrava((workout.data as { imported_from: string | null }).imported_from)) {
    await clearUploads();
    const support = stravaPostSupport(text(body["caption"]), who.age);
    return no(t("errors:server.stravaPrivate"), support ? { support } : {});
  }

  const rawTitle = text(body["title"]);
  const rawCaption = text(body["caption"]);
  const title = await checkWords(rawTitle, TITLE_MAX, who.age, "post");
  const caption = title.ok ? await checkWords(rawCaption, CAPTION_MAX, who.age, "post") : title;
  if (!title.ok || !caption.ok) {
    await clearUploads();
    // Words suspected of involving a child: the photos are never sent anywhere to be checked.
    return refuseWords(admin, me, (!title.ok ? title : caption) as Extract<Checked, { ok: false }>, "post", workoutId, { title: rawTitle, caption: rawCaption, photos: files.length });
  }

  if (!workout.data) return refuse(t("errors:server.workoutNotSaved"));
  const row = workout.data as unknown as SharedWorkoutRows;
  // A workout or exercise name is the member's own words too, and friends would see it.
  const named = await checkWords([row.title, ...new Set(row.workout_sets.map((s) => s.exercise_name))].join("\n"), 4000, who.age, "post");
  if (!named.ok) {
    await clearUploads();
    if (named.held) await hold(admin, { kind: "post", userId: me.id, targetId: workoutId, content: { names: row.title }, verdict: named.held });
    return no(t("errors:server.workoutNameNotShared"), named.support ? { support: named.support } : {});
  }

  // Photos, before the post: a post never shows with one that did not pass.
  const clean: Array<{ path: string; bytes: Uint8Array; width: number; height: number; mark: string }> = [];
  for (const path of files) {
    const file = await admin.storage.from(BUCKET).download(path);
    const stripped = file.data ? stripJpeg(new Uint8Array(await file.data.arrayBuffer())) : { ok: false as const };
    if (!stripped.ok) return refuse(t("errors:server.onePhotoUnreadable"));
    const ai = await checkImageWithAi(stripped.bytes);
    if (ai.unavailable) return refuse(t("errors:server.photoCheckFailed"));
    if (ai.held) {
      // A copy for the queue, stripped, where no member can reach it. Never for anything that may involve a child.
      const kept = ai.urgent ? null : `held/${crypto.randomUUID()}.jpg`;
      if (kept) await admin.storage.from(BUCKET).upload(kept, stripped.bytes, { contentType: "image/jpeg" });
      await hold(admin, { kind: "photo", userId: me.id, targetId: workoutId, content: { path: kept, caption: caption.text }, verdict: ai });
      return refuse(HELD_COPY.photo, ai.support ? { support: ai.support } : {});
    }
    clean.push({ path: `${me.id}/${crypto.randomUUID()}.jpg`, bytes: stripped.bytes, width: stripped.width, height: stripped.height, mark: ai.mark });
  }

  const saved: string[] = [];
  const undo = async () => {
    if (saved.length) await admin.storage.from(BUCKET).remove(saved);
  };
  for (const c of clean) {
    const { error } = await admin.storage.from(BUCKET).upload(c.path, c.bytes, { contentType: "image/jpeg" });
    if (error) {
      await undo();
      throw new Error(error.message);
    }
    saved.push(c.path);
  }

  const post = await admin.from("posts").insert({ user_id: me.id, workout_id: workoutId, title: title.text || row.title.slice(0, TITLE_MAX) || "Workout", caption: caption.text, visibility, workout: sharedWorkoutFromRows(row, (muscles.data ?? []) as never), moderation: caption.mark }).select("id").single();
  if (post.error) {
    await undo();
    // One post for each workout.
    if (post.error.code === "23505") return refuse(t("errors:server.alreadyPosted"));
    throw new Error(post.error.message);
  }
  if (clean.length) {
    const { error } = await admin.from("post_photos").insert(clean.map((c, position) => ({ user_id: me.id, post_id: post.data.id, position, path: c.path, width: c.width, height: c.height, moderation: c.mark })));
    if (error) {
      await admin.from("posts").delete().eq("id", post.data.id);
      await undo();
      throw new Error(error.message);
    }
  }
  await clearUploads();
  const support = title.support ?? caption.support ?? null;
  if (support) await raiseSupport(admin, "post", post.data.id, me.id, { title: title.text, caption: caption.text }, support);
  return json({ ok: true, id: post.data.id, support });
}

async function addComment(admin: Admin, me: Me, body: Body): Promise<Response> {
  const postId = body["postId"];
  if (!isUuid(postId)) return json({ error: t("errors:server.whichPost") }, 400);
  // As the member: if they cannot see the post, it is not there.
  const post = await userClient(me.token).from("posts").select("id, user_id").eq("id", postId).maybeSingle();
  if (post.error) throw new Error(post.error.message);
  if (!post.data) return no(t("errors:server.postGone"));
  const who = await member(admin, me.id);
  if (!who.squadOn) return no(t("errors:server.turnSquadOn"));
  if (who.suspended) return no(PAUSED());
  if (!who.postsOn) return no(t("errors:server.commentsOff"));
  const { count } = await admin.from("post_comments").select("id", { count: "exact", head: true }).eq("user_id", me.id).gt("created_at", new Date(Date.now() - 60_000).toISOString());
  if ((count ?? 0) >= COMMENTS_A_MINUTE) return no(t("errors:server.slowDown"));
  const raw = text(body["body"]);
  const words = await checkWords(raw, COMMENT_MAX, who.age, "comment");
  if (!words.ok) return refuseWords(admin, me, words, "comment", postId, { body: raw, post: postId });
  if (!words.text) return no(t("errors:server.writeSomething"));
  const { data, error } = await admin.from("post_comments").insert({ user_id: me.id, post_id: postId, body: words.text, moderation: words.mark }).select("id").single();
  if (error) throw new Error(error.message);
  if (post.data.user_id !== me.id) await admin.from("notification_queue").insert({ user_id: post.data.user_id, kind: "comment", payload: { from: me.id, post: postId } });
  if (words.support) await raiseSupport(admin, "comment", data.id, me.id, { body: words.text }, words.support);
  return json({ ok: true, id: data.id, support: words.support });
}

async function deletePost(admin: Admin, me: Me, body: Body): Promise<Response> {
  const postId = body["postId"];
  if (!isUuid(postId)) return json({ error: t("errors:server.whichPost") }, 400);
  const photos = await admin.from("post_photos").select("path").eq("post_id", postId).eq("user_id", me.id);
  if (photos.error) throw new Error(photos.error.message);
  const { error } = await admin.from("posts").delete().eq("id", postId).eq("user_id", me.id);
  if (error) throw new Error(error.message);
  if (photos.data.length) await admin.storage.from(BUCKET).remove(photos.data.map((p) => p.path as string));
  return json({ ok: true });
}

// ---------------------------------------------------------------- Groups

/** A group's name and description, checked as one, so a description cannot carry what a name could not. */
async function groupWords(admin: Admin, me: Me, who: Who, body: Body, groupId: string | null) {
  const name = tidyGroupName(text(body["name"]));
  if (!name) return { refusal: no(t("errors:server.nameTheGroup")) };
  const description = tidyGroupDescription(text(body["description"]));
  const n = await checkWords(name, GROUP_NAME_MAX, who.age, "group");
  const d: Checked = !n.ok ? n : description ? await checkWords(description, GROUP_DESCRIPTION_MAX, who.age, "group") : { ok: true, text: "", mark: n.mark, support: null };
  if (!n.ok || !d.ok) return { refusal: await refuseWords(admin, me, (!n.ok ? n : d) as Extract<Checked, { ok: false }>, "group", groupId, { name, description }) };
  const colour = isGroupColour(body["colour"]) ? body["colour"] : "#5802ae";
  return { name: n.text, description: d.text, colour, mark: d.mark === "ai" && n.mark === "ai" ? "ai" : n.mark };
}

async function createGroup(admin: Admin, me: Me, body: Body): Promise<Response> {
  const who = await member(admin, me.id);
  if (!who.squadOn) return no(t("errors:server.turnSquadOn"));
  if (who.suspended) return no(PAUSED());
  const [made, mine] = await Promise.all([
    admin.from("groups").select("id", { count: "exact", head: true }).eq("created_by", me.id).gt("created_at", new Date(Date.now() - 86_400_000).toISOString()),
    admin.from("group_members").select("id", { count: "exact", head: true }).eq("user_id", me.id),
  ]);
  if ((made.count ?? 0) >= GROUPS_A_DAY) return no(t("errors:server.tooManyGroups"));
  if ((mine.count ?? 0) >= GROUPS_PER_MEMBER) return no(t("errors:server.tenGroups"));
  const words = await groupWords(admin, me, who, body, null);
  if ("refusal" in words) return words.refusal!;
  const group = await admin.from("groups").insert({ name: words.name, description: words.description, colour: words.colour, created_by: me.id, moderation: words.mark }).select("id").single();
  if (group.error) throw new Error(group.error.message);
  const owner = await admin.from("group_members").insert({ group_id: group.data.id, user_id: me.id, role: "owner" });
  if (owner.error) {
    await admin.from("groups").delete().eq("id", group.data.id);
    throw new Error(owner.error.message);
  }
  return json({ ok: true, id: group.data.id });
}

async function updateGroup(admin: Admin, me: Me, body: Body): Promise<Response> {
  const groupId = body["groupId"];
  if (!isUuid(groupId)) return json({ error: t("errors:server.whichGroup") }, 400);
  const owner = await admin.from("group_members").select("id").eq("group_id", groupId).eq("user_id", me.id).eq("role", "owner").maybeSingle();
  if (owner.error) throw new Error(owner.error.message);
  if (!owner.data) return no(t("errors:server.onlyOwner"));
  const who = await member(admin, me.id);
  if (who.suspended) return no(PAUSED());
  const words = await groupWords(admin, me, who, body, groupId);
  if ("refusal" in words) return words.refusal!;
  const { error } = await admin.from("groups").update({ name: words.name, description: words.description, colour: words.colour, moderation: words.mark }).eq("id", groupId);
  if (error) throw new Error(error.message);
  return json({ ok: true, id: groupId });
}

// ---------------------------------------------------------------- Moderators

// ---------------------------------------------------------------- Profile

/** A bio, checked like a post: friends will read it. Empty clears it. */
async function setBio(admin: Admin, me: Me, body: Body): Promise<Response> {
  const raw = text(body["bio"]);
  const who = await member(admin, me.id);
  if (who.suspended) return no(PAUSED());
  if (raw) {
    const checked = await checkWords(raw, BIO_MAX, who.age, "profile");
    if (!checked.ok) return refuseWords(admin, me, checked as Extract<Checked, { ok: false }>, "profile", null, { bio: raw });
    const saved = await admin.from("profiles").update({ bio: checked.text }).eq("id", me.id);
    if (saved.error) throw new Error(saved.error.message);
    return json({ ok: true, bio: checked.text });
  }
  const cleared = await admin.from("profiles").update({ bio: null }).eq("id", me.id);
  if (cleared.error) throw new Error(cleared.error.message);
  return json({ ok: true, bio: null });
}

// ---------------------------------------------------------------- Profile photo

/**
 * A new profile photo: the member uploads avatars/<id>/in-<uuid>.jpg, already cropped square, then calls this. The
 * photo is stripped of its metadata and checked like a post photo before it is saved as theirs and friends can see it.
 */
async function setAvatar(admin: Admin, me: Me, body: Body): Promise<Response> {
  const path = body["path"];
  const own = new RegExp(`^${me.id}/in-[0-9a-f-]{36}\\.jpg$`);
  if (typeof path !== "string" || !own.test(path)) return json({ error: t("errors:server.photoCantBeUsed") }, 400);
  const avatars = admin.storage.from("avatars");
  const refuse = async (reason: string, extra: Record<string, unknown> = {}) => {
    await avatars.remove([path]);
    return no(reason, extra);
  };
  const who = await member(admin, me.id);
  if (who.suspended) return refuse(PAUSED());
  if (who.age < PHOTOS_MIN_AGE) return refuse(NO_PHOTOS_UNDER_16());
  const file = await avatars.download(path);
  const stripped = file.data ? stripJpeg(new Uint8Array(await file.data.arrayBuffer())) : { ok: false as const };
  if (!stripped.ok) return refuse(t("errors:server.photoUnreadable"));
  const ai = await checkImageWithAi(stripped.bytes);
  if (ai.unavailable) return refuse(t("errors:server.photoCheckFailed"));
  if (ai.held) {
    // A copy for the queue, where no member can reach it. Never for anything that may involve a child.
    const kept = ai.urgent ? null : `held/${crypto.randomUUID()}.jpg`;
    if (kept) await admin.storage.from(BUCKET).upload(kept, stripped.bytes, { contentType: "image/jpeg" });
    await hold(admin, { kind: "photo", userId: me.id, targetId: null, content: { path: kept, avatar: true }, verdict: ai });
    return refuse(HELD_COPY.photo, ai.support ? { support: ai.support } : {});
  }
  const saved = `${me.id}/${crypto.randomUUID()}.jpg`;
  const up = await avatars.upload(saved, stripped.bytes, { contentType: "image/jpeg" });
  if (up.error) throw new Error(up.error.message);
  const before = await admin.from("profiles").select("avatar_path").eq("id", me.id).single();
  const done = await admin.from("profiles").update({ avatar_path: saved, avatar_status: "approved" }).eq("id", me.id);
  if (done.error) {
    await avatars.remove([saved, path]);
    throw new Error(done.error.message);
  }
  const old = before.data?.avatar_path as string | null | undefined;
  await avatars.remove(old && old !== saved ? [path, old] : [path]);
  return json({ ok: true, path: saved });
}

/** A short link to a held photo, for an admin reviewing it. Never for anything that may involve a child. */
async function heldPhoto(admin: Admin, me: Me, body: Body): Promise<Response> {
  const isAdmin = await admin.from("admins").select("user_id").eq("user_id", me.id).maybeSingle();
  if (!isAdmin.data) return json({ error: t("errors:server.notAllowed") }, 403);
  const id = body["itemId"];
  if (!isUuid(id)) return json({ error: t("errors:server.whichItem") }, 400);
  const item = await admin.from("held_items").select("content, urgent").eq("id", id).maybeSingle();
  const path = (item.data?.content as { path?: string } | undefined)?.path;
  if (!item.data || item.data.urgent || !path) return json({ ok: false, reason: t("errors:server.noPhoto") });
  const link = await admin.storage.from(BUCKET).createSignedUrl(path, 300);
  return json(link.error ? { ok: false, reason: t("errors:server.noPhoto") } : { ok: true, url: link.data.signedUrl });
}

/**
 * For an admin: which moderation secrets this function can see (true or false, never the values), and with
 * `send: true`, one test alert email to the moderation address.
 */
async function moderationSetup(admin: Admin, me: Me, body: Body): Promise<Response> {
  const isAdmin = await admin.from("admins").select("user_id").eq("user_id", me.id).maybeSingle();
  if (!isAdmin.data) return json({ error: t("errors:server.notAllowed") }, 403);
  const setup = { openAiKey: aiConfigured(), ...alertSetup() };
  if (body["send"] !== true) return json({ ok: true, ...setup });
  const name = (await admin.from("profiles").select("first_name").eq("id", me.id).maybeSingle()).data?.first_name ?? "an admin";
  // The setup check is asked for on purpose, so it is emailed from the live back end whoever asks.
  const sent = await alertTeam({ kind: "test", itemId: "test", what: name }, { testData: false });
  return json({ ok: true, ...setup, sent });
}

Deno.serve(speaks(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const me = await caller(req);
  if (!me) return json({ error: t("errors:server.signInSquad") }, 401);
  const body = (await req.json().catch(() => null)) as Body | null;
  const admin = adminClient();
  try {
    switch (body?.["action"]) {
      case "post": return await addPost(admin, me, body);
      case "comment": return await addComment(admin, me, body);
      case "delete-post": return await deletePost(admin, me, body);
      case "create-group": return await createGroup(admin, me, body);
      case "update-group": return await updateGroup(admin, me, body);
      case "message": return await sendMessage(admin, me, body);
      case "held-photo": return await heldPhoto(admin, me, body);
      case "avatar": return await setAvatar(admin, me, body);
      case "bio": return await setBio(admin, me, body);
      case "moderation-setup": return await moderationSetup(admin, me, body);
      case "share-link": return await makeShareLink(admin, me, body);
      case "delete-share-link": return await deleteShareLink(admin, me, body);
      case "take-down-share-link": return await takeDownShareLink(admin, me, body);
      case "look-up-share-link": return await lookUpShareLink(admin, me, body);
      default: return json({ error: "Unknown action." }, 400);
    }
  } catch (error) {
    console.error(error);
    return json({ error: t("errors:server.tryAgain") }, 500);
  }
}));
