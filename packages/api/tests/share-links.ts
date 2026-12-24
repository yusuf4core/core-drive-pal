// Public share links through packages/api and the squad edge function: make a link, read it as the public would
// (the site's page and picture, through the share-page function), delete it, and every refusal: another member,
// under 18s, Strava, cards that may not have one, a picture that is not a card, the rate limit (attempts, at once, a
// day, live links, live links at once), suspension, a rude first name, stats the card does not show, an admin looking
// a link up and taking it down, support reports, a deleted workout, and account deletion taking the links and
// pictures with it. The picture is private: it stops with its page. Makes and deletes its own members.
//
// Usage: bun packages/api/tests/share-links.ts (against the local stack: bun run local:test -- share-links, with
// bun run functions:local-stack running, which turns the PUBLIC_SHARE_LINKS switch on).
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY.
import "../scripts/not-live";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TEST_DATA } from "@4core/core/moderation";
import { SHARE_LINKS_A_DAY, SHARE_LINKS_A_MINUTE, SHARE_LINKS_LIVE_MAX, shareLinkUrl, type ShareLinkInput } from "@4core/core/share-links";
import {
  createFourCoreClient,
  deleteMyAccount,
  deleteShareLink,
  deleteWorkout,
  exportMyData,
  getModerationLog,
  getModerationQueue,
  listShareLinks,
  lookUpShareLink,
  makeShareLink,
  MemberError,
  memberMessage,
  moderate,
  takeDownShareLink,
  type Db,
} from "../src/index";
import { functionsFetch } from "./local-functions";
// @ts-expect-error plain JavaScript module
import { respond, respondPicture } from "../../../apps/site/share-page.mjs";

const url = need("SUPABASE_URL");
const publishable = need("SUPABASE_PUBLISHABLE_KEY");
const admin = createClient(url, need("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const anon = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
const site = JSON.parse(readFileSync(join(import.meta.dir, "../../../apps/site/site.config.json"), "utf8"));
const run = Date.now().toString(36);
const results: Array<[string, boolean, string | undefined]> = [];
const check = (name: string, pass: boolean, detail?: unknown) => results.push([name, pass, detail === undefined ? undefined : JSON.stringify(detail)]);
const users = new Set<string>();

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const fixture = (name: string) => new Uint8Array(readFileSync(join(import.meta.dir, "fixtures", name)));
const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");
/** The story card with an EXIF block carrying a marker, as a phone might add: it must never reach the public. */
function withExif(jpeg: Uint8Array): Uint8Array {
  const payload = new TextEncoder().encode("Exif\0\0GPS-SECRET-51.5074N");
  const segment = new Uint8Array([0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 0xff, ...payload]);
  return new Uint8Array([...jpeg.subarray(0, 2), ...segment, ...jpeg.subarray(2)]);
}
const CARD = base64(withExif(fixture("share-card-story.jpg")));
// What a member sees when a call is refused (core member-error.ts): the squad function's own words, or our general
// words when the call itself failed. Never raw database or network text.
const SERVER_TRY_AGAIN = "That didn’t work. Try again.";
const GENERAL = "That didn’t work. Try again in a moment.";
/** The words a member would see for a refused call, or null if it was not refused with a MemberError. */
async function refusedWith(call: Promise<unknown>): Promise<string | null> {
  try {
    await call;
    return null;
  } catch (e) {
    return e instanceof MemberError ? memberMessage(e) : `not a MemberError: ${String(e)}`;
  }
}

async function member(label: string, dateOfBirth = "1990-03-04", firstName = "Sharon Smith"): Promise<{ id: string; db: Db }> {
  const email = `share-${label}-${run}@example.com`;
  const password = `Share-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: firstName, date_of_birth: dateOfBirth } });
  if (error) throw error;
  users.add(data.user.id);
  const db = createFourCoreClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: functionsFetch } });
  const signIn = await db.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  return { id: data.user.id, db };
}

async function workout(userId: string, importedFrom: string | null = null): Promise<string> {
  const id = crypto.randomUUID();
  const { error } = await admin.from("workouts").insert({ id, user_id: userId, performed_on: new Date().toISOString().slice(0, 10), programme_id: "own", day_id: "own", title: "Upper A", finished_at: new Date().toISOString(), imported_from: importedFrom });
  if (error) throw error;
  return id;
}

const summary = (workoutId: string): ShareLinkInput => ({ kind: "workout", card: "summary", workoutId, title: "Upper A", stats: [{ id: "duration", label: "Duration", value: "52 min" }, { id: "sets", label: "Sets", value: "18" }] });
const siteEnv = { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: publishable };
/** The page as the site serves it, through the share-page function on this machine. */
const page = async (id: string) => {
  const res: Response = await respond({ id, env: siteEnv, config: site, fetchImpl: functionsFetch });
  return { status: res.status, html: await res.text() };
};
/** The picture as the site serves it (app.4corefuel.com/s/<id>/picture). */
const picture = async (id: string) => {
  const res: Response = await respondPicture({ id, env: siteEnv, fetchImpl: functionsFetch });
  return { status: res.status, bytes: new Uint8Array(await res.arrayBuffer()) };
};
/** The bucket's public address, which must never work: the bucket is private. */
const publicAddress = (id: string) => `${url}/storage/v1/object/public/share-cards/${id}.jpg?t=${Date.now()}`;

try {
  const a = await member("a");
  const b = await member("b", "1992-07-08", "Ben");
  const young = await member("young", `${new Date().getUTCFullYear() - 17}-01-01`, "Yasmin");
  const ownWorkout = await workout(a.id);

  // Make.
  const made = await makeShareLink(a.db, { ...summary(ownWorkout), image: CARD });
  check("make: an adult makes a link for their own workout", made.ok && made.url === shareLinkUrl(made.id), made);
  if (!made.ok) throw new Error("no link to test");
  const row = (await admin.from("share_links").select("*").eq("id", made.id).single()).data;
  check("make: the first name only is saved", row?.first_name === "Sharon", row?.first_name);
  check("make: the picture is stored by link, not by member", row?.image_path === `${made.id}.jpg` && !String(row?.image_path).includes(a.id), row?.image_path);
  check("make: marked unchecked (no moderation key on the local stack, test accounts only)", row?.moderation === "unchecked", row?.moderation);

  // Read publicly: only through the share-page function, which the site calls.
  const direct = await anon.rpc("public_share_link", { link_id: made.id });
  check("public: the database function is not open to the public (only share-page reads it)", direct.error !== null || (direct.data ?? []).length === 0, direct.error?.message ?? direct.data);
  const fn = await functionsFetch(`${url}/functions/v1/share-page?id=${made.id}`);
  const answer = (await fn.json()) as { ok: boolean; link?: Record<string, unknown> };
  const shown = answer.link;
  check("public: share-page gives the live link's public fields", fn.status === 200 && shown?.["first_name"] === "Sharon" && shown?.["title"] === "Upper A" && JSON.stringify(shown?.["stats"]) === JSON.stringify(summary(ownWorkout).stats), shown);
  check("public: no member id, workout id, username or surname", !JSON.stringify(shown).match(new RegExp(`${a.id}|${ownWorkout}|Smith|username`)), shown);
  const image = await picture(made.id);
  check("public: the picture is served through the site as a JPEG", image.status === 200 && image.bytes[0] === 0xff && image.bytes[1] === 0xd8, image.status);
  check("public: the picture has no metadata left (EXIF stripped)", !Buffer.from(image.bytes).toString("latin1").includes("GPS-SECRET") && !Buffer.from(image.bytes).toString("latin1").includes("Exif"));
  check("public: the bucket itself is private (its public address does not work)", (await fetch(publicAddress(made.id))).status >= 400);
  const live = await page(made.id);
  check("page: Train with Sharon on 4Core, with the card and Join 4Core", live.status === 200 && live.html.includes("Train with Sharon on 4Core") && live.html.includes(`/s/${made.id}/picture`) && /href="\/invite\/[A-HJ-NP-Z2-9]{8}">Join 4Core/.test(live.html), live.status);
  check("page: no surname, and nothing from storage", !live.html.includes("Smith") && !live.html.includes("storage/v1"));
  const mine = await listShareLinks(a.db);
  const thumb = mine[0] ? await fetch(mine[0].imageUrl) : null;
  check("list: the member sees their link, with a thumbnail that loads", mine.length === 1 && mine[0]?.id === made.id && thumb?.status === 200, { mine, status: thumb?.status });
  check("list: another member sees none of it", (await listShareLinks(b.db)).length === 0);
  const sneaky = await b.db.storage.from("share-cards").createSignedUrl(`${made.id}.jpg`, 60);
  check("list: another member cannot sign a link to the picture", sneaky.error !== null || !sneaky.data?.signedUrl, sneaky.data);

  // Another member cannot delete it.
  const theirs = await refusedWith(deleteShareLink(b.db, made.id));
  check("delete: another member cannot delete it, and sees our words", theirs === SERVER_TRY_AGAIN && (await page(made.id)).status === 200, theirs);

  // Delete.
  await deleteShareLink(a.db, made.id);
  const gone = await functionsFetch(`${url}/functions/v1/share-page?id=${made.id}`);
  check("delete: share-page reads nothing", gone.status === 404, gone.status);
  const goneImage = await picture(made.id);
  check("delete: the picture stops loading", goneImage.status === 404, goneImage.status);
  const removed = await page(made.id);
  check("delete: the page says the link isn’t working, and nothing from it", removed.status === 404 && removed.html.includes("This link isn’t working") && !removed.html.includes("Sharon"), removed.status);
  check("delete: the list no longer shows it", (await listShareLinks(a.db)).length === 0);
  check("delete: the row is kept, marked deleted (soft delete)", Boolean((await admin.from("share_links").select("deleted_at").eq("id", made.id).single()).data?.deleted_at));
  const again = await refusedWith(deleteShareLink(a.db, made.id));
  check("delete: deleting twice is fine", again === null, again);

  // Refusals. Every attempt counts towards the rate limit, so each starts with a clean slate here.
  const fresh = async (...ids: string[]) => void (await admin.from("share_link_attempts").delete().in("user_id", ids));
  await fresh(a.id, b.id, young.id);
  const youngWorkout = await workout(young.id);
  const under = await makeShareLink(young.db, { ...summary(youngWorkout), image: CARD });
  check("refused: under 18s (image only, no link)", !under.ok && under.code === "under18", under);
  const stravaWorkout = await workout(a.id, "Strava");
  const strava = await makeShareLink(a.db, { ...summary(stravaWorkout), image: CARD });
  check("refused: a card from a Strava session", !strava.ok && strava.code === "strava", strava);
  const cores = await makeShareLink(a.db, { ...summary(ownWorkout), card: "cores" as never, image: CARD });
  check("refused: the 4 Cores card (food and water)", !cores.ok && cores.code === "card", cores);
  const route = await makeShareLink(a.db, { ...summary(ownWorkout), card: "route" as never, image: CARD });
  check("refused: the route card, never on a link", !route.ok && route.code === "card", route);
  const notMine = await makeShareLink(b.db, { ...summary(ownWorkout), image: CARD });
  check("refused: someone else's workout", !notMine.ok && notMine.code === "workout", notMine);
  await fresh(a.id);
  const wrongSize = await makeShareLink(a.db, { ...summary(ownWorkout), image: base64(fixture("wrong-size.jpg")) });
  check("refused: a picture that is not a whole card", !wrongSize.ok && wrongSize.code === "image", wrongSize);
  const png = await makeShareLink(a.db, { ...summary(ownWorkout), image: base64(new Uint8Array(readFileSync(join(import.meta.dir, "../../../apps/site/public/icon-512.png")))) });
  check("refused: not a JPEG", !png.ok && png.code === "image", png);
  check("refused: nothing was made by any refusal", ((await admin.from("share_links").select("id", { count: "exact", head: true }).in("user_id", [a.id, b.id, young.id])).count ?? 0) === 1);

  // Rate limit: refused attempts count. Two refused pictures and a good one use up the minute, so the next good one
  // is told to slow down.
  const tries = await admin.from("share_link_attempts").select("id", { count: "exact", head: true }).eq("user_id", a.id);
  check("rate limit: refused attempts are counted", tries.count === 2, tries.count);
  const third = await makeShareLink(a.db, { ...summary(ownWorkout), image: CARD });
  const fourth = await makeShareLink(a.db, { ...summary(ownWorkout), image: CARD });
  check(`rate limit: ${SHARE_LINKS_A_MINUTE} attempts a minute, refused ones included`, third.ok && !fourth.ok && fourth.code === "slowDown", { third, fourth });
  if (third.ok) await deleteShareLink(a.db, third.id);

  // Requests sent at the same time cannot get past it: the slot is claimed in the database, under a lock.
  await fresh(b.id);
  const league = { kind: "league" as const, card: "league" as const, workoutId: null, title: "Gold league", stats: [] };
  const together = await Promise.all(Array.from({ length: SHARE_LINKS_A_MINUTE + 3 }, () => makeShareLink(b.db, { ...league, image: CARD })));
  const codes = together.map((r) => (r.ok ? "ok" : (r.code ?? r.reason)));
  check(`rate limit: ${SHARE_LINKS_A_MINUTE + 3} at once, exactly ${SHARE_LINKS_A_MINUTE} made`, codes.filter((x) => x === "ok").length === SHARE_LINKS_A_MINUTE && codes.filter((x) => x === "slowDown").length === 3, codes);
  const bAttempts = await admin.from("share_link_attempts").select("id", { count: "exact", head: true }).eq("user_id", b.id);
  check("rate limit: refused ones are not claimed, so the count stays at the limit", bAttempts.count === SHARE_LINKS_A_MINUTE, bAttempts.count);

  // And a day: earlier attempts today count.
  const c = await member("c", "1988-01-01", "Cara");
  const earlier = Array.from({ length: SHARE_LINKS_A_DAY }, (_, i) => ({ user_id: c.id, created_at: new Date(Date.now() - (i + 2) * 600_000).toISOString() }));
  const seeded = await admin.from("share_link_attempts").insert(earlier);
  if (seeded.error) throw seeded.error;
  const daily = await makeShareLink(c.db, { ...league, image: CARD });
  check(`rate limit: ${SHARE_LINKS_A_DAY} a day`, !daily.ok && daily.code === "tooMany", daily);

  // At most SHARE_LINKS_LIVE_MAX live links, so Shared links always lists them all.
  const full = await member("full", "1985-05-05", "Fran");
  const many = Array.from({ length: SHARE_LINKS_LIVE_MAX }, (_, i) => {
    const id = `${run}${"y".repeat(22)}`.slice(0, 18) + String(i).padStart(4, "0");
    return { id, user_id: full.id, kind: "league", card: "league", image_path: `${id}.jpg`, width: 1080, height: 1920 };
  });
  const seededLinks = await admin.from("share_links").insert(many);
  if (seededLinks.error) throw seededLinks.error;
  const tooMany = await makeShareLink(full.db, { ...league, image: CARD });
  check(`live links: at most ${SHARE_LINKS_LIVE_MAX}, then delete some first`, !tooMany.ok && tooMany.code === "full", tooMany);
  check("live links: the list shows every one", (await listShareLinks(full.db)).length === SHARE_LINKS_LIVE_MAX);
  // One short of the cap, three at once: links still being made count, so exactly one is made.
  await admin.from("share_links").delete().eq("id", many[0]!.id);
  await fresh(full.id);
  const atOnce = await Promise.all(Array.from({ length: SHARE_LINKS_A_MINUTE }, () => makeShareLink(full.db, { ...league, image: CARD })));
  const atOnceCodes = atOnce.map((r) => (r.ok ? "ok" : (r.code ?? r.reason)));
  const liveNow = (await admin.from("share_links").select("id", { count: "exact", head: true }).eq("user_id", full.id).is("deleted_at", null)).count;
  check(`live links: ${SHARE_LINKS_LIVE_MAX - 1} live and ${SHARE_LINKS_A_MINUTE} at once make ${SHARE_LINKS_LIVE_MAX}, never more`, atOnceCodes.filter((x) => x === "ok").length === 1 && atOnceCodes.filter((x) => x === "full").length === SHARE_LINKS_A_MINUTE - 1 && liveNow === SHARE_LINKS_LIVE_MAX, { atOnceCodes, liveNow });
  const settled = await admin.from("share_link_attempts").select("settled_at").eq("user_id", full.id);
  check("live links: every attempt is settled when it is done", (settled.data ?? []).length > 0 && (settled.data ?? []).every((x) => x.settled_at !== null), settled.data);
  for (const r of atOnce) if (r.ok) await deleteShareLink(full.db, r.id);
  await admin.from("share_links").delete().eq("user_id", full.id);

  // A rude first name is never saved: the link is made with no name, and the page uses its no-name words. Direction
  // characters (here a right-to-left override) are taken out first, so they cannot hide a word.
  const rude = await member("rude", "1987-06-06", "Fuckface\u202E Smith");
  const rudeLink = await makeShareLink(rude.db, { ...league, image: CARD });
  const rudeRow = rudeLink.ok ? (await admin.from("share_links").select("first_name").eq("id", rudeLink.id).single()).data : null;
  const rudePage = rudeLink.ok ? await page(rudeLink.id) : null;
  check("name: a rude first name is saved as none, and the page has no name", rudeLink.ok && rudeRow?.first_name === null && rudePage?.status === 200 && rudePage.html.includes("<h1>Train on 4Core</h1>") && !/Fuck|Smith|\u202E/.test(rudePage.html), { rudeLink, rudeRow });

  // Only the stats the card shows are saved: the Summary's, never the streak or personal bests, and none on others.
  await fresh(a.id);
  const statsLink = await makeShareLink(a.db, { ...summary(ownWorkout), stats: [{ id: "duration", label: "Duration", value: "52 min" }, { id: "streak", label: "Streak", value: "12 days" }, { id: "prs", label: "Personal bests", value: "3" }, { label: "Sneaky", value: "1" } as never], image: CARD });
  const statsRow = statsLink.ok ? (await admin.from("share_links").select("stats").eq("id", statsLink.id).single()).data : null;
  check("stats: only those the Summary card shows are saved", statsLink.ok && JSON.stringify(statsRow?.stats) === JSON.stringify([{ id: "duration", label: "Duration", value: "52 min" }]), statsRow);
  const musclesLink = await makeShareLink(a.db, { ...summary(ownWorkout), card: "muscles", image: CARD });
  const musclesRow = musclesLink.ok ? (await admin.from("share_links").select("stats").eq("id", musclesLink.id).single()).data : null;
  check("stats: none on a card that shows none", musclesLink.ok && JSON.stringify(musclesRow?.stats) === "[]", musclesRow);
  if (statsLink.ok) await deleteShareLink(a.db, statsLink.id);
  if (musclesLink.ok) await deleteShareLink(a.db, musclesLink.id);

  // A suspended member's links show nothing, and they cannot make one.
  await fresh(c.id);
  const cLink = await makeShareLink(c.db, { ...league, image: CARD });
  check("suspension: a link to test with", cLink.ok, cLink);
  if (!cLink.ok) throw new Error("no link for c");
  await admin.from("squad_suspensions").upsert({ user_id: c.id, until: new Date(Date.now() + 3_600_000).toISOString(), reason: "Test" });
  const pausedPage = await page(cLink.id);
  check("suspension: the page says the link isn’t working while they are suspended", pausedPage.status === 404 && !pausedPage.html.includes("Cara"), pausedPage.status);
  check("suspension: and the picture stops loading", (await picture(cLink.id)).status === 404);
  const pausedMake = await makeShareLink(c.db, { ...league, image: CARD });
  check("suspension: no new link while suspended", !pausedMake.ok && pausedMake.code === "paused", pausedMake);
  await admin.from("squad_suspensions").delete().eq("user_id", c.id);
  check("suspension: the page is back once the pause ends", (await page(cLink.id)).status === 200);

  // An admin takes a link down from a Report this page email: the page is removed, the picture is gone, and it is in
  // the moderation log. A member who is not an admin cannot.
  const mod = await member("mod", "1980-02-02", "Mo");
  await admin.from("admins").insert({ user_id: mod.id });
  const refusedLookUp = await refusedWith(lookUpShareLink(a.db, cLink.url));
  check("look up: a member who is not an admin cannot, and sees our general words", refusedLookUp === GENERAL, refusedLookUp);
  const found = await lookUpShareLink(mod.db, cLink.url);
  const foundPicture = found.ok && found.imageUrl ? await fetch(found.imageUrl) : null;
  check("look up: an admin sees the first name, title and picture before taking it down", found.ok && found.name === "Cara" && found.title === "Gold league" && foundPicture?.status === 200, found);
  const nothing = await lookUpShareLink(mod.db, `https://app.4corefuel.com/s/${"Z".repeat(22)}`);
  check("look up: no live page at an unknown link", !nothing.ok && nothing.reason === "No live page at that link", nothing);
  const refusedTakeDown = await refusedWith(takeDownShareLink(a.db, { link: cLink.url }));
  check("take down: a member who is not an admin cannot, and sees our general words", refusedTakeDown === GENERAL && (await page(cLink.id)).status === 200, refusedTakeDown);
  await takeDownShareLink(mod.db, { link: cLink.url }, "Reported by email");
  const takenPage = await page(cLink.id);
  check("take down: the page says the link isn’t working", takenPage.status === 404 && takenPage.html.includes("This link isn’t working"), takenPage.status);
  check("take down: the picture stops loading", (await picture(cLink.id)).status === 404);
  const log = await getModerationLog(mod.db);
  check("take down: in the moderation log, against the member", log.some((l) => l.action === "delete" && l.source === "share_link" && l.kind === "share_link" && l.memberName === "Cara" && l.note === "Reported by email"), log.slice(0, 3));
  check("take down: gone from the member's list too", (await listShareLinks(c.db)).length === 0);

  // Words that suggest someone is struggling: the link is made, as a post would be, and the team gets a report they
  // can act on from the queue (Delete takes the page down).
  await fresh(c.id);
  const worried = await makeShareLink(c.db, { ...league, title: "I want to die", image: CARD });
  const raised = (await admin.from("reports").select("id, kind, reason").eq("reported_id", c.id).eq("kind", "share_link")).data ?? [];
  check("support: a cry for help raises a report for the team", worried.ok && raised.length === 1 && raised[0]?.reason === "self-harm", { worried, raised });
  const queued = (await getModerationQueue(mod.db)).find((q) => q.kind === "share_link" && q.memberId === c.id);
  check("support: it is in the moderation queue as a public page", Boolean(queued), queued);
  if (queued && worried.ok) {
    await moderate(mod.db, queued, "delete", "Checked in");
    const worriedPage = await page(worried.id);
    check("support: Delete from the queue takes the page down, picture and all", worriedPage.status === 404 && (await picture(worried.id)).status === 404, worriedPage.status);
    const after = (await getModerationLog(mod.db)).find((l) => l.source === "report" && l.kind === "share_link");
    check("support: and it is logged as a reported public page", after?.action === "delete", after);
  }

  // Deleting a workout removes its link, and its picture.
  await fresh(a.id);
  const doomed = await workout(a.id);
  const doomedLink = await makeShareLink(a.db, { ...summary(doomed), image: CARD });
  check("workout deleted: a link to test with", doomedLink.ok, doomedLink);
  if (doomedLink.ok) {
    await deleteWorkout(a.db, doomed);
    const doomedPage = await page(doomedLink.id);
    check("workout deleted: the page says the link isn’t working, and the picture stops at once", doomedPage.status === 404 && (await picture(doomedLink.id)).status === 404, doomedPage.status);
    // The picture goes on the squad function's next sweep: any link action, here deleting an old link again.
    await deleteShareLink(a.db, made.id);
    const swept = (await admin.from("share_links").select("picture_removed_at").eq("id", doomedLink.id).single()).data;
    const stored = await admin.storage.from("share-cards").list("", { search: doomedLink.id });
    check("workout deleted: the picture is removed from storage", Boolean(swept?.picture_removed_at) && (stored.data ?? []).length === 0, swept);
  }

  // Export my data includes them.
  const exported = await exportMyData(b.db);
  const exportedLinks = (exported.tables["share_links"] ?? []) as Array<{ id: string }>;
  const exportedFiles = exported.files.filter((f) => f.bucket === "share-cards");
  const firstFile = exportedFiles[0]?.url ? await fetch(exportedFiles[0].url) : null;
  check("export: the links are in Export my data, with their pictures", exportedLinks.length === SHARE_LINKS_A_MINUTE && exportedFiles.length === SHARE_LINKS_A_MINUTE && firstFile?.status === 200, { links: exportedLinks.length, files: exportedFiles.length, status: firstFile?.status });

  // Account deletion removes the links and their pictures.
  const bLinks = (await admin.from("share_links").select("id, image_path").eq("user_id", b.id)).data ?? [];
  await deleteMyAccount(b.db);
  users.delete(b.id);
  const bLeft = (await admin.from("share_links").select("id", { count: "exact", head: true }).eq("user_id", b.id)).count ?? 0;
  const pictures = await Promise.all(bLinks.map(async (l) => (await picture(l.id as string)).status));
  const files = await admin.storage.from("share-cards").list("", { limit: 1000, search: String(bLinks[0]?.id ?? "none") });
  check("account deletion: no links left", bLinks.length === SHARE_LINKS_A_MINUTE && bLeft === 0, { before: bLinks.length, after: bLeft });
  check("account deletion: no pictures left", pictures.every((s) => s >= 400) && (files.data ?? []).length === 0, pictures);
  const pagesAfter = await Promise.all(bLinks.map(async (l) => (await page(l.id as string)).status));
  check("account deletion: every page says removed", pagesAfter.every((s) => s === 404), pagesAfter);
} catch (error) {
  check("ran without errors", false, String(error));
} finally {
  for (const id of users) {
    const links = (await admin.from("share_links").select("image_path").eq("user_id", id)).data ?? [];
    if (links.length) await admin.storage.from("share-cards").remove(links.map((l) => l.image_path as string));
    await admin.auth.admin.deleteUser(id).catch(() => {});
  }
  console.log(`Test members deleted: ${users.size}`);
}

for (const [name, pass, detail] of results) console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass || !detail ? "" : `  ${detail}`}`);
if (results.some(([, pass]) => !pass)) process.exit(1);
