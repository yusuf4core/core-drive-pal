// Public share links: a page on app.4corefuel.com, open to anyone with the link, that shows one share card. Pure.
//
// Who may make one, which cards may have one, what the public page may show, the link's id and the page's words.
// The squad edge function (action "share-link") checks every rule here again before a link is made, and the database
// function public_share_link returns only PUBLIC_SHARE_FIELDS, and nothing for a deleted link.
//
// The public page shows the card picture, a first name and the stats already on the card. Never a surname, username,
// photo of the member, food, body or health data (so no 4 Cores card), anything from Strava, or a route map (left out
// until Yusuf decides, see PUBLIC_LINK_CARDS). Cards that name other members (1v1s, training together) cannot have a
// link. A suspended member's links show nothing, and an admin can take a link down (squad "take-down-share-link").
//
// The whole feature is off until Yusuf turns it on: FEATURES.publicShareLinks in the app, and the server switch
// PUBLIC_SHARE_LINKS=on on the squad function (shareLinksSwitchOn), so a modified app cannot make links before then.
import { sharedWithOthers } from "./activity-sources.ts";
import { t } from "./i18n.ts";
import { shareName, SHARE_SIZES, type ShareCardId } from "./share-cards.ts";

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
 * route card: a public map of a regular run, even with the ends trimmed, is Yusuf's call, not made here.
 */
export const PUBLIC_LINK_CARDS: Record<ShareLinkKind, readonly PublicLinkCard[]> = {
  workout: ["summary", "exercises", "muscles", "perspective"],
  league: ["league"],
};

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

/** Whether the share row offers Copy link for this card at all. Same rules, before anything is sent. */
export function offersCopyLink(r: { age: number; kind: ShareLinkKind; card: string; source?: string | null }): boolean {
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
 * The server switch: the squad function makes links only when this environment setting is "on". Not a secret. Unset
 * means off, so links stay off until Yusuf turns them on, whatever an app sends.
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
export const SHARE_LINK_STATS_MAX = 6;
export const SHARE_LINK_STAT_MAX = 24;

export type ShareLinkStat = { label: string; value: string };
export type ShareLinkInput = { kind: ShareLinkKind; card: PublicLinkCard; workoutId: string | null; title: string; stats: ShareLinkStat[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** One line of plain text: no control characters, no angle brackets, single spaces. */
const tidy = (x: unknown, max: number) =>
  typeof x === "string"
    ? x
        .replace(/[\u0000-\u001f\u007f<>]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

/**
 * What the app sends with a card, checked and tidied: the card, the workout it is from, its title and the stats
 * already on it. Null when it is not a card that may have a link, or a workout card has no workout.
 */
export function cleanShareLinkInput(raw: unknown): ShareLinkInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!isPublicLinkCard(r["kind"], r["card"])) return null;
  const kind = r["kind"] as ShareLinkKind;
  const workoutId = typeof r["workoutId"] === "string" && UUID.test(r["workoutId"]) ? r["workoutId"].toLowerCase() : null;
  if (kind === "workout" && !workoutId) return null;
  const stats = (Array.isArray(r["stats"]) ? r["stats"] : [])
    .map((s) => ({ label: tidy((s as ShareLinkStat | null)?.label, SHARE_LINK_STAT_MAX), value: tidy((s as ShareLinkStat | null)?.value, SHARE_LINK_STAT_MAX) }))
    .filter((s) => s.label && s.value)
    .slice(0, SHARE_LINK_STATS_MAX);
  return { kind, card: r["card"] as PublicLinkCard, workoutId: kind === "workout" ? workoutId : null, title: tidy(r["title"], SHARE_LINK_TITLE_MAX), stats };
}

/** The words a link carries, as one text for the word filter and AI moderation. */
export const shareLinkWords = (input: Pick<ShareLinkInput, "title" | "stats">) => [input.title, ...input.stats.flatMap((s) => [s.label, s.value])].filter(Boolean).join("\n");

/** The first name saved with a link: the same as on the card (first word, 20 letters at most). */
export const shareLinkName = (firstName: string | null | undefined, age: number) => (mayMakePublicLink(age) ? shareName(firstName, age) : null);

// ---------------------------------------------------------------------------------------------------------------- The public page

/**
 * Everything the public page may show, and all the database function public_share_link returns (a test checks the
 * migration). The friend code is there only for Join 4Core, and only while the member can be found.
 */
export const PUBLIC_SHARE_FIELDS = ["first_name", "friend_code", "kind", "card", "title", "stats", "image_path", "width", "height", "created_at"] as const;

export type PublicShareRow = Record<(typeof PUBLIC_SHARE_FIELDS)[number], unknown>;
export type PublicShareView = { name: string | null; friendCode: string | null; title: string; stats: ShareLinkStat[]; imagePath: string; width: number; height: number };

/** A row as the page shows it: only the public fields, tidied again. Null when it is not a usable link. */
export function publicShareView(row: Partial<PublicShareRow> | null | undefined): PublicShareView | null {
  if (!row || typeof row.image_path !== "string" || !/^[A-Za-z0-9]{22}\.jpg$/.test(row.image_path)) return null;
  const width = Number(row.width);
  const height = Number(row.height);
  if (!isShareImageSize(width, height)) return null;
  const clean = cleanShareLinkInput({ kind: "league", card: "league", title: row.title, stats: row.stats });
  const name = tidy(row.first_name, 20).split(" ")[0] || null;
  const code = typeof row.friend_code === "string" && /^[A-HJ-NP-Z2-9]{8}$/.test(row.friend_code) ? row.friend_code : null;
  return { name, friendCode: code, title: clean?.title ?? "", stats: clean?.stats ?? [], imagePath: row.image_path, width, height };
}

/** Join 4Core: the sharer's invite link, so a new member is offered them as a friend. The home page without one. */
export const joinPath = (friendCode: string | null) => (friendCode ? `/invite/${friendCode}` : "/");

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
    removedTitle: t("links:page.removedTitle"),
    removedBody: t("links:page.removedBody"),
    unavailableTitle: t("links:page.unavailableTitle"),
    unavailableBody: t("links:page.unavailableBody"),
  };
}
