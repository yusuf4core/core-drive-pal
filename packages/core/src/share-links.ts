// Public share links: a page on app.4corefuel.com, open to anyone with the link, that shows one share card. Pure.
//
// Who may make one, which cards may have one, what the public page may show, the link's id and the page's words.
// The squad edge function (action "share-link") checks every rule here again before a link is made. The share-page
// edge function is the only reader: the database function public_share_link (service role only) returns only
// PUBLIC_SHARE_FIELDS, nothing for a deleted link, and the picture comes from a private bucket after that check.
//
// The public page shows the card picture, a first name and the stats that card shows. Never a surname, username,
// photo of the member, food, body or health data (so no 4 Cores card), anything from Strava, or a route (no route
// card, and every other card's picture is drawn without one: ROUTE_ONLY_CARDS). Cards that name other members (1v1s, training together) cannot have a
// link. A suspended member's links show nothing, and an admin can take a link down (squad "take-down-share-link").
//
// The whole feature is off until Yusuf turns it on: FEATURES.publicShareLinks in the app, and the server switch
// PUBLIC_SHARE_LINKS=on on the squad function (shareLinksSwitchOn), so a modified app cannot make links before then.
import { sharedWithOthers } from "./activity-sources.ts";
import { t } from "./i18n.ts";
import { nameIsClean } from "./moderation.ts";
import { shareName, SHARE_SIZES, summaryStats, type ShareCardId, type ShareStat, type ShareStatId } from "./share-cards.ts";

export const SHARE_LINK_ORIGIN = "https://app.4corefuel.com";

// ---------------------------------------------------------------------------------------------------------------- Who

/**
 * Public links are for adults only in this version: under 18s share the picture only. This is the one rule to change
 * (for example to 16, first name only, as the product spec's long-term table allows) once that is decided.
 */
export const SHARE_LINK_MIN_AGE = 18;
export function mayMakePublicLink(age: number): boolean {
  return Number.isFinite(age) && age >= SHARE_LINK_MIN_AGE;
}

// ---------------------------------------------------------------------------------------------------------------- Which cards

export type ShareLinkKind = "workout" | "league";
export type PublicLinkCard = Extract<ShareCardId, "summary" | "exercises" | "muscles" | "perspective"> | "league";

/**
 * Cards that may have a public link. Left out: the 4 Cores card (food and water), the photo card (it may show the
 * member), the sticker (a cut-out for Stories), 1v1 and training-together cards (they name other members), and the
 * route card: a public map of a regular run, even with the ends trimmed, could show where someone lives.
 */
export const PUBLIC_LINK_CARDS: Record<ShareLinkKind, readonly PublicLinkCard[]> = {
  workout: ["summary", "exercises", "muscles", "perspective"],
  league: ["league"],
};

/**
 * Cards that cannot be drawn without a route, so can never have a link. Every other card is drawn for a link with
 * `forLink` (scene.ts), which leaves the route out: a GPS session's Summary then shows its stats only. The server only
 * ever sees a JPEG, so this is the app's promise; the server refuses the card kinds, checks the picture's size and
 * strips its metadata, and runs it through the same image moderation as Squad photos before it is public.
 */
export const ROUTE_ONLY_CARDS: readonly ShareCardId[] = ["route"];

/**
 * The stats a link's page may list, per card: only what that card draws. The Summary draws summaryStats (at most
 * four, never personal bests or the streak); the Exercises, Muscles, Perspective and league cards draw none of them.
 */
export const PUBLIC_LINK_STATS: Record<PublicLinkCard, readonly ShareStatId[]> = {
  summary: ["duration", "volume", "distance", "pace", "sets", "exercises"],
  exercises: [],
  muscles: [],
  perspective: [],
  league: [],
};
/** The most stats a link carries: the Summary card draws four. */
export const SHARE_LINK_STATS_MAX = 4;

/** What a link for this card carries: the stats the card shows, with their ids, so the server can check them. */
export function linkStats(card: PublicLinkCard, stats: readonly ShareStat[]): ShareLinkStat[] {
  const shown = card === "summary" ? summaryStats(stats) : [];
  return shown.filter((s) => PUBLIC_LINK_STATS[card].includes(s.id)).map((s) => ({ id: s.id, label: s.label, value: s.value }));
}

export function isPublicLinkCard(kind: unknown, card: unknown): card is PublicLinkCard {
  return (kind === "workout" || kind === "league") && (PUBLIC_LINK_CARDS[kind] as readonly unknown[]).includes(card);
}

export type ShareLinkRefusal = "under18" | "card" | "strava" | "paused";

/**
 * Why a member may not make a link for this card, or null when they may. `source` is where the workout came from
 * (workouts.imported_from, or a cardio session's source): Strava's terms keep its activities private to the member.
 */
export function shareLinkRefusal(r: { age: number; kind: unknown; card: unknown; source?: string | null; suspended?: boolean }): ShareLinkRefusal | null {
  if (!mayMakePublicLink(r.age)) return "under18";
  if (r.suspended) return "paused";
  if (!isPublicLinkCard(r.kind, r.card)) return "card";
  if (r.kind === "workout" && !sharedWithOthers(r.source ?? null)) return "strava";
  return null;
}

/** Whether the share row offers Share link for this card at all. Same rules, before anything is sent. */
export function offersPublicLink(r: { age: number; kind: ShareLinkKind; card: string; source?: string | null }): boolean {
  return shareLinkRefusal(r) === null;
}

export const SHARE_LINK_REFUSALS: Record<ShareLinkRefusal | ShareLinkClaimRefusal | "off" | "image" | "checkFailed" | "held", () => string> = {
  off: () => t("links:refusal.off"),
  full: () => t("links:refusal.full"),
  under18: () => t("links:refusal.under18"),
  card: () => t("links:refusal.card"),
  strava: () => t("links:refusal.strava"),
  paused: () => t("links:refusal.paused"),
  tooMany: () => t("links:refusal.tooMany"),
  slowDown: () => t("links:refusal.slowDown"),
  image: () => t("links:refusal.image"),
  checkFailed: () => t("links:refusal.checkFailed"),
  held: () => t("links:refusal.held"),
};

// ---------------------------------------------------------------------------------------------------------------- Rate limit

/**
 * At most this many attempts a minute, and a day, per member. Every attempt counts, refused ones too, so a picture
 * cannot be sent to moderation in a loop. And at most this many live links at once, so Shared links lists them all.
 * The database function claim_share_link counts and claims under one lock, before any other work, with these numbers
 * (the squad function passes them), so requests sent at the same time cannot get past it.
 */
export const SHARE_LINKS_A_MINUTE = 3;
export const SHARE_LINKS_A_DAY = 20;
export const SHARE_LINKS_LIVE_MAX = 100;

export type ShareLinkClaimRefusal = "slowDown" | "tooMany" | "full";

export function shareLinkRateLimit(tried: { lastMinute: number; lastDay: number; live?: number }): ShareLinkClaimRefusal | null {
  if ((tried.live ?? 0) >= SHARE_LINKS_LIVE_MAX) return "full";
  if (tried.lastDay >= SHARE_LINKS_A_DAY) return "tooMany";
  if (tried.lastMinute >= SHARE_LINKS_A_MINUTE) return "slowDown";
  return null;
}

// ---------------------------------------------------------------------------------------------------------------- The switch

/**
 * The one server switch, an Edge Function secret for the whole project (not secret in itself). While it is not "on":
 * the squad function makes no links, and the share-page function, the only way to a page or its picture, answers
 * every link with the not-working page and no picture. Unset means off. Deleting and taking down always work.
 * Emergency off: `supabase secrets unset PUBLIC_SHARE_LINKS`; pages and pictures stop within a minute (their cache).
 */
export const SHARE_LINKS_SWITCH = "PUBLIC_SHARE_LINKS";
export const shareLinksSwitchOn = (value: string | null | undefined) => typeof value === "string" && value.trim().toLowerCase() === "on";

// ---------------------------------------------------------------------------------------------------------------- The picture

/** A card saved as a JPEG is well under this. Anything bigger is refused before it is read. */
export const SHARE_IMAGE_MAX_BYTES = 1_500_000;

/** Only a whole card, at exactly the size the app draws it: a Story or a post. */
export function isShareImageSize(width: number, height: number): boolean {
  return Object.values(SHARE_SIZES).some((s) => s.width === width && s.height === height);
}

// ---------------------------------------------------------------------------------------------------------------- The id

/** 22 letters and digits: about 131 bits, so a link cannot be guessed or counted through. */
export const SHARE_LINK_ID_LENGTH = 22;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const ID = new RegExp(`^[A-Za-z0-9]{${SHARE_LINK_ID_LENGTH}}$`);
/** Bytes of randomness to pass to shareLinkId: enough for 22 letters after the unevenly spread bytes are skipped. */
export const SHARE_LINK_RANDOM_BYTES = 64;

/**
 * A link id from random bytes (crypto.getRandomValues). Bytes of 248 and over are skipped, so every letter is equally
 * likely. Throws when there are not enough bytes, rather than make a short id.
 */
export function shareLinkId(random: Uint8Array): string {
  let id = "";
  for (const b of random) {
    if (b >= 248) continue;
    id += ALPHABET[b % 62];
    if (id.length === SHARE_LINK_ID_LENGTH) return id;
  }
  throw new Error("Not enough randomness for a link id");
}

export const isShareLinkId = (x: unknown): x is string => typeof x === "string" && ID.test(x);

export const shareLinkUrl = (id: string) => `${SHARE_LINK_ORIGIN}/s/${id}`;

// ---------------------------------------------------------------------------------------------------------------- What is sent

export const SHARE_LINK_TITLE_MAX = 80;
export const SHARE_LINK_STAT_MAX = 24;

export type ShareLinkStat = { id: ShareStatId; label: string; value: string };
export type ShareLinkInput = { kind: ShareLinkKind; card: PublicLinkCard; workoutId: string | null; title: string; stats: ShareLinkStat[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Control characters and angle brackets: a space. */
const CONTROL = /[\u0000-\u001f\u007f-\u009f<>]/g;
/**
 * Invisible and direction characters: removed. Right-to-left and left-to-right overrides, embeddings and isolates
 * (U+202A to U+202E, U+2066 to U+2069), marks (U+200E, U+200F, U+061C), zero-width characters and joiners (U+200B to
 * U+200D, U+2060 to U+2064, U+FEFF), the soft hyphen and other characters that draw nothing.
 */
const INVISIBLE = /[­͏؜ᅟᅠ឴឵᠎​-‏‪-‮⁠-⁯ㅤ︀-️﻿ﾠ]/g;
/**
 * One line of plain text, as saved for and drawn on a public page: no control, invisible or direction characters, no
 * angle brackets, single spaces. Used when a link is saved and again when its page is drawn (the site has a copy).
 */
export const tidyPublicText = (x: unknown, max: number) =>
  typeof x === "string"
    ? x
        .replace(INVISIBLE, "")
        .replace(CONTROL, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";
const tidy = tidyPublicText;

/** The stats sent for a card, kept only if that card shows them (PUBLIC_LINK_STATS), tidied. */
export function cleanLinkStats(card: PublicLinkCard, raw: unknown): ShareLinkStat[] {
  const allowed = PUBLIC_LINK_STATS[card];
  const seen = new Set<string>();
  return (Array.isArray(raw) ? raw : [])
    .map((s) => s as Partial<ShareLinkStat> | null)
    .filter((s): s is Partial<ShareLinkStat> => Boolean(s) && allowed.includes(s!.id as ShareStatId))
    .map((s) => ({ id: s.id as ShareStatId, label: tidy(s.label, SHARE_LINK_STAT_MAX), value: tidy(s.value, SHARE_LINK_STAT_MAX) }))
    .filter((s) => s.label && s.value && !seen.has(s.id) && seen.add(s.id))
    .slice(0, card === "summary" ? SHARE_LINK_STATS_MAX : 0);
}

/**
 * What the app sends with a card, checked and tidied: the card, the workout it is from, its title and the stats that
 * card shows. Null when it is not a card that may have a link, or a workout card has no workout.
 */
export function cleanShareLinkInput(raw: unknown): ShareLinkInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!isPublicLinkCard(r["kind"], r["card"])) return null;
  const kind = r["kind"] as ShareLinkKind;
  const card = r["card"] as PublicLinkCard;
  const workoutId = typeof r["workoutId"] === "string" && UUID.test(r["workoutId"]) ? r["workoutId"].toLowerCase() : null;
  if (kind === "workout" && !workoutId) return null;
  return { kind, card, workoutId: kind === "workout" ? workoutId : null, title: tidy(r["title"], SHARE_LINK_TITLE_MAX), stats: cleanLinkStats(card, r["stats"]) };
}

/** The words a link carries, as one text for the word filter and AI moderation. */
export const shareLinkWords = (input: Pick<ShareLinkInput, "title" | "stats">) => [input.title, ...input.stats.flatMap((s) => [s.label, s.value])].filter(Boolean).join("\n");

/**
 * The first name saved with a link: the same as on the card (first word, 20 letters at most), with no invisible or
 * direction characters. The squad function then runs it through the word filter and AI moderation, and saves no name
 * at all (so the page uses its no-name words) if either flags or stars it: publicLinkName.
 */
export const shareLinkName = (firstName: string | null | undefined, age: number) => {
  if (!mayMakePublicLink(age)) return null;
  const name = tidy(shareName(tidy(firstName, 60), age), 20).split(" ")[0];
  return name || null;
};

/**
 * The name drawn on a link's picture: the card's own, only if the word filter passes it (nameIsClean), else none. The
 * server cannot take a name out of a JPEG, so the app draws the picture without one; AI image moderation checks it.
 */
export const linkPictureName = (cardName: string | null | undefined): string | null => (cardName && nameIsClean(cardName, SHARE_LINK_MIN_AGE) ? cardName : null);

/**
 * The name a page may show, after checks: one the word filter passes as it is (nameIsClean) and AI moderation did not
 * flag. Anything else saves no name, so the page uses its no-name words.
 */
export function publicLinkName(name: string | null, age: number, aiFlagged = false): string | null {
  if (!name || aiFlagged || !nameIsClean(name, age)) return null;
  return name;
}

// ---------------------------------------------------------------------------------------------------------------- The public page

/**
 * Everything the public page may show, and all the database function public_share_link returns (a test checks the
 * migration). The friend code is there only for Join 4Core, and only while the member can be found.
 */
export const PUBLIC_SHARE_FIELDS = ["first_name", "friend_code", "kind", "card", "title", "stats", "image_path", "width", "height", "created_at"] as const;

export type PublicShareRow = Record<(typeof PUBLIC_SHARE_FIELDS)[number], unknown>;
export type PublicShareView = { name: string | null; friendCode: string | null; title: string; stats: Array<Omit<ShareLinkStat, "id">>; imagePath: string; width: number; height: number };

/**
 * A row as the page shows it: only the public fields, tidied again, and only the stats its card shows. Null when it is
 * not a usable link.
 */
export function publicShareView(row: Partial<PublicShareRow> | null | undefined): PublicShareView | null {
  if (!row || typeof row.image_path !== "string" || !/^[A-Za-z0-9]{22}\.jpg$/.test(row.image_path)) return null;
  if (!isPublicLinkCard(row.kind, row.card)) return null;
  const width = Number(row.width);
  const height = Number(row.height);
  if (!isShareImageSize(width, height)) return null;
  const name = tidy(row.first_name, 20).split(" ")[0] || null;
  const code = typeof row.friend_code === "string" && /^[A-HJ-NP-Z2-9]{8}$/.test(row.friend_code) ? row.friend_code : null;
  const stats = cleanLinkStats(row.card, row.stats).map(({ label, value }) => ({ label, value }));
  return { name, friendCode: code, title: tidy(row.title, SHARE_LINK_TITLE_MAX), stats, imagePath: row.image_path, width, height };
}

/** Join 4Core: the sharer's invite link, so a new member is offered them as a friend. The home page without one. */
export const joinPath = (friendCode: string | null) => (friendCode ? `/invite/${friendCode}` : "/");

/**
 * The words before a link is made. The friend-request sentence only while the page will carry the member's invite
 * (Join 4Core with their friend code), which is while others can find them in Squad.
 */
export function confirmLinkWords(findable: boolean) {
  return {
    title: t("links:confirm.title"),
    body: findable ? t("links:confirm.body") : t("links:confirm.bodyNotFindable"),
    make: t("links:confirm.make"),
    cancel: t("links:confirm.cancel"),
  };
}

/** Report this page: an email to support with the link id in the subject. No form, so no open write to the back end. */
export const SHARE_REPORT_EMAIL = "support@4corenutrition.com";
export const shareReportHref = (id: string) =>
  `mailto:${SHARE_REPORT_EMAIL}?subject=${encodeURIComponent(t("links:page.reportSubject", { id: isShareLinkId(id) ? id : "" }))}`;

/**
 * Every word on the public page, for a link with this first name and card title. The site keeps the same words (a
 * test checks).
 */
export function sharePageWords(name: string | null, cardTitle = "") {
  const card = tidy(cardTitle, SHARE_LINK_TITLE_MAX);
  const alt = name ? t("links:page.alt", { name }) : t("links:page.altNoName");
  return {
    title: name ? t("links:page.title", { name }) : t("links:page.titleNoName"),
    description: name ? t("links:page.description", { name }) : t("links:page.descriptionNoName"),
    what: t("links:page.what"),
    join: t("links:page.join"),
    alt: card ? t("links:page.altWithTitle", { alt, title: card }) : alt,
    report: t("links:page.report"),
    reportEmail: SHARE_REPORT_EMAIL,
    removedTitle: t("links:page.removedTitle"),
    removedBody: t("links:page.removedBody"),
    unavailableTitle: t("links:page.unavailableTitle"),
    unavailableBody: t("links:page.unavailableBody"),
  };
}
