// Public share links through packages/api and the squad edge function: make a link, read it as the public would
// (the database function and the site's page), delete it, and every refusal: another member, under 18s, Strava,
// cards that may not have one, a picture that is not a card, the rate limit, and account deletion taking the links
// and pictures with it. Makes and deletes its own members.
//
// Usage: bun packages/api/tests/share-links.ts (against the local stack: bun run local:test -- share-links, with
// bun run functions:local-stack running).
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY.
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TEST_DATA } from "@4core/core/moderation";
import { SHARE_LINKS_A_DAY, SHARE_LINKS_A_MINUTE, shareLinkUrl, type ShareLinkInput } from "@4core/core/share-links";
import { createFourCoreClient, deleteMyAccount, deleteShareLink, exportMyData, listShareLinks, makeShareLink, type Db } from "../src/index";
import { functionsFetch } from "./local-functions";
// @ts-expect-error plain JavaScript module
import { respond } from "../../../apps/site/share-page.mjs";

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

const summary = (workoutId: string): ShareLinkInput => ({ kind: "workout", card: "summary", workoutId, title: "Upper A", stats: [{ label: "Duration", value: "52 min" }, { label: "Sets", value: "18" }] });
const imageAt = (path: string) => `${url}/storage/v1/object/public/share-cards/${path}?t=${Date.now()}`;
const page = async (id: string) => {
  const res: Response = await respond({ id, env: { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: publishable }, config: site });
  return { status: res.status, html: await res.text() };
};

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

  // Read publicly.
  const read = await anon.rpc("public_share_link", { link_id: made.id });
  const shown = (read.data ?? [])[0] as Record<string, unknown> | undefined;
  check("public: anyone reads the live link's public fields", !read.error && shown?.["first_name"] === "Sharon" && shown?.["title"] === "Upper A" && JSON.stringify(shown?.["stats"]) === JSON.stringify(summary(ownWorkout).stats), read.error?.message ?? shown);
  check("public: no member id, workout id, username or surname", !JSON.stringify(shown).match(new RegExp(`${a.id}|${ownWorkout}|Smith|username`)), shown);
  const image = await fetch(imageAt(`${made.id}.jpg`));
  const bytes = new Uint8Array(await image.arrayBuffer());
  check("public: the picture is served as a JPEG", image.status === 200 && bytes[0] === 0xff && bytes[1] === 0xd8, image.status);
  check("public: the picture has no metadata left (EXIF stripped)", !Buffer.from(bytes).toString("latin1").includes("GPS-SECRET") && !Buffer.from(bytes).toString("latin1").includes("Exif"));
  const live = await page(made.id);
  check("page: Train with Sharon on 4Core, with the card and Join 4Core", live.status === 200 && live.html.includes("Train with Sharon on 4Core") && live.html.includes(`share-cards/${made.id}.jpg`) && /href="\/invite\/[A-HJ-NP-Z2-9]{8}">Join 4Core/.test(live.html), live.status);
  check("page: no surname", !live.html.includes("Smith"));
  const mine = await listShareLinks(a.db);
  check("list: the member sees their link", mine.length === 1 && mine[0]?.id === made.id && mine[0]?.imageUrl.endsWith(`/share-cards/${made.id}.jpg`), mine);
  check("list: another member sees none of it", (await listShareLinks(b.db)).length === 0);

  // Another member cannot delete it.
  let theirs = "deleted";
  await deleteShareLink(b.db, made.id).catch((e: Error) => (theirs = e.message));
  const still = await anon.rpc("public_share_link", { link_id: made.id });
  check("delete: another member cannot delete it", theirs !== "deleted" && (still.data ?? []).length === 1, theirs);

  // Delete.
  await deleteShareLink(a.db, made.id);
  const gone = await anon.rpc("public_share_link", { link_id: made.id });
  check("delete: the public reads nothing", !gone.error && (gone.data ?? []).length === 0, gone.data);
  const goneImage = await fetch(imageAt(`${made.id}.jpg`));
  check("delete: the picture is gone", goneImage.status >= 400, goneImage.status);
  const removed = await page(made.id);
  check("delete: the page says the link has been removed, and nothing from it", removed.status === 404 && removed.html.includes("This link has been removed") && !removed.html.includes("Sharon"), removed.status);
  check("delete: the list no longer shows it", (await listShareLinks(a.db)).length === 0);
  check("delete: the row is kept, marked deleted (soft delete)", Boolean((await admin.from("share_links").select("deleted_at").eq("id", made.id).single()).data?.deleted_at));
  let again = "ok";
  await deleteShareLink(a.db, made.id).catch((e: Error) => (again = e.message));
  check("delete: deleting twice is fine", again === "ok", again);

  // Refusals.
  const youngWorkout = await workout(young.id);
  const under = await makeShareLink(young.db, { ...summary(youngWorkout), image: CARD });
  check("refused: under 18s (image only, no link)", !under.ok && under.code === "under18", under);
  const stravaWorkout = await workout(a.id, "Strava");
  const strava = await makeShareLink(a.db, { ...summary(stravaWorkout), image: CARD });
  check("refused: a card from a Strava session", !strava.ok && strava.code === "strava", strava);
  const cores = await makeShareLink(a.db, { ...summary(ownWorkout), card: "cores" as never, image: CARD });
  check("refused: the 4 Cores card (food and water)", !cores.ok && cores.code === "card", cores);
  const notMine = await makeShareLink(b.db, { ...summary(ownWorkout), image: CARD });
  check("refused: someone else's workout", !notMine.ok && notMine.code === "workout", notMine);
  const wrongSize = await makeShareLink(a.db, { ...summary(ownWorkout), image: base64(fixture("wrong-size.jpg")) });
  check("refused: a picture that is not a whole card", !wrongSize.ok && wrongSize.code === "image", wrongSize);
  const png = await makeShareLink(a.db, { ...summary(ownWorkout), image: base64(new Uint8Array(readFileSync(join(import.meta.dir, "../../../apps/site/public/icon-512.png")))) });
  check("refused: not a JPEG", !png.ok && png.code === "image", png);
  check("refused: nothing was made by any refusal", ((await admin.from("share_links").select("id", { count: "exact", head: true }).in("user_id", [a.id, b.id, young.id])).count ?? 0) === 1);

  // Rate limit: a few a minute.
  const codes: string[] = [];
  for (let i = 0; i < SHARE_LINKS_A_MINUTE + 1; i++) {
    const r = await makeShareLink(b.db, { kind: "league", card: "league", workoutId: null, title: "Gold league", stats: [], image: CARD });
    codes.push(r.ok ? "ok" : (r.code ?? r.reason));
  }
  check(`rate limit: ${SHARE_LINKS_A_MINUTE} a minute, then slow down`, codes.slice(0, SHARE_LINKS_A_MINUTE).every((c) => c === "ok") && codes.at(-1) === "slowDown", codes);
  // And a day: earlier links today count, deleted ones too.
  const c = await member("c", "1988-01-01", "Cara");
  const earlier = Array.from({ length: SHARE_LINKS_A_DAY }, (_, i) => {
    const id = `${run}${"x".repeat(22)}`.slice(0, 18) + String(i).padStart(4, "0");
    return { id, user_id: c.id, kind: "league", card: "league", image_path: `${id}.jpg`, width: 1080, height: 1920, created_at: new Date(Date.now() - (i + 2) * 600_000).toISOString(), deleted_at: new Date().toISOString() };
  });
  const seeded = await admin.from("share_links").insert(earlier);
  if (seeded.error) throw seeded.error;
  const daily = await makeShareLink(c.db, { kind: "league", card: "league", workoutId: null, title: "Gold league", stats: [], image: CARD });
  check(`rate limit: ${SHARE_LINKS_A_DAY} a day, deleted ones included`, !daily.ok && daily.code === "tooMany", daily);

  // Export my data includes them.
  const exported = await exportMyData(b.db);
  const exportedLinks = (exported.tables["share_links"] ?? []) as Array<{ id: string }>;
  check("export: the links are in Export my data, with their pictures", exportedLinks.length === SHARE_LINKS_A_MINUTE && exported.files.filter((f) => f.bucket === "share-cards").length === SHARE_LINKS_A_MINUTE, { links: exportedLinks.length, files: exported.files.filter((f) => f.bucket === "share-cards").length });

  // Account deletion removes the links and their pictures.
  const bLinks = (await admin.from("share_links").select("id, image_path").eq("user_id", b.id)).data ?? [];
  await deleteMyAccount(b.db);
  users.delete(b.id);
  const bLeft = (await admin.from("share_links").select("id", { count: "exact", head: true }).eq("user_id", b.id)).count ?? 0;
  const pictures = await Promise.all(bLinks.map(async (l) => (await fetch(imageAt(l.image_path as string))).status));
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
