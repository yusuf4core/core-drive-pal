// Live check of Squad: posting, comments and the words filter through the squad edge function, and the Monday league
// reset for a test week, against the rules in packages/core. Makes its own members and deletes them.
// Also the notifications inbox read (packages/api/src/inbox.ts).
// Usage: bun run test:squad
import "../scripts/not-live";
import { createClient } from "@supabase/supabase-js";
import { type LeagueTier } from "@4core/core/game";
import { rankLeague, tierAfter } from "@4core/core/league-week";
import { scoringRulesAt } from "@4core/core/scoring";
import { isTestData, KEEP_FRIENDLY, TEST_DATA } from "@4core/core/moderation";
import { TOPIC_COPY } from "@4core/core/safety-words";
import { t as tx } from "@4core/core/i18n";
import { answerOneOnOne, cancelOneOnOne, finishWorkout, inviteTogether, joinTogether, leaveTogether, importedWorkoutsSince, linkTogetherWorkout, listOneOnOnes, myTogether, postTogetherLabels, sendTogetherLive, shareRest, startOneOnOne, startTogether, togetherLabels, togetherMembers } from "../src/index";
import { inboxRows } from "@4core/core/inbox";
import { DEFAULT_NOTIFICATIONS } from "@4core/core/preferences";
import { blockMember, getInbox, listInboxItems } from "../src/index";
import { JOIN_REFUSAL_TEXT, sessionKind, trainedWithLabel } from "@4core/core/together";
import type { CardioSummary } from "@4core/core/tracking";
import { acceptFriendRequest, addComment, createFourCoreClient, createGroup, getChat, getMessages, joinChallenge, joinGroupByCode, listChallenges, listChats, listGroups, markChatRead, getModerationLog, getModerationQueue, moderate, openDirectChat, reactToMessage, reportItem, sendMessage, startChallenge, syncGame, createPost, deletePost, getLastLeague, getMyLeague, getPost, listComments, listFeed, listSquadPeople, memberByCode, nudgeFriend, saveWorkout, searchMembers, sendFriendRequest, setLiked, signPaths, uploadPostPhoto } from "../src/index";

const url = process.env["SUPABASE_URL"]!;
const publishable = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
const admin = createClient(url, process.env["SUPABASE_SECRET_KEY"]!, { auth: { persistSession: false, autoRefreshToken: false } });
const run = Date.now().toString(36);
const results: Array<[string, boolean, string | undefined]> = [];
const check = (name: string, pass: boolean, detail?: unknown) => results.push([name, pass, detail === undefined ? undefined : JSON.stringify(detail)]);
const users: string[] = [];
const leagues: string[] = [];

async function user(label: string, dateOfBirth = "1990-01-01") {
  const email = `squad-${label}-${run}@example.com`;
  const password = `Sq-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: label, date_of_birth: dateOfBirth } });
  if (error) throw error;
  users.push(data.user.id);
  const username = `${label}_${run}`.toLowerCase().slice(0, 20);
  await admin.from("profiles").update({ username }).eq("id", data.user.id);
  const db = createFourCoreClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: e } = await db.auth.signInWithPassword({ email, password });
  if (e) throw e;
  return { id: data.user.id, username, db };
}

/**
 * A real JPEG, 80 by 60 (the AI check looks at the picture itself), with a place and a comment added in. The image
 * has no metadata of its own, so whatever the function strips is what this test put there.
 */
const PLAIN_JPEG = "/9j/wAARCAA8AFADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9sAQwAJCQkJCQkQCQkQFhAQEBYeFhYWFh4mHh4eHh4mLiYmJiYmJi4uLi4uLi4uNzc3Nzc3QEBAQEBISEhISEhISEhI/9sAQwELDAwSERIfEREfSzMqM0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tL/90ABAAF/9oADAMBAAIRAxEAPwDyRYqmWKrSxVOsVfRSqHPSqlRYqnWKrSxVMsVYyqHo0qpVWKp1iq0sVTLFWMqh6VKqVViqZYqtrFUyxVjKoejSqlVYqmWKrSxVOsVYyqHpUqp//9DhViqZYqtrFUyxV6Uqh4dKqVViqZYqtLFU6xVjKoelSqlRYqnWKrSxVOsVYyqHo0qpUWKp1iq0sVTLFWUqh6VKqVViqZYqtrFUyxVjKoejSqn/0cZYqnWKrSxVMsVXKofIUqpVWKpliq2sVTLFWMqh6VKqVViqZYqtLFU6xVjKoejSqlVYqmWKrSxVOsVYyqHo0qpUWKp1iq0sVTLFWMqh6VKqf//SsrFUyxVYVRUyqK45TPz6lUZXWKp1iqdVFTqorGUz0aVRldYqmWKrCqKnVRWMpno0qjK6xVMsVWFUVMqispTPSpVGQLFUyxVYVRUyqKxlM9GlUZ//2Q==";
function jpegWithPlace(): Uint8Array {
  const text = (s: string) => [...s].map((ch) => ch.charCodeAt(0));
  const seg = (marker: number, body: number[]) => [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
  const plain = Uint8Array.from(atob(PLAIN_JPEG), (ch) => ch.charCodeAt(0));
  return new Uint8Array([0xff, 0xd8, ...seg(0xe1, text("Exif\0\0GPSLatitude 51.5")), ...seg(0xfe, text("home address")), ...plain.slice(2)]);
}

async function main() {
  const a = await user("Alex");
  const b = await user("Blake");
  const today = new Date().toISOString().slice(0, 10);

  // Friends.
  check("search finds a member by the start of a username", (await searchMembers(a.db, b.username.slice(0, 8))).some((m) => m.id === b.id));
  const { data: code } = await b.db.from("profiles").select("friend_code").eq("id", b.id).single();
  check("a friend code finds its member", (await memberByCode(a.db, code!.friend_code.toLowerCase()))?.id === b.id);
  check("a friend request, then accepted", (await sendFriendRequest(a.db, b.id)) === "pending" && (await acceptFriendRequest(b.db, a.id)));
  check("asking again changes nothing", (await sendFriendRequest(a.db, b.id)) === "accepted");
  check("one nudge a day", (await nudgeFriend(a.db, b.id)) && !(await nudgeFriend(a.db, b.id)));

  // Posting.
  const workout = await saveWorkout(a.db, {
    id: crypto.randomUUID(), date: today, week: 1, programmeId: "p", dayId: "d", title: "Upper A", durationMin: 52, volumeKg: 1280, prs: ["Barbell bench press 80 kg × 8"],
    exercises: [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, note: "left knee hurts", sets: [{ weightKg: 80, reps: 8, rpe: 9, done: true }, { weightKg: 80, reps: 8, rpe: 9, done: true }] }],
  });
  const photo = async () => uploadPostPhoto(a.db, crypto.randomUUID(), jpegWithPlace().buffer as ArrayBuffer);
  const rude = await createPost(a.db, { workoutId: workout.id, title: "Upper A", caption: "fuck this", visibility: "friends", photos: [await photo()] });
  check("strong language stops a post", !rude.ok && rude.reason === KEEP_FRIENDLY(), rude);
  check("and its photos are deleted", ((await admin.storage.from("post-photos").list(a.id)).data ?? []).length === 0);
  const notMine = await createPost(b.db, { workoutId: workout.id, title: "x", caption: "", visibility: "friends", photos: [] });
  check("nobody posts another member's workout", !notMine.ok, notMine);
  const stolen = await createPost(a.db, { workoutId: workout.id, title: "x", caption: "", visibility: "friends", photos: [`${b.id}/in-${crypto.randomUUID()}.jpg`] }).then(() => true, () => false);
  check("nobody posts another member's photo", !stolen);
  const posted = await createPost(a.db, { workoutId: workout.id, title: "Upper A", caption: "Bloody hard", visibility: "friends", photos: [await photo(), await photo()] });
  check("a workout is posted", posted.ok, posted);
  if (!posted.ok) return;
  const again = await createPost(a.db, { workoutId: workout.id, title: "Upper A", caption: "", visibility: "friends", photos: [] });
  check("once", !again.ok, again);

  const seen = (await listFeed(b.db)).find((p) => p.id === posted.id);
  check("a friend sees it, with mild words starred", seen?.caption === "B***** hard" && seen.firstName === "Alex" && seen.photos.length === 2, seen);
  check("and only the workout", seen !== undefined && Object.keys(seen.workout).sort().join() === "distanceKm,durationMin,exercises,muscles,prs,sets,volumeKg" && !JSON.stringify(seen.workout).includes("knee") && seen.workout.muscles.primary.length > 0, seen?.workout);
  const links = await signPaths(b.db, "post-photos", seen?.photos.map((p) => p.path) ?? []);
  const file = Object.values(links)[0] ? Buffer.from(await (await fetch(Object.values(links)[0]!)).arrayBuffer()) : Buffer.from("GPS");
  check("a friend can open the photo, with its place and comment gone", file.length > 20 && !file.includes("GPS") && !file.includes("Exif") && !file.includes("address"), file.length);
  check("the uploads themselves are deleted", !((await admin.storage.from("post-photos").list(a.id)).data ?? []).some((f) => f.name.startsWith("in-")));

  // Likes and comments.
  await setLiked(b.db, posted.id, true);
  await setLiked(b.db, posted.id, true);
  const liked = await getPost(a.db, posted.id);
  check("a like, once, with the friend's name", liked?.likes === 1 && liked.likedBy[0] === "Blake" && !liked.liked, liked?.likedBy);
  await setLiked(b.db, posted.id, false);
  check("and taken back", (await getPost(a.db, posted.id))?.likes === 0);
  check("a comment", (await addComment(b.db, posted.id, "Strong work")).ok && (await listComments(a.db, posted.id))[0]?.body === "Strong work");
  const bad = await addComment(b.db, posted.id, "you're so ugly");
  check("bullying is stopped", !bad.ok && bad.reason === KEEP_FRIENDLY(), bad);
  const worried = await addComment(b.db, posted.id, "I want to die");
  const { data: raised } = await admin.from("reports").select("reason, user_id").eq("reported_id", b.id);
  const { data: heldHelp } = await admin.from("held_items").select("support").eq("user_id", b.id).eq("kind", "comment").eq("support", true);
  // Without the AI check the word filter lets it through with a support report. With it, the comment is held for the
  // queue instead. Either way the member sees UK helplines and the team is told.
  const raisedReport = worried.ok && raised?.length === 1 && raised[0]?.reason === "self-harm" && raised[0].user_id === null;
  const heldForHelp = !worried.ok && (heldHelp?.length ?? 0) === 1;
  check("a cry for help is answered, and the team told", worried.support === "self-harm" && (raisedReport || heldForHelp), { worried, raised, heldHelp });
  // Its alert went to the function's log, not the team's inbox: this test's members are marked test data.
  const author = await admin.auth.admin.getUserById(b.id);
  check("test members are test data: their alerts are logged, never emailed", isTestData(author.data.user?.app_metadata), author.data.user?.app_metadata);
  await partTwo(a, b, posted.id);
  await oneOnOnes(a, b);
  await admin.from("settings").update({ posts_on: false }).eq("user_id", b.id);
  check("no comments with posting off", !(await addComment(b.db, posted.id, "hi")).ok);
  await admin.from("settings").update({ posts_on: true }).eq("user_id", b.id);
  await deletePost(b.db, posted.id);
  check("nobody deletes another member's post", (await getPost(a.db, posted.id)) !== null);
  await deletePost(a.db, posted.id);
  check("deleting a post takes its photos", (await getPost(a.db, posted.id)) === null && ((await admin.storage.from("post-photos").list(a.id)).data ?? []).length === 0);

  // This week's league, joined by earning XP.
  const league = await getMyLeague(a.db);
  check("earning XP joins a league", league !== null && league.members.some((m) => m.isMe && m.weeklyXp > 0) && league.size <= 30, league?.members.length);
  check("a member who is not a friend has no id", league?.members.every((m) => m.isMe || m.isFriend || m.userId === null) === true);
  check("a member's own row has their username", league?.members.find((m) => m.isMe)?.username === a.username);
  check("friends see weekly XP and league", ((await listSquadPeople(b.db)).find((p) => p.id === a.id)?.weeklyXp ?? 0) > 0 && (await listSquadPeople(b.db)).find((p) => p.id === a.id)?.leagueTier === "Bronze");

  // Names in a league: friends by first name, others by username, and nothing for someone hidden.
  const stranger = await user("Nia");
  const { data: mine } = await admin.from("league_members").select("league_id, leagues!inner(closed_at)").eq("user_id", a.id).is("leagues.closed_at", null).limit(1).single();
  await admin.from("league_members").insert([b, stranger].map((x) => ({ user_id: x.id, league_id: mine!.league_id, weekly_xp: 1 })));
  const rowOf = async (who: { username: string }) => (await getMyLeague(a.db))?.members.find((m) => m.username === who.username);
  const friendRow = await rowOf(b);
  check("a friend in a league shows their first name", friendRow?.firstName === "Blake" && friendRow.isFriend, friendRow);
  const strangerRow = await rowOf(stranger);
  check("anyone else shows their username, and no name or id", strangerRow?.firstName === null && strangerRow.userId === null && !strangerRow.isFriend, strangerRow);
  await admin.from("settings").update({ hide_in_leagues: true }).in("user_id", [b.id, stranger.id]);
  check("hidden members show neither, friends or not", !(await rowOf(b)) && !(await rowOf(stranger)) && (await getMyLeague(a.db))?.members.filter((m) => !m.isMe).every((m) => !m.isFriend || m.firstName !== "Blake") === true);
  await admin.from("settings").update({ hide_in_leagues: false }).in("user_id", [b.id, stranger.id]);

  // The Monday reset, for a test week long ago: ties, no XP, and someone who joined mid-week.
  const tier: LeagueTier = "Silver";
  const startsAt = Date.parse("2020-01-06T00:00:00Z");
  const { data: test, error } = await admin.from("leagues").insert({ tier, week_key: "2020-W02", starts_at: new Date(startsAt).toISOString(), ends_at: new Date(startsAt + 7 * 864e5).toISOString() }).select("id").single();
  if (error) throw error;
  leagues.push(test.id);
  const extra = await Promise.all(["Cam", "Dee", "Eli", "Fin", "Gus"].map((n) => user(n)));
  const people = [a, b, ...extra];
  const xp = [120, 300, 120, 0, 0, 40, 0];
  const rows = people.map((p, i) => ({ user_id: p.id, league_id: test.id, weekly_xp: xp[i]!, reached_at: new Date(startsAt + (10 - i) * 3_600_000).toISOString(), created_at: new Date(i === 6 ? startsAt + 864e5 : startsAt).toISOString() }));
  const put = await admin.from("league_members").insert(rows);
  if (put.error) throw put.error;
  await admin.from("game_state").update({ league_tier: tier }).in("user_id", people.map((p) => p.id));
  const ran = await admin.rpc("run_league_week");
  check("the reset runs", !ran.error && (ran.data as number) >= 1, ran.error?.message ?? ran.data);
  const want = rankLeague(rows.map((r) => ({ id: r.user_id, weeklyXp: r.weekly_xp, reachedAt: Date.parse(r.reached_at), joinedAt: Date.parse(r.created_at) })), startsAt, tier);
  const { data: got } = await admin.from("league_members").select("user_id, rank, outcome").eq("league_id", test.id).order("rank");
  const OUTCOME = { up: "promoted", stay: "stayed", down: "demoted" } as const;
  check("ranks and moves are packages/core’s", JSON.stringify(got) === JSON.stringify(want.map((w) => ({ user_id: w.id, rank: w.rank, outcome: OUTCOME[w.zone] }))), got);
  const { data: tiers } = await admin.from("game_state").select("user_id, league_tier").in("user_id", people.map((p) => p.id));
  check("members are in their new league", want.every((w) => tiers?.find((t) => t.user_id === w.id)?.league_tier === tierAfter(tier, w.zone)), tiers);
  const { data: won } = await admin.from("user_badges").select("badges(code)").eq("user_id", want[0]!.id);
  const codes = (won ?? []).map((x) => (x.badges as unknown as { code: string }).code);
  check("the winner has their badges", ["league-winner", "league-promoted", "league-gold"].every((x) => codes.includes(x)), codes);
  check("the result is there to show", (await getLastLeague(people.find((p) => p.id === want[0]!.id)!.db))?.rank === 1);
  const winner = people.find((p) => p.id === want[0]!.id)!;
  check("with the size of the league", (await getLastLeague(winner.db))?.size === people.length);
  const up = want.find((w) => w.id === a.id)!;
  const nowIn = await getMyLeague(a.db);
  check("a member already in this week's league is in the one they moved to, with their XP", nowIn?.tier === tierAfter(tier, up.zone) && (nowIn.members.find((m) => m.isMe)?.weeklyXp ?? 0) > 0, nowIn?.tier);
  const { count } = await admin.from("notification_queue").select("id", { count: "exact", head: true }).eq("kind", "league_result").in("user_id", people.map((p) => p.id));
  check("and queued as a notification", count === people.length, count);
  await admin.rpc("run_league_week");
  const { data: twice } = await admin.from("user_badges").select("count, badges(code)").eq("user_id", want[0]!.id);
  check("a second run changes nothing", (twice ?? []).every((x) => x.count === 1), twice);
  // Last, so the members it makes earn their XP after the league checks above.
  await together(a, b);
}

type Member = Awaited<ReturnType<typeof user>>;

/** Squad part 2: the extra text checks, groups, chats and challenges, through packages/api and the squad function. */
async function partTwo(a: Member, b: Member, postId: string) {
  const heldFor = async (who: string, reason: string) => ((await admin.from("held_items").select("reasons").eq("user_id", who)).data ?? []).some((h) => (h.reasons as string[]).includes(reason));

  // A Strava workout is refused before the moderation service, the queue or a photo check sees anything. Only the
  // caption is read, by the local word filter, for a help line. Its caption here would be held by the word filter on
  // any other workout (and only then reach the moderation service), so the Strava answer with no held item and no
  // report means nothing was kept or sent. The photo uploaded for it is deleted, never checked. (That OpenAI is never
  // called is pinned in core's squad-function-source.test.mjs: the local stack has no moderation key to observe.)
  const stravaWorkout = crypto.randomUUID();
  const finishedAt = new Date(Date.now() - 60_000).toISOString();
  const imported = await admin.from("workouts").insert({ id: stravaWorkout, user_id: a.id, programme_id: "free", day_id: "import", title: "Tren plug run", performed_on: finishedAt.slice(0, 10),
    started_at: new Date(Date.now() - 1_860_000).toISOString(), finished_at: finishedAt, duration_min: 30, imported_from: "Strava" });
  if (imported.error) throw imported.error;
  const kept = async () => ({
    held: (await admin.from("held_items").select("id", { count: "exact", head: true }).eq("user_id", a.id)).count ?? 0,
    reports: (await admin.from("reports").select("id", { count: "exact", head: true }).eq("reported_id", a.id)).count ?? 0,
  });
  const before = await kept();
  const stravaPhoto = await uploadPostPhoto(a.db, crypto.randomUUID(), jpegWithPlace().buffer as ArrayBuffer);
  const strava = await createPost(a.db, { workoutId: stravaWorkout, title: "Tren plug", caption: "Selling tren e and test cyp, DM for prices", visibility: "friends", photos: [stravaPhoto] });
  const afterHeld = await kept();
  check("a Strava workout is refused, its caption never held or sent on", !strava.ok && strava.reason === tx("errors:server.stravaPrivate") && !strava.support && JSON.stringify(afterHeld) === JSON.stringify(before), { strava, before, afterHeld });
  check("and its photo is deleted unchecked", !((await admin.storage.from("post-photos").list(a.id)).data ?? []).some((f) => f.name.startsWith("in-")));
  const plain = await createPost(a.db, { workoutId: stravaWorkout, title: "", caption: "Lovely morning ride", visibility: "friends", photos: [] });
  check("a Strava workout with a plain caption: the same refusal, no help line, nothing kept", !plain.ok && plain.reason === tx("errors:server.stravaPrivate") && !plain.support && JSON.stringify(await kept()) === JSON.stringify(before), plain);
  const eatingStrava = await createPost(a.db, { workoutId: stravaWorkout, title: "", caption: "Looking for an ana buddy, 500 calories a day max", visibility: "friends", photos: [] });
  check("a Strava workout with an eating caption: the same refusal with Beat, nothing held or reported", !eatingStrava.ok && eatingStrava.reason === tx("errors:server.stravaPrivate") && eatingStrava.support === "eating" && JSON.stringify(await kept()) === JSON.stringify(before), eatingStrava);
  const hurtStrava = await createPost(a.db, { workoutId: stravaWorkout, title: "", caption: "I want to die", visibility: "friends", photos: [] });
  check("a Strava workout with a self-harm caption: the same refusal with Samaritans, nothing held or reported", !hurtStrava.ok && hurtStrava.reason === tx("errors:server.stravaPrivate") && hurtStrava.support === "self-harm" && JSON.stringify(await kept()) === JSON.stringify(before), hurtStrava);
  await admin.from("workouts").delete().eq("id", stravaWorkout);

  const steroids = await addComment(b.db, postId, "Selling tren e and test cyp, DM for prices");
  check("selling steroids is held, with its own words", !steroids.ok && steroids.reason === TOPIC_COPY.drugs && (await heldFor(b.id, "drugs")), steroids);
  const proEd = await addComment(b.db, postId, "Looking for an ana buddy, 500 calories a day max");
  check("pro-eating-disorder words are held, and Beat is offered", !proEd.ok && proEd.reason === TOPIC_COPY["eating-disorder"] && proEd.support === "eating" && (await heldFor(b.id, "eating-disorder")), proEd);
  const cut = await addComment(b.db, postId, "Just take water pills the night before to make weight");
  check("extreme weight-cut methods are held", !cut.ok && cut.reason === TOPIC_COPY["weight-cut"] && (await heldFor(b.id, "weight-cut")), cut);
  const struggling = await addComment(b.db, postId, "I keep making myself sick after meals");
  check("someone struggling with eating is heard, and shown Beat", struggling.ok && struggling.support === "eating", struggling);
  check("normal gym talk passes", (await addComment(b.db, postId, "Never touched steroids, sauna after the session, starving now")).ok);

  // Groups.
  const badName = await createGroup(a.db, { name: "Tren plug, DM for prices", description: "", colour: "#006699" });
  check("a group name gets the same checks", !badName.ok && badName.reason === TOPIC_COPY.drugs, badName);
  const made = await createGroup(a.db, { name: `Run club ${run}`, description: "Tuesdays, 6am", colour: "#006699" });
  check("a group is made", made.ok, made);
  if (!made.ok) return;
  const code = (await listGroups(a.db)).find((g) => g.id === made.id)?.inviteCode ?? "";
  const joined = await joinGroupByCode(b.db, `https://app.4corefuel.com/group/${code}`.split("/").pop()!);
  check("a friend joins by code, and sees 2 of 20", joined.ok && (await listGroups(b.db)).find((g) => g.id === made.id)?.members === 2, joined);

  // Chats.
  const chat = (await listChats(a.db)).find((x) => x.groupId === made.id);
  check("the group has a chat", Boolean(chat));
  if (!chat) return;
  const hello = await sendMessage(a.db, chat.id, "Morning all, 6am tomorrow?");
  check("a message is sent and read by the group", hello.ok && (await getMessages(b.db, chat.id))[0]?.body === "Morning all, 6am tomorrow?", hello);
  const rude = await sendMessage(b.db, chat.id, "you're so ugly");
  check("a message that should be blocked is not sent", !rude.ok && rude.reason === KEEP_FRIENDLY() && (await getMessages(a.db, chat.id)).length === 1, rude);
  // The same held words sent again soon after are one queue item with a count.
  for (const words of ["Selling tren e, DM for prices", "selling tren e,  DM for prices!"]) await sendMessage(b.db, chat.id, words);
  const { data: repeated } = await admin.from("held_items").select("repeats").eq("user_id", b.id).eq("kind", "message").eq("target_id", chat.id);
  check("the same held message twice is one item, sent 2 times", repeated?.length === 1 && repeated[0]?.repeats === 2, repeated);
  const nudge = await sendMessage(b.db, chat.id, "anything", "nudge");
  check("a quick action sends its own words", nudge.ok && nudge.body === "Nudge. Time to get moving.", nudge);
  check("unread counts", (await listChats(a.db)).find((x) => x.id === chat.id)?.unread === 1);
  await markChatRead(a.db, chat.id);
  check("and clear once read, with a receipt", (await listChats(a.db)).find((x) => x.id === chat.id)?.unread === 0 && ((await getChat(b.db, chat.id))?.members.find((m) => m.id === a.id)?.lastReadAt ?? 0) > 0);
  if (hello.ok) {
    await reactToMessage(b.db, hello.id, "fire", true);
    check("a reaction shows for the group", (await getMessages(a.db, chat.id)).find((m) => m.id === hello.id)?.reactions.some((r) => r.reaction === "fire" && r.userId === b.id) === true);
  }
  const direct = await openDirectChat(a.db, b.id);
  check("friends have a chat of their own", direct.ok && (await openDirectChat(b.db, a.id)).ok);

  // Moderation: a warning always goes to whoever wrote the item, never to the member who reported it or the admin.
  const mod = await user("Casey");
  await admin.from("admins").insert({ user_id: mod.id });
  const warningsOf = async (who: string) => (await admin.from("member_warnings").select("id", { count: "exact", head: true }).eq("user_id", who)).count ?? 0;
  const warned = async () => [await warningsOf(a.id), await warningsOf(b.id), await warningsOf(mod.id)];
  check("nobody starts with a warning", (await warned()).join() === "0,0,0");
  const queue = await getModerationQueue(mod.db);
  const heldComment = queue.find((x) => x.source === "held" && x.memberId === b.id && x.kind === "comment");
  check("a held comment is in the queue under its author", Boolean(heldComment) && heldComment?.memberName === "Blake", heldComment);
  if (heldComment) await moderate(mod.db, heldComment, "warn");
  check("warning a held item warns its author", (await warned()).join() === "0,1,0", await warned());
  if (hello.ok) {
    // Blake reports Alex's message. Warning from that report goes to Alex, who wrote it.
    await reportItem(b.db, "message", hello.id, "spam");
    const report = (await getModerationQueue(mod.db)).find((x) => x.source === "report" && x.kind === "message");
    check("a reported message is in the queue under its author, not the reporter", report?.memberId === a.id, report);
    if (report) await moderate(mod.db, report, "warn");
    check("warning a report warns the author", (await warned()).join() === "1,1,0", await warned());
  }
  // A group is reported to its owner.
  await reportItem(b.db, "group", made.id, "other");
  const groupReport = (await getModerationQueue(mod.db)).find((x) => x.source === "report" && x.kind === "group");
  if (groupReport) await moderate(mod.db, groupReport, "warn");
  check("warning a reported group warns its owner", groupReport?.memberId === a.id && (await warned()).join() === "2,1,0", await warned());
  const log = (await getModerationLog(mod.db)).filter((x) => x.adminName === "Casey" && x.action === "warn");
  check("the log names whose item each warning was for", log.map((x) => x.memberName).join() === "Alex,Alex,Blake", log);

  // Challenges: progress from the member's own logs, through game-sync.
  const started = await startChallenge(a.db, "workouts-3", { groupId: made.id });
  check("a group challenge starts", started.ok, started);
  if (!started.ok) return;
  check("a member joins it", (await joinChallenge(b.db, started.id)).ok);
  await syncGame(a.db);
  const mine = (await listChallenges(a.db)).find((x) => x.id === started.id);
  check("progress counts the workout logged today", mine?.progress === 1 && mine.people.length === 2, mine);
}

/**
 * 1v1s: scores from each member's own logs through game-sync, a result settled by the hourly job with XP to both and the
 * win to the winner, ties, expiry, the limits, under 18s, the pushes queued, and a block ending it.
 */
async function oneOnOnes(a: Member, b: Member) {
  const job = async () => (await admin.rpc("run_one_on_ones")).error;
  const row = async (id: string) => (await admin.from("one_on_ones").select("*").eq("id", id).single()).data as Record<string, unknown>;
  const pushes = async (who: string, type: string) => ((await admin.from("notification_queue").select("payload").eq("user_id", who).eq("kind", "challenge")).data ?? []).filter((n) => (n.payload as { type?: string }).type === type);
  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
  const backdate = (id: string, startedDaysAgo: number) =>
    admin.from("one_on_ones").update({ accepted_at: new Date(Date.now() - startedDaysAgo * 86_400_000).toISOString(), starts_on: daysAgo(startedDaysAgo), ends_on: daysAgo(startedDaysAgo - 6) }).eq("id", id);
  const xpOf = async (who: string) => ((await admin.from("xp_events").select("event_key, type, xp").eq("user_id", who)).data ?? []) as Array<{ event_key: string; type: string; xp: number }>;

  // A friend, accepted, counted from the member's own logs.
  const first = await startOneOnOne(a.db, b.id, "workouts");
  check("1v1: a friend is challenged", first.ok, first);
  if (!first.ok) return;
  check("1v1: the invite is queued as a push", (await pushes(b.id, "one_on_one_invite")).length === 1);
  const again = await startOneOnOne(a.db, b.id, "cores");
  check("1v1: no second one with the same friend while one is on", !again.ok && again.reason === "You already have a 1v1 on with them.", again);
  check("1v1: steps needs a health app on both phones", !(await startOneOnOne(a.db, b.id, "steps")).ok);
  const invite = (await listOneOnOnes(b.db)).find((x) => x.id === first.id);
  check("1v1: the friend sees the invite", invite?.status === "invited" && !invite.sent && invite.them.firstName === "Alex", invite);
  const accepted = await answerOneOnOne(b.db, first.id, true);
  check("1v1: accepted, it starts today", accepted.ok && accepted.status === "live" && (await row(first.id))["starts_on"] === new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" }), accepted);
  await syncGame(a.db);
  const live = (await listOneOnOnes(b.db)).find((x) => x.id === first.id);
  check("1v1: game-sync counts the workout logged today, and the friend sees the count", live?.theirScore === 1 && live.myScore === 0, live);

  // Halfway, once.
  await backdate(first.id, 4);
  check("1v1: the hourly job runs", (await job()) === null);
  await job();
  check("1v1: halfway is queued once for each", (await pushes(a.id, "one_on_one_halfway")).length === 1 && (await pushes(b.id, "one_on_one_halfway")).length === 1);

  // Settled after the 7 days and the grace: a win for Alex.
  await backdate(first.id, 9);
  await admin.from("one_on_one_scores").update({ score: 3 }).eq("one_on_one_id", first.id).eq("user_id", a.id);
  await admin.from("one_on_one_scores").update({ score: 1 }).eq("one_on_one_id", first.id).eq("user_id", b.id);
  const xpBefore = (await xpOf(b.id)).reduce((n, e) => n + e.xp, 0);
  await job();
  const settled = await row(first.id);
  check("1v1: settled with the higher score winning", settled["status"] === "settled" && settled["winner_id"] === a.id, settled);
  check("1v1: the result is queued for both", (await pushes(a.id, "one_on_one_result")).length === 1 && (await pushes(b.id, "one_on_one_result")).length === 1);
  await syncGame(a.db);
  await syncGame(b.db);
  const aXp = (await xpOf(a.id)).filter((e) => e.event_key.includes(first.id));
  const bXp = (await xpOf(b.id)).filter((e) => e.event_key.includes(first.id));
  // Scored by the rules in force when it settled: version 5 (30) from 17 December, the old 50 before.
  const win = scoringRulesAt(Date.now()).xp.challenge_win.xp;
  check("1v1: the winner gets the finish and the win", aXp.map((e) => `${e.type}:${e.xp}`).sort().join() === `challenge_finish:20,challenge_win:${win}`, aXp);
  check("1v1: the other gets the finish, and loses nothing", bXp.map((e) => `${e.type}:${e.xp}`).join() === "challenge_finish:20" && (await xpOf(b.id)).reduce((n, e) => n + e.xp, 0) >= xpBefore + 20, bXp);
  const result = (await listOneOnOnes(b.db)).find((x) => x.id === first.id);
  check("1v1: the result shows from each side", result?.outcome === "loss" && (await listOneOnOnes(a.db)).find((x) => x.id === first.id)?.outcome === "win", result);

  // A tie is a draw.
  const tie = await startOneOnOne(b.db, a.id, "cores");
  if (tie.ok) {
    await answerOneOnOne(a.db, tie.id, true);
    await backdate(tie.id, 9);
    await admin.from("one_on_one_scores").update({ score: 5 }).eq("one_on_one_id", tie.id);
    await job();
    const drawn = await row(tie.id);
    check("1v1: the same score is a draw", drawn["status"] === "settled" && drawn["winner_id"] === null && (await listOneOnOnes(a.db)).find((x) => x.id === tie.id)?.outcome === "draw", drawn);
  } else check("1v1: a second one once the first is over", false, tie);

  // Expiry after 48 hours, and an invite taken back.
  const late = await startOneOnOne(a.db, b.id, "perfect-days");
  if (late.ok) {
    await admin.from("one_on_ones").update({ created_at: new Date(Date.now() - 49 * 3_600_000).toISOString(), expires_at: new Date(Date.now() - 3_600_000).toISOString() }).eq("id", late.id);
    const answered = await answerOneOnOne(b.db, late.id, true);
    check("1v1: an invite expires after 48 hours", answered.ok && answered.status === "expired" && !(await listOneOnOnes(b.db)).some((x) => x.id === late.id), answered);
  } else check("1v1: a new invite after the last expired", false, late);
  const withdrawn = await startOneOnOne(a.db, b.id, "cores");
  if (withdrawn.ok) {
    await cancelOneOnOne(b.db, withdrawn.id);
    check("1v1: only the challenger takes an invite back", (await row(withdrawn.id))["status"] === "invited");
    await cancelOneOnOne(a.db, withdrawn.id);
    check("1v1: the challenger takes it back", (await row(withdrawn.id))["status"] === "cancelled");
  }

  // 3 at a time.
  const friends = await Promise.all(["Ola", "Pat", "Rae", "Sid"].map((n) => user(n)));
  await admin.from("friendships").insert(friends.map((f) => ({ requester_id: a.id, addressee_id: f.id, status: "accepted", accepted_at: new Date().toISOString() })));
  const sent = [];
  for (const f of friends) sent.push(await startOneOnOne(a.db, f.id, "cores"));
  check("1v1: 3 on at a time, invites sent included", sent.slice(0, 3).every((x) => x.ok) && !sent[3]!.ok && sent[3]!.reason === "You have 3 1v1s on. Finish one first.", sent);
  const third = sent[2]!;
  if (third.ok) await cancelOneOnOne(a.db, third.id);
  check("1v1: a place frees up when one ends", (await startOneOnOne(a.db, friends[3]!.id, "cores")).ok);

  // Under 18s: accepted friends only, with Squad on.
  const young = await user("Tam", `${new Date().getUTCFullYear() - 17}-01-01`);
  await admin.from("settings").update({ squad_on: false }).eq("user_id", young.id);
  await admin.from("friendships").insert({ requester_id: b.id, addressee_id: young.id, status: "pending" });
  // The same refusals for an adult friend: what a member reads never says the friend is under 18.
  const grown = await user("Ivy");
  await admin.from("settings").update({ squad_on: false }).eq("user_id", grown.id);
  await admin.from("friendships").insert({ requester_id: b.id, addressee_id: grown.id, status: "pending" });
  const pending = await startOneOnOne(b.db, young.id, "cores");
  const grownPending = await startOneOnOne(b.db, grown.id, "cores");
  check("1v1: under 18s need Squad on first", !pending.ok && pending.reason === "They don’t have Squad on.", pending);
  check("1v1: Squad off reads the same for an adult and an under 18", !grownPending.ok && !pending.ok && grownPending.reason === pending.reason, [grownPending, pending]);
  await admin.from("settings").update({ squad_on: true }).eq("user_id", young.id);
  await admin.from("settings").update({ squad_on: true }).eq("user_id", grown.id);
  const asked = await startOneOnOne(b.db, young.id, "cores");
  const grownAsked = await startOneOnOne(b.db, grown.id, "cores");
  check("1v1: under 18s only with friends who have accepted", !asked.ok && asked.reason === "You can only challenge friends.", asked);
  check("1v1: not yet friends reads the same for an adult and an under 18", !grownAsked.ok && !asked.ok && grownAsked.reason === asked.reason, [grownAsked, asked]);
  await admin.from("friendships").update({ status: "accepted", accepted_at: new Date().toISOString() }).eq("requester_id", b.id).eq("addressee_id", young.id);
  const youngOne = await startOneOnOne(b.db, young.id, "cores");
  check("1v1: and then they can", youngOne.ok, youngOne);
  check("1v1: nobody outside the pair sees it", youngOne.ok && !(await listOneOnOnes(a.db)).some((x) => x.id === youngOne.id) && ((await a.db.from("one_on_ones").select("id").eq("id", youngOne.id)).data ?? []).length === 0);

  // A block ends it.
  const blocked = await startOneOnOne(a.db, friends[0]!.id, "cores");
  const open = blocked.ok ? blocked : { id: sent[0]!.ok ? sent[0]!.id : "" };
  await answerOneOnOne(friends[0]!.db, open.id, true);
  await admin.from("blocks").insert({ user_id: friends[0]!.id, blocked_id: a.id });
  check("1v1: a block cancels it, and neither sees it", (await row(open.id))["status"] === "cancelled" && !(await listOneOnOnes(a.db)).some((x) => x.id === open.id), await row(open.id));
}

/** Training together: joining, limits, the 20-minute bonus once a day, mixed sessions, blocks, under 18s and who sees it. */
async function together(a: Member, b: Member) {
  const accepted = (x: Member, y: Member) => admin.from("friendships").insert({ requester_id: x.id, addressee_id: y.id, status: "accepted", accepted_at: new Date().toISOString() });
  const pushes = async (who: string, type: string) => ((await admin.from("notification_queue").select("payload").eq("user_id", who).eq("kind", "nudge")).data ?? []).filter((n) => (n.payload as { type?: string }).type === type);
  // One fixed clock for the section: every workout finishes a minute before it and is dated its UK day, so the bonus
  // checks pass whatever the time of day (the bonus is earned at the finish, on the member's UK day).
  let clock = Date.now();
  let today = new Date(clock).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
  const xpOf = async (who: string) => ((await admin.from("xp_events").select("event_key, type, xp").eq("user_id", who).eq("type", "train_together")).data ?? []) as Array<{ event_key: string; type: string; xp: number }>;
  const cardio = (activity: string, sec: number, km: number): CardioSummary => ({
    trackingType: "cardio", distanceKm: km, durationSec: sec, avgPaceSecKm: km ? sec / km : 0, avgHr: 0, maxHr: 0, heartRateZones: [], steps: 0, calories: 0, splits: [], route: [], source: "Manual", activity,
  });
  const logged = async (m: Member, session: string, minutes: number, c?: CardioSummary) => {
    const id = crypto.randomUUID();
    await linkTogetherWorkout(m.db, session, id);
    await finishWorkout(m.db, {
      id, date: today, week: 1, programmeId: "together", dayId: "together", title: c ? "Cardio" : "Strength", durationMin: minutes, volumeKg: c ? 0 : 1000, prs: [],
      exercises: c ? [] : [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [{ weightKg: 60, reps: 8, rpe: 8, done: true }] }],
      ...(c ? { cardio: c } : {}), startedAt: clock - 60_000 - minutes * 60_000, finishedAt: clock - 60_000,
    }, { sync: false });
    return id;
  };

  // Start, then join with the code, typed any way.
  const follow = { id: "upper", title: "Upper", estMinutes: 45, exercises: [{ exerciseId: "bench-press", sets: 3, reps: 8, restSec: 90 }] };
  const started = await startTogether(a.db, { activity: "strength", sharedRest: true, follow: follow as never });
  check("together: a session starts with a 6-character code", started.ok && /^[A-HJ-NP-Z2-9]{6}$/.test(started.code), started);
  if (!started.ok) return;
  const s = started.id;
  check("together: one session at a time", !(await startTogether(a.db, { activity: "run", sharedRest: false, follow: null })).ok);
  const joined = await joinTogether(b.db, ` ${started.code.slice(0, 3).toLowerCase()}-${started.code.slice(3)} `, "row");
  check("together: a friend joins with the code", joined.ok && joined.id === s, joined);
  check("together: the host hears they joined", (await pushes(a.id, "together_joined")).length === 1);
  check("together: a wrong code finds nothing", !(await joinTogether(b.db, "ZZZZZZ", "row")).ok);

  // Friends, or group mates, only.
  const stranger = await user("Lou");
  const outsider = await joinTogether(stranger.db, started.code, "run");
  check("together: not someone who is neither a friend nor in a group", !outsider.ok && outsider.reason === JOIN_REFUSAL_TEXT["not-friends"], outsider);
  check("together: nobody outside it sees the session or the live strip",
    ((await stranger.db.from("together_members").select("user_id").eq("session_id", s)).data ?? []).length === 0
      && ((await stranger.db.from("together_sessions").select("id").eq("id", s)).data ?? []).length === 0
      && (await stranger.db.rpc("together_session", { s })).data?.length === 0);
  const mate = await user("Zed");
  const { data: club } = await admin.from("groups").select("id").eq("name", `Run club ${run}`).single();
  await admin.from("group_members").insert({ group_id: club!.id, user_id: mate.id });
  const fromGroup = await joinTogether(mate.db, started.code, "swim-pool");
  check("together: a group mate joins", fromGroup.ok, fromGroup);
  check("together: one session can mix types", sessionKind((await togetherMembers(a.db, s)).map((m) => m.activity)) === "mixed");

  // Invites, from a chat or a card.
  const crew = await Promise.all(["Uma", "Vic", "Wes", "Xan", "Yas"].map((n) => user(n)));
  for (const f of crew) await accepted(a, f);
  const invited = await inviteTogether(a.db, s, crew[0]!.id);
  check("together: a friend is invited, as a push and on Train", invited.ok && (await pushes(crew[0]!.id, "together_invite")).length === 1
    && (await myTogether(crew[0]!.db)).some((x) => x.invited && x.id === s && x.code === started.code), invited);
  check("together: nobody invites a stranger", !(await inviteTogether(a.db, s, stranger.id)).ok);

  // Up to 8.
  const ins = [];
  for (const f of crew) ins.push(await joinTogether(f.db, started.code, f === crew[1] ? "swim-pool" : "strength"));
  check("together: 8 can train together", ins.every((x) => x.ok) && (await togetherMembers(a.db, s)).length === 8, ins);
  await accepted(a, stranger);
  const ninth = await joinTogether(stranger.db, started.code, "run");
  check("together: a 9th is refused", !ninth.ok && ninth.reason === JOIN_REFUSAL_TEXT.full, ninth);

  // The live strip: weights only when shown.
  await sendTogetherLive(b.db, s, { exercise: "Bench press", sets: 2, weight: "60 kg" });
  const hidden = (await togetherMembers(a.db, s)).find((m) => m.userId === b.id);
  check("together: the strip shows exercise and sets, and no weight unless shown", hidden?.exercise === "Bench press" && hidden.sets === 2 && hidden.weight === null, hidden);
  check("together: weights are not even stored", ((await admin.from("together_members").select("weight").eq("session_id", s).eq("user_id", b.id).single()).data?.weight ?? null) === null);
  await sendTogetherLive(b.db, s, { exercise: "Bench press", sets: 3, weight: "60 kg", showWeights: true });
  check("together: with Show my weights on, it shows", (await togetherMembers(a.db, s)).find((m) => m.userId === b.id)?.weight === "60 kg");
  await sendTogetherLive(crew[1]!.db, s, { elapsedSec: 600, distanceM: 500 });
  check("together: cardio shows time and distance", (await togetherMembers(b.db, s)).find((m) => m.userId === crew[1]!.id)?.distanceM === 500);
  check("together: nobody writes the strip directly", ((await b.db.from("together_members").update({ sets: 99 }).eq("session_id", s).eq("user_id", b.id).select()).data ?? []).length === 0);
  await shareRest(b.db, s, 90);
  check("together: the shared rest timer", ((await myTogether(a.db)).find((x) => x.id === s)?.restUntil ?? 0) > Date.now());

  // A block takes someone out.
  await admin.from("blocks").insert({ user_id: b.id, blocked_id: crew[4]!.id });
  check("together: a block takes the blocked member out, and they no longer see it",
    !(await togetherMembers(a.db, s)).some((m) => m.userId === crew[4]!.id) && (await crew[4]!.db.rpc("together_session", { s })).data?.length === 0);
  const back = await joinTogether(crew[4]!.db, started.code, "strength");
  check("together: and they can’t come back", !back.ok, back);

  // The bonus: 20 minutes or more, finished, once a day. Leaving early is fine.
  clock = Date.now(); // set again here, so the workouts sit inside the session's time however long the setup took
  today = new Date(clock).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
  const strength = await logged(b, s, 25);
  const swim = await logged(crew[1]!, s, 21, cardio("swim", 20 * 60, 1));
  const shortRide = await logged(crew[2]!, s, 30, cardio("ride", 19 * 60, 8));
  const row = await logged(crew[3]!, s, 22, cardio("row", 21 * 60, 5));
  await leaveTogether(crew[3]!.db, s);
  for (const m of [b, crew[1]!, crew[2]!, crew[3]!]) await syncGame(m.db);
  check("together: strength for 20 minutes or more earns the bonus", (await xpOf(b.id)).map((e) => `${e.event_key}:${e.xp}`).join() === `together-${today}:20`, await xpOf(b.id));
  check("together: a 20-minute pool swim earns it", (await xpOf(crew[1]!.id)).length === 1);
  check("together: a 19-minute ride does not", (await xpOf(crew[2]!.id)).length === 0);
  check("together: leaving early is fine after 20 minutes of rowing", (await xpOf(crew[3]!.id)).length === 1);
  check("together: the summary has each member’s time and distance", (await togetherMembers(a.db, s)).find((m) => m.workoutId === swim)?.workoutM === 1000);
  void strength; void shortRide; void row;

  // Strava: a member's Strava time, distance and source never reach anyone else in the session.
  const stravaId = crypto.randomUUID();
  await admin.from("workouts").insert({ id: stravaId, user_id: crew[0]!.id, programme_id: "free", day_id: "import", title: "Morning ride", performed_on: today,
    started_at: new Date(clock - 3_600_000).toISOString(), finished_at: new Date(clock - 60_000).toISOString(), duration_min: 59, imported_from: "Strava" });
  await admin.from("cardio_sessions").insert({ user_id: crew[0]!.id, workout_id: stravaId, performed_on: today, tracking_type: "cardio", activity: "ride", duration_sec: 3540, distance_km: 31.4, source: "Strava" });
  await admin.from("together_members").update({ workout_id: stravaId }).eq("session_id", s).eq("user_id", crew[0]!.id);
  const raw = async (m: Member) => ((await m.db.rpc("together_session", { s })).data ?? []).find((r) => r.user_id === crew[0]!.id);
  const seenByOthers = await Promise.all([a, b, mate, crew[1]!].map(raw));
  check("together: another member’s Strava time, distance and source never leave the server",
    seenByOthers.every((r) => r !== undefined && r.workout_sec === null && r.workout_m === null && r.source === "Logged"), seenByOthers);
  const own = await raw(crew[0]!);
  check("together: the member still sees their own Strava workout", own?.source === "Strava" && own.workout_sec === 3540 && own.workout_m === 31400, own);

  // "Trained with", only naming people the reader knows.
  const labels = await togetherLabels(a.db, [strength]);
  const mine = labels.get(strength);
  check("together: Trained with, in history and on posts", mine !== undefined && mine.others === 6 && mine.names[0] === "you" && trainedWithLabel(mine.names, mine.others) === "Trained with you and 5 others", mine);
  check("together: strangers get no labels", (await togetherLabels(stranger.db, [strength])).size === 0);
  const shared = await createPost(b.db, { workoutId: strength, title: "Upper", caption: "", visibility: "friends", photos: [] });
  const onPost = shared.ok ? (await postTogetherLabels(a.db, [shared.id])).get(shared.id) : undefined;
  check("together: the label shows on feed posts", onPost?.others === 6 && onPost.names[0] === "you", { shared, onPost });
  if (shared.ok) await deletePost(b.db, shared.id);

  // Ended by the host. A second session the same day earns nothing more.
  await leaveTogether(a.db, s, true);
  const second = await startTogether(b.db, { activity: "strength", sharedRest: false, follow: null });
  if (second.ok) {
    await logged(b, second.id, 25);
    await syncGame(b.db);
    check("together: once a day per member", (await xpOf(b.id)).length === 1, await xpOf(b.id));
    await leaveTogether(b.db, second.id, true);
  } else check("together: a new session after the last ended", false, second);

  // Under 18s: Squad on, and accepted friends of everyone in it.
  const young = await user("Kit", `${new Date().getUTCFullYear() - 16}-01-01`);
  await admin.from("group_members").insert({ group_id: club!.id, user_id: young.id });
  const kids = await startTogether(a.db, { activity: "run", sharedRest: false, follow: null });
  if (!kids.ok) { check("together: a third session", false, kids); return; }
  await admin.from("settings").update({ squad_on: false }).eq("user_id", young.id);
  const off = await joinTogether(young.db, kids.code, "run");
  check("together: under 18s need Squad on", !off.ok && off.reason === JOIN_REFUSAL_TEXT["squad-off"], off);
  await admin.from("settings").update({ squad_on: true }).eq("user_id", young.id);
  const groupOnly = await joinTogether(young.db, kids.code, "run");
  check("together: under 18s not with group mates who aren’t friends", !groupOnly.ok && groupOnly.reason === JOIN_REFUSAL_TEXT["minor-friends"], groupOnly);
  await accepted(a, young);
  check("together: under 18s with accepted friends", (await joinTogether(young.db, kids.code, "run")).ok);
  const adult = await joinTogether(b.db, kids.code, "run");
  check("together: nobody joins an under 18 they aren’t friends with", !adult.ok && adult.reason === JOIN_REFUSAL_TEXT["minor-friends"], adult);
  await leaveTogether(a.db, kids.id, true);

  // Add from watch or app: workouts from connected apps are offered, Strava's never.
  const since = Date.now() - 3_600_000;
  const importedAt = new Date(Date.now() - 1_800_000).toISOString();
  await admin.from("workouts").insert([
    { user_id: a.id, programme_id: "free", day_id: "import", title: "Watch run", performed_on: today, started_at: importedAt, finished_at: new Date().toISOString(), duration_min: 30, imported_from: "Health Connect" },
    { user_id: a.id, programme_id: "free", day_id: "import", title: "Strava run", performed_on: today, started_at: importedAt, finished_at: new Date().toISOString(), duration_min: 30, imported_from: "Strava" },
  ]);
  const offered = (await importedWorkoutsSince(a.db, since)).map((w) => `${w.title}:${w.source}`);
  check("together: Add from watch or app offers connected apps, never Strava", offered.includes("Watch run:Health Connect") && !offered.some((x) => x.startsWith("Strava")), offered);
  check("together: and only the member's own", !(await importedWorkoutsSince(b.db, since)).some((w) => w.title === "Watch run"));

  await inboxChecks(a, b);
}

/**
 * The notifications inbox (packages/api/src/inbox.ts): only sent items (and messages folded into them, for the count),
 * only your own, never why, blocks hidden, a group chat worded as the group's.
 */
async function inboxChecks(a: Awaited<ReturnType<typeof user>>, b: Awaited<ReturnType<typeof user>>) {
  const inbox = await user("Inbox");
  // A group of the inbox member's own, so its chat is one they are in.
  const group = await createGroup(inbox.db, { name: `Inbox crew ${run}`, description: "", colour: "#006699" });
  check("inbox: a group for the group chat checks", group.ok, group);
  if (!group.ok) return;
  const groupChat = (await listChats(inbox.db)).find((x) => x.groupId === group.id);
  check("inbox: the group has its chat", Boolean(groupChat));
  if (!groupChat) return;
  const direct = crypto.randomUUID();
  const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
  // Every row states local_test and created_at: a bulk insert with mixed keys sends null for a key a row leaves out (23502).
  const { error } = await admin.from("notification_queue").insert([
    { user_id: inbox.id, kind: "friend_request", payload: { from: a.id }, state: "sent", decided_at: at(30), created_at: at(31), local_test: false },
    { user_id: inbox.id, kind: "nudge", payload: { from: b.id }, state: "sent", decided_at: at(29), created_at: at(30), local_test: false },
    { user_id: inbox.id, kind: "comment", payload: { from: a.id, post: crypto.randomUUID() }, state: "held", send_after: at(0), created_at: at(0), local_test: false },
    { user_id: inbox.id, kind: "message", payload: { from: a.id, chat: crypto.randomUUID() }, state: "dropped", reason: "daily-cap", decided_at: at(20), created_at: at(21), local_test: false },
    { user_id: inbox.id, kind: "league_result", payload: { tier: "Gold", outcome: "stayed", rank: 4 }, state: "new", created_at: at(0), local_test: false },
    { user_id: inbox.id, kind: "test", payload: {}, state: "sent", decided_at: at(1), created_at: at(1), local_test: true },
    // Three messages in one direct chat in one send run: the newest is sent, the two before it folded into it.
    { user_id: inbox.id, kind: "message", payload: { from: a.id, chat: direct, kind: "text" }, state: "sent", decided_at: at(10), created_at: at(10), local_test: false },
    { user_id: inbox.id, kind: "message", payload: { from: a.id, chat: direct, kind: "text" }, state: "dropped", reason: "folded", decided_at: at(10), created_at: at(11), local_test: false },
    { user_id: inbox.id, kind: "message", payload: { from: a.id, chat: direct, kind: "text" }, state: "dropped", reason: "folded", decided_at: at(10), created_at: at(12), local_test: false },
    // A message in the group's chat.
    { user_id: inbox.id, kind: "message", payload: { from: a.id, chat: groupChat.id, kind: "text" }, state: "sent", decided_at: at(5), created_at: at(5), local_test: false },
    { user_id: a.id, kind: "nudge", payload: { from: b.id }, state: "sent", decided_at: at(1), created_at: at(1), local_test: false },
  ]);
  if (error) throw error;
  const items = await listInboxItems(inbox.db);
  const kinds = items.map((i) => `${i.kind}${i.folded ? ":folded" : ""}`).sort();
  check("inbox: only sent items and folded messages, test-run, held, new and capped rows left out",
    kinds.join() === "friend_request,message,message,message:folded,message:folded,nudge", kinds);
  check("inbox: never the reason or other queue columns", items.every((i) => Object.keys(i).filter((k) => k !== "folded").sort().join() === "createdAt,id,kind,payload,sentAt"), items[0]);
  const { data: theirs } = await inbox.db.from("notification_queue").select("id").eq("user_id", a.id);
  check("inbox: another member's rows are not readable at all", (theirs ?? []).length === 0, theirs);

  await blockMember(inbox.db, b.id);
  const full = await getInbox(inbox.db);
  check("inbox: the blocked list comes with it", full.blocked.includes(b.id), full.blocked);
  check("inbox: group chats come with their group", full.chatGroups[groupChat.id] === group.id && !(direct in full.chatGroups), full.chatGroups);
  const rows = inboxRows(full.items, {
    lang: "en-GB", minor: false, prefs: DEFAULT_NOTIFICATIONS, blocked: new Set(full.blocked), names: new Map(Object.entries(full.names)),
    groups: new Map(Object.entries(full.groups)), myGroups: full.myGroups ? new Set(full.myGroups) : null, chats: full.chats ? new Set(full.chats) : null,
    friends: full.friends ? new Set(full.friends) : null, chatGroups: new Map(Object.entries(full.chatGroups)),
  });
  const said = rows.map((r) => `${r.title} | ${r.body}`);
  check("inbox: a group chat names the group and the sender, never the words", said[0] === `Inbox crew ${run} | A friend sent a message.`, said);
  check("inbox: folded messages keep their count", said[1] === "A friend | Sent you 3 messages.", said);
  check("inbox: a friend request with no name reads plainly", said[2] === "Friend request | Someone sent you a friend request.", said);
  check("inbox: a row from a blocked member is hidden", rows.length === 3 && !said.some((s) => s.includes("nudged")), said);
}

let crashed = false;
try { await main(); } catch (e) { crashed = true; console.error(e); }
for (const id of users) {
  const { data } = await admin.storage.from("post-photos").list(id);
  if (data?.length) await admin.storage.from("post-photos").remove(data.map((f) => `${id}/${f.name}`));
  // A report outlives both accounts, so this run's own go first.
  await admin.from("reports").delete().eq("reported_id", id);
  await admin.from("held_items").delete().eq("user_id", id);
  await admin.from("challenges").delete().eq("created_by", id);
  await admin.from("moderation_actions").delete().eq("admin_id", id);
  await admin.auth.admin.deleteUser(id).catch(() => {});
}
for (const id of leagues) await admin.from("leagues").delete().eq("id", id);
for (const [name, pass, detail] of results) console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass || !detail ? "" : `  ${detail}`}`);
const failed = results.filter((r) => !r[1]).length;
console.log(`\n${results.length - failed}/${results.length} checks passed. Test users deleted.`);
if (crashed || failed) process.exit(1);
