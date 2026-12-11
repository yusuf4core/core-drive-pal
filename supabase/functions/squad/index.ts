// POST with the user's access token: { action: "post" | "comment" | "delete-post", ... }. Everything a member writes or
// uploads for others to see comes through here, so the words are checked and the photos stripped on the server.
// A refusal the member should read is { ok: false, reason }.
import { CAPTION_MAX, COMMENT_MAX, KEEP_FRIENDLY, moderateText, TITLE_MAX } from "../../../packages/core/src/moderation.ts";
import { stripJpeg } from "../../../packages/core/src/jpeg.ts";
import { MAX_POST_PHOTOS, sharedWorkoutFromRows, type SharedWorkoutRows } from "../../../packages/core/src/squad.ts";
import { ageOn } from "../../../packages/core/src/signup.ts";
import { checkImageWithAi, checkTextWithAi } from "../_shared/ai-moderation.ts";
import { adminClient, caller, corsHeaders, json, userClient } from "../_shared/http.ts";

const BUCKET = "post-photos";
const POSTS_A_DAY = 20;
const COMMENTS_A_MINUTE = 10;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Admin = ReturnType<typeof adminClient>;
type Body = Record<string, unknown>;

const no = (reason: string) => json({ ok: false, reason });
const text = (x: unknown) => (typeof x === "string" ? x : "");
const isUuid = (x: unknown): x is string => typeof x === "string" && UUID.test(x);

async function member(admin: Admin, id: string) {
  const [profile, settings] = await Promise.all([
    admin.from("profiles").select("date_of_birth").eq("id", id).single(),
    admin.from("settings").select("squad_on, posts_on").eq("user_id", id).single(),
  ]);
  if (profile.error || settings.error) throw new Error("Could not read the member.");
  return { age: ageOn(profile.data.date_of_birth, new Date()), squadOn: settings.data.squad_on as boolean, postsOn: settings.data.posts_on as boolean };
}

async function checkWords(raw: string, max: number, age: number) {
  const basic = moderateText(raw.slice(0, max * 2), age);
  if (!basic.ok) return basic;
  if (basic.text.length > max) return { ok: false as const, reason: `Keep it under ${max} characters.` };
  const ai = basic.text ? await checkTextWithAi(basic.text) : { ok: true, mark: "basic" };
  return ai.ok ? { ...basic, mark: ai.mark } : { ok: false as const, reason: KEEP_FRIENDLY };
}

/** Someone may need help: they see where to find it, and the team is told. */
async function raiseSupport(admin: Admin, kind: "post" | "comment", id: string, userId: string, content: Record<string, string>) {
  const { error } = await admin.from("reports").insert({ kind, subject_id: id, reported_id: userId, reason: "self-harm", note: "Raised automatically", content });
  if (error) console.error("Could not raise a support report", error.message);
}

async function addPost(admin: Admin, me: { id: string }, body: Body): Promise<Response> {
  const { workoutId, photos } = body;
  const visibility = body["visibility"] === "private" ? "private" : "friends";
  const paths = Array.isArray(photos) ? photos : [];
  if (!isUuid(workoutId)) return json({ error: "Which workout?" }, 400);
  // Only the caller's own uploads, by the only name they can have.
  const own = new RegExp(`^${me.id}/in-[0-9a-f-]{36}\\.jpg$`);
  if (paths.length > MAX_POST_PHOTOS || new Set(paths).size !== paths.length || !paths.every((p) => typeof p === "string" && own.test(p))) return json({ error: "Those photos can’t be used." }, 400);
  const files = paths as string[];
  const clearUploads = async () => {
    if (files.length) await admin.storage.from(BUCKET).remove(files);
  };
  const refuse = async (reason: string) => {
    await clearUploads();
    return no(reason);
  };

  const who = await member(admin, me.id);
  if (!who.squadOn) return refuse("Turn Squad on in Settings first.");
  if (!who.postsOn) return refuse("Posting is off. Turn it on in Settings, Squad.");
  const { count } = await admin.from("posts").select("id", { count: "exact", head: true }).eq("user_id", me.id).gt("created_at", new Date(Date.now() - 86_400_000).toISOString());
  if ((count ?? 0) >= POSTS_A_DAY) return refuse("That’s a lot of posts for one day. Try again tomorrow.");

  const title = await checkWords(text(body["title"]), TITLE_MAX, who.age);
  if (!title.ok) return refuse(title.reason);
  const caption = await checkWords(text(body["caption"]), CAPTION_MAX, who.age);
  if (!caption.ok) return refuse(caption.reason);

  const [workout, muscles] = await Promise.all([
    admin.from("workouts").select("title, duration_min, volume_kg, prs, workout_sets(exercise_position, set_position, exercise_id, exercise_name, weight_kg, reps, done, set_type), cardio_sessions(distance_km)").eq("id", workoutId).eq("user_id", me.id).not("finished_at", "is", null).maybeSingle(),
    admin.from("exercise_muscles").select("exercise_id, region, weight").eq("user_id", me.id),
  ]);
  if (workout.error || muscles.error) throw new Error(workout.error?.message ?? muscles.error?.message);
  if (!workout.data) return refuse("That workout hasn’t saved yet. Try again in a moment.");
  const row = workout.data as unknown as SharedWorkoutRows;
  // A workout or exercise name is the member's own words too, and friends would see it.
  const named = await checkWords([row.title, ...new Set(row.workout_sets.map((s) => s.exercise_name))].join("\n"), 4000, who.age);
  if (!named.ok) return refuse("This workout has a name that can’t be shared. Rename it and try again.");

  // Photos, before the post: a post never shows with one that did not pass.
  const clean: Array<{ path: string; bytes: Uint8Array; width: number; height: number; mark: string }> = [];
  for (const path of files) {
    const file = await admin.storage.from(BUCKET).download(path);
    const stripped = file.data ? stripJpeg(new Uint8Array(await file.data.arrayBuffer())) : { ok: false as const };
    if (!stripped.ok) return refuse("One of those photos couldn’t be read. Try another.");
    const ai = await checkImageWithAi(stripped.bytes);
    if (!ai.ok) return refuse("One of those photos can’t be shared.");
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
    if (post.error.code === "23505") return refuse("You’ve already posted this workout.");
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
  const support = title.support || caption.support;
  if (support) await raiseSupport(admin, "post", post.data.id, me.id, { title: title.text, caption: caption.text });
  return json({ ok: true, id: post.data.id, support });
}

async function addComment(admin: Admin, me: { id: string; token: string }, body: Body): Promise<Response> {
  const postId = body["postId"];
  if (!isUuid(postId)) return json({ error: "Which post?" }, 400);
  // As the member: if they cannot see the post, it is not there.
  const post = await userClient(me.token).from("posts").select("id, user_id").eq("id", postId).maybeSingle();
  if (post.error) throw new Error(post.error.message);
  if (!post.data) return no("That post isn’t there any more.");
  const who = await member(admin, me.id);
  if (!who.squadOn) return no("Turn Squad on in Settings first.");
  if (!who.postsOn) return no("Comments are off. Turn posting on in Settings, Squad.");
  const { count } = await admin.from("post_comments").select("id", { count: "exact", head: true }).eq("user_id", me.id).gt("created_at", new Date(Date.now() - 60_000).toISOString());
  if ((count ?? 0) >= COMMENTS_A_MINUTE) return no("Slow down a little. Try again in a minute.");
  const words = await checkWords(text(body["body"]), COMMENT_MAX, who.age);
  if (!words.ok) return no(words.reason);
  if (!words.text) return no("Write something first.");
  const { data, error } = await admin.from("post_comments").insert({ user_id: me.id, post_id: postId, body: words.text, moderation: words.mark }).select("id").single();
  if (error) throw new Error(error.message);
  if (post.data.user_id !== me.id) await admin.from("notification_queue").insert({ user_id: post.data.user_id, kind: "comment", payload: { from: me.id, post: postId } });
  if (words.support) await raiseSupport(admin, "comment", data.id, me.id, { body: words.text });
  return json({ ok: true, id: data.id, support: words.support });
}

async function deletePost(admin: Admin, me: { id: string }, body: Body): Promise<Response> {
  const postId = body["postId"];
  if (!isUuid(postId)) return json({ error: "Which post?" }, 400);
  const photos = await admin.from("post_photos").select("path").eq("post_id", postId).eq("user_id", me.id);
  if (photos.error) throw new Error(photos.error.message);
  const { error } = await admin.from("posts").delete().eq("id", postId).eq("user_id", me.id);
  if (error) throw new Error(error.message);
  if (photos.data.length) await admin.storage.from(BUCKET).remove(photos.data.map((p) => p.path as string));
  return json({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const me = await caller(req);
  if (!me) return json({ error: "Sign in to use Squad." }, 401);
  const body = (await req.json().catch(() => null)) as Body | null;
  const admin = adminClient();
  try {
    if (body?.["action"] === "post") return await addPost(admin, me, body);
    if (body?.["action"] === "comment") return await addComment(admin, me, body);
    if (body?.["action"] === "delete-post") return await deletePost(admin, me, body);
    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: "That didn’t work. Try again." }, 500);
  }
});
