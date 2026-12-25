// What members write for others to see: a basic UK profanity filter, topics Squad never carries (safety-words.ts), and
// the signs that someone may need help. Pure. Runs on the server (the squad edge function), so a changed app cannot
// skip it. AI moderation runs after it there.
//
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.
import { t } from "./i18n.ts";
import { safetyCheck, TOPIC_COPY, type SafetyTopic, type SupportKind } from "./safety-words.ts";
export type { SupportKind } from "./safety-words.ts";

export const CAPTION_MAX = 500;
export const TITLE_MAX = 80;
export const COMMENT_MAX = 300;

export const KEEP_FRIENDLY = () => t("errors:squad.keepFriendly");
export const NO_CONTACT_DETAILS = () => t("errors:squad.noContactDetails");

/** Shown to someone whose words suggest they may hurt themself. Free, UK, at any hour. */
export const SUPPORT_NOTE = {
  get title() { return t("squad:moderation.youReNotOnYour"); },
  get body() { return t("squad:moderation.ifThingsFeelHardRight"); },
  lines: [
    { get name() { return t("squad:moderation.samaritans"); }, get how() { return t("squad:moderation.call116123"); } },
    { get name() { return t("squad:moderation.shout"); }, get how() { return t("squad:moderation.textShoutTo85258"); } },
    { get name() { return t("squad:moderation.childlineUnder19"); }, get how() { return t("squad:moderation.call08001111"); } },
  ],
} as const;

/** Shown to someone whose words suggest they may be struggling with eating. Free and confidential. */
export const EATING_SUPPORT_NOTE = {
  get title() { return t("squad:moderation.helpWithEatingIsOut"); },
  get body() { return t("squad:moderation.ifFoodOrYourBody"); },
  lines: [
    { get name() { return t("squad:moderation.beatEatingDisorderCharity"); }, get how() { return t("squad:moderation.call08088010677"); } },
    { get name() { return t("squad:moderation.beatYouthlineUnder18"); }, get how() { return t("squad:moderation.call08088010711"); } },
    { get name() { return t("squad:moderation.samaritansAnyTime"); }, get how() { return t("squad:moderation.call116123"); } },
  ],
} as const;
export const SUPPORT_NOTES = { "self-harm": SUPPORT_NOTE, eating: EATING_SUPPORT_NOTE } as const;

/**
 * ok: what others see, with mild words starred; support says which help to show the writer. Not ok: refused, with
 * hold set when it goes to the moderation queue (a topic Squad never carries).
 */
export type TextVerdict =
  | { ok: true; text: string; masked: boolean; support: SupportKind | null }
  | { ok: false; reason: string; hold?: SafetyTopic[]; support?: SupportKind };

// Mild: the word goes through with its letters starred.
const MILD = ["damn", "bloody", "crap", "piss", "pissed", "pissing", "arse", "arsehole", "bollocks", "bugger", "shit", "shite", "shitty", "bullshit", "bastard", "tosser", "knob", "knobhead", "wank", "wanker", "bellend", "prick", "dick", "dickhead", "twat"];
// Strong: the whole text is stopped. Whole words, with their common endings.
const STRONG = ["fuck", "fucker", "fucked", "fucking", "fuckin", "motherfucker", "cunt", "bitch", "slut", "slag", "whore", "nonce", "paedo", "pedo", "rape", "rapist", "porn", "nude", "nudes", "nigger", "nigga", "faggot", "fag", "retard", "retarded", "spastic", "spaz", "paki", "chink", "tranny", "kike", "gyppo", "pikey"];
const PHRASES = [
  /\bkill (?:yourself|urself|your self)\b/, /\bkys\b/, /\b(?:go|just) die\b/, /\bi(?:'|’)?(?:ll| will| am going to| am gonna|m going to|m gonna) (?:kill|hurt|batter|stab|find) (?:you|u|ya)\b/,
  /\b(?:nobody|no one) likes (?:you|u)\b/, /\b(?:you|u|you(?:'|’)?re|ur|you are) (?:are )?(?:so )?(?:a )?(?:fat|ugly|worthless|disgusting|pathetic)\b/, /\bsend (?:me )?(?:nudes|pics)\b/, /\bfat (?:freak|pig|cow)\b/,
];
// PHRASES and SELF_HARM each catch its phrase however it is typed: "I’m" or "I'm", "im", "I am"; "going to" or
// "gonna"; "don’t" or "don't", "dont", "don t", "do not"; "want to" or "wanna". Nothing wider than the phrase itself.
const CONTACT = [/(?:https?:\/\/|www\.)\S+/i, /\b[a-z0-9-]+\.(?:com|co\.uk|net|org|gg|me|io|app|tv|ly)\b/i, /\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i, /(?:^|\s)@[a-z0-9_.]{3,}/i, /(?:\+?\d[\s().-]*){9,}/, /\b(?:snap(?:chat)?|insta(?:gram)?|whats ?app|discord|telegram|tiktok)\s*(?:me|is|:|=|@)/i];
const SELF_HARM = [/\b(?:kill|hurt|harm|cut|cutting|killing|hurting|harming) (?:myself|my self)\b/, /\bend (?:it all|my life)\b/, /\bsuicid(?:e|al)\b/, /\bself ?-?harm/, /\b(?:want|wanna|going|gonna) (?:to )?die\b/, /\b(?:don(?:'|’| )?t|do not) (?:want to|wanna) (?:live|be here|be alive)\b/];

const SWAPS: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s", "!": "i", "*": "" };
/** A word as it is meant: lower case, number and symbol swaps undone. */
const plain = (word: string) => word.toLowerCase().replace(/[0134578@$!]/g, (c) => SWAPS[c] ?? c).replace(/[^a-z]/g, "");
/** "fuuuck" and "fuckkk": stretched letters back to one, on both sides of a comparison. */
const squash = (w: string) => w.replace(/(.)\1+/g, "$1");
const asSet = (words: string[]) => new Set(words.flatMap((w) => [w, `${w}s`]).map(squash));
const MILD_SET = asSet(MILD);
const STRONG_SET = asSet(STRONG);
const exact = new Set([...MILD, ...STRONG].flatMap((w) => [w, `${w}s`]));

const isWord = (word: string, set: Set<string>) => {
  const p = plain(word);
  if (p.length < 3) return false;
  // Squashing turns "good" into "god" and "cook" into "cok": only trust it when a letter is stretched three times.
  return exact.has(p) ? set.has(squash(p)) : /(.)\1\1/.test(p) && set.has(squash(p));
};

/** Strong words long enough to look for inside a name ("Fuckface"). Mild ones are not: "shit" is in Ashita. */
const NAME_PARTS = [...new Set(STRONG.filter((w) => w.length >= 4).map(squash))];

/**
 * Whether a name may go on a public page: the word filter passes it unchanged (nothing starred), and no strong word of
 * 4 letters or more is hidden inside it. Stricter than for posts, since a refused name only leaves the page without
 * one: a rare real name caught by it (one with "rape" inside) is the price of that. AI moderation checks it after.
 */
export function nameIsClean(name: string, age: number): boolean {
  const verdict = moderateText(name, age);
  if (!verdict.ok || verdict.masked) return false;
  const p = squash(plain(name));
  return !NAME_PARTS.some((w) => p.includes(w));
}

/** Letters spelled out one by one, as "f u c k" and "f.u.c.k", joined up. */
const spelledOut = (text: string) => (text.match(/(?:\b[a-z0-9@$!]\b[\s._*-]*){3,}/gi) ?? []).map((m) => m.replace(/[\s._*-]/g, ""));

/** Checks a caption, title or comment. Mild words are starred; strong ones, threats and bullying stop it. */
export function moderateText(raw: string, age: number): TextVerdict {
  // Characters that show as nothing, used to break words up.
  const text = raw.normalize("NFKC").replace(/[­​-‏‪-‮⁠﻿]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const lower = text.toLowerCase();
  const words = text.split(/[^\p{L}\p{N}@$!*'’]+/u).filter(Boolean);
  if (words.some((w) => isWord(w, STRONG_SET)) || spelledOut(text).some((w) => isWord(w, STRONG_SET)) || PHRASES.some((p) => p.test(lower))) return { ok: false, reason: KEEP_FRIENDLY() };
  const selfHarm = SELF_HARM.some((p) => p.test(lower));
  const safety = safetyCheck(lower);
  // Self-harm help comes first when both apply: Samaritans is on both notes.
  const support: SupportKind | null = selfHarm ? "self-harm" : safety.support;
  const first = safety.held[0];
  if (first) return { ok: false, reason: TOPIC_COPY[first], hold: safety.held, ...(support ? { support } : {}) };
  if (age < 18 && CONTACT.some((p) => p.test(text))) return { ok: false, reason: NO_CONTACT_DETAILS() };
  const out = text.replace(/[\p{L}\p{N}@$!]+/gu, (w) => (isWord(w, MILD_SET) ? `${w[0]}${"*".repeat(w.length - 1)}` : w));
  return { ok: true, text: out, masked: out !== text, support };
}

export const REPORT_REASONS = [
  { id: "bullying", get label() { return t("squad:moderation.bullyingOrUnkind"); } },
  { id: "sexual", get label() { return t("squad:moderation.nudityOrSexualContent"); } },
  { id: "hate", get label() { return t("squad:moderation.hateOrDiscrimination"); } },
  { id: "violence", get label() { return t("squad:moderation.threatsOrViolence"); } },
  { id: "self-harm", get label() { return t("squad:moderation.worriedAboutSomeoneSSafety"); } },
  { id: "spam", get label() { return t("squad:moderation.spamOrFake"); } },
  { id: "other", get label() { return t("squad:moderation.somethingElse"); } },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["id"];

// ---------------------------------------------------------------- AI moderation

/** What OpenAI's omni-moderation-latest returns for one input: a flag for each category. */
export type AiCategories = Partial<Record<
  | "harassment" | "harassment/threatening" | "hate" | "hate/threatening" | "illicit" | "illicit/violent"
  | "self-harm" | "self-harm/intent" | "self-harm/instructions" | "sexual" | "sexual/minors" | "violence" | "violence/graphic",
  boolean
>>;

export type HoldReason = "hate" | "sexual" | "threats" | "harassment" | "self-harm" | "violence" | "minors" | SafetyTopic;
export type AiVerdict = {
  /** Held back: nobody else sees it, and it goes to the moderation queue. */
  held: boolean;
  reasons: HoldReason[];
  /** The sender sees where to find help (which help), and the team is told. */
  support: SupportKind | null;
  /** Suspected sexual content involving a child: held, never sent anywhere else, and the admin is alerted at once. */
  urgent: boolean;
};

const PASS: AiVerdict = { held: false, reasons: [], support: null, urgent: false };

/** Words: hate, sexual, threats, harassment and self-harm are held. */
export function aiTextVerdict(c: AiCategories | null | undefined): AiVerdict {
  if (!c) return PASS;
  const reasons: HoldReason[] = [];
  if (c["sexual/minors"]) reasons.push("minors");
  if (c.hate || c["hate/threatening"]) reasons.push("hate");
  if (c.sexual) reasons.push("sexual");
  if (c["harassment/threatening"] || c["hate/threatening"] || c.violence || c["illicit/violent"]) reasons.push("threats");
  if (c.harassment) reasons.push("harassment");
  const support = c["self-harm"] || c["self-harm/intent"] || c["self-harm/instructions"] ? "self-harm" : null;
  if (support) reasons.push("self-harm");
  return { held: reasons.length > 0, reasons: [...new Set(reasons)], support, urgent: Boolean(c["sexual/minors"]) };
}

/** Photos: nudity and sexual content, violence and self-harm are held. */
export function aiImageVerdict(c: AiCategories | null | undefined): AiVerdict {
  if (!c) return PASS;
  const reasons: HoldReason[] = [];
  if (c["sexual/minors"]) reasons.push("minors");
  if (c.sexual) reasons.push("sexual");
  if (c.violence || c["violence/graphic"]) reasons.push("violence");
  const support = c["self-harm"] || c["self-harm/intent"] || c["self-harm/instructions"] ? "self-harm" : null;
  if (support) reasons.push("self-harm");
  return { held: reasons.length > 0, reasons, support, urgent: Boolean(c["sexual/minors"]) };
}

/** Builds the queue's verdict for words the filter held on a topic. */
export function topicVerdict(hold: readonly SafetyTopic[], support: SupportKind | null | undefined): AiVerdict {
  return { held: true, reasons: [...hold], support: support ?? null, urgent: false };
}

/** What the sender reads when their words are held. Kind, short and never accusing. */
export const HELD_COPY = {
  get message() { return KEEP_FRIENDLY(); },
  get post() { return t("squad:moderation.thatPostWasnTShared"); },
  get comment() { return t("squad:moderation.thatCommentWasnTPosted"); },
  get group() { return t("squad:moderation.thatNameOrDescriptionCan"); },
  get photo() { return t("squad:moderation.thatPhotoCanTBe"); },
  get profile() { return t("squad:moderation.thatBioCanTBe"); },
} as const;
/** A bio friends can read. The database allows 150 characters. */
export const BIO_MAX = 150;
export type HeldKind = keyof typeof HELD_COPY;

/** Under 16s can't post photos, whatever their settings say. */
export const PHOTOS_MIN_AGE = 16;
export const NO_PHOTOS_UNDER_16 = () => t("errors:squad.noPhotosUnder16");

// ---------------------------------------------------------------- The moderation queue

export const SUSPEND_DAYS = 7;
export type QueueAction = "dismiss" | "delete" | "warn" | "suspend";
/**
 * The queue's buttons, in order. Delete and Suspend can't be undone: they are red and ask first. Warn and Dismiss are
 * secondary and act at once.
 */
export const QUEUE_ACTIONS: ReadonlyArray<{ id: QueueAction; label: string; done: string; tone: "danger" | "secondary"; confirm: boolean }> = [
  { id: "warn", get label() { return t("squad:moderation.warn"); }, get done() { return t("squad:moderation.warningSent"); }, tone: "secondary", confirm: false },
  { id: "dismiss", get label() { return t("squad:moderation.dismiss"); }, get done() { return t("squad:moderation.dismissed"); }, tone: "secondary", confirm: false },
  { id: "delete", get label() { return t("squad:moderation.delete"); }, get done() { return t("squad:moderation.deleted"); }, tone: "danger", confirm: true },
  { id: "suspend", get label() { return t("squad:moderation.suspend7Days"); }, get done() { return t("squad:moderation.suspendedFor7Days"); }, tone: "danger", confirm: true },
];

/** The kinds of thing in the queue, as words. */
export const QUEUE_KIND_NAME: Record<string, string> = { message: "message", post: "post", comment: "comment", group: "group", photo: "photo", member: "profile", profile: "bio", share_link: "public page" };
const kindName = (kind: string | null | undefined) => (kind && QUEUE_KIND_NAME[kind]) || "item";
const authorName = (name: string | null | undefined) => (name && name.trim()) || t("squad:moderation.aDeletedAccount");

/** The question before a red action, naming the author and what happens. */
export function confirmAction(action: "delete" | "suspend", item: { kind: string; memberName: string | null }): { title: string; body: string; button: string } {
  const name = item.memberName?.trim();
  if (action === "delete") {
    return { title: (name ? t("squad:moderation.delete2S", { kindName: kindName(item.kind), name }) : t("squad:moderation.delete2This", { kindName: kindName(item.kind) })), body: t("squad:moderation.itComesDownForEveryone"), button: t("squad:moderation.delete") };
  }
  return { title: t("squad:moderation.suspendForDays", { value: name || t("squad:moderation.suspendForDaysFallback"), SUSPEND_DAYS }), body: t("squad:moderation.theyCanTPostComment"), button: t("squad:moderation.suspend") };
}

/**
 * One line in the moderation log, naming the action and the author of the item it was taken on:
 * "Report dismissed (message by Jake)", "Jake warned for a held message".
 */
export function logLine(entry: { action: QueueAction; source: "held" | "report" | "share_link"; kind: string | null; memberName: string | null; count?: number }): string {
  const what = kindName(entry.kind);
  const who = authorName(entry.memberName);
  const held = entry.source === "held";
  const a = /^[aeiou]/.test(what) ? "an" : "a";
  const thing = held ? t("squad:moderation.aHeld", { what }) : t("squad:moderation.reported", { a, what });
  switch (entry.action) {
    case "dismiss":
      return held ? t("squad:moderation.heldDismissedBy", { what, who }) : t("squad:moderation.reportDismissedBy", { what, who });
    case "delete":
      return t("squad:moderation.byDeleted", { capitalise: capitalise(what), who });
    case "warn":
      return t("squad:moderation.warnedFor", { who, thing });
    case "suspend":
      return t("squad:moderation.suspendedForDaysFor", { who, SUSPEND_DAYS, thing });
  }
}
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const WARNING_NOTE = {
  get title() { return t("squad:moderation.aNoteFromThe4core"); },
  get body() { return t("squad:moderation.somethingYouSharedWentAgainst"); },
};
export const SUSPENDED_NOTE = (until: string) => t("squad:moderation.yourSquadAccountIsPaused", { until });

/** The words in a held or reported item's saved content, as the queue shows them and repeats are compared. */
export function itemWords(content: Record<string, unknown>): string {
  return ["name", "description", "title", "caption", "body", "firstName", "username"]
    .map((k) => content[k])
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    .join("\n");
}

/** The same held words sent again this soon add to the open item's count instead of a new one. */
export const HELD_REPEAT_WINDOW_MS = 10 * 60 * 1000;

/** Held words as compared for repeats: case, spacing and surrounding punctuation don't make them different. */
export function heldTextKey(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu, "");
}

/**
 * Whether newly held words repeat an open item: same member, same kind of thing, same place (chat, post or group),
 * same words, within the window of the item's last repeat. Photos are never merged.
 */
export function isHeldRepeat(
  open: { userId: string; kind: string; targetId: string | null; text: string; lastAt: number; status: string },
  next: { userId: string; kind: string; targetId: string | null; text: string; at: number },
): boolean {
  if (open.status !== "open" || next.kind === "photo") return false;
  const key = heldTextKey(next.text);
  return (
    key.length > 0 && open.userId === next.userId && open.kind === next.kind && (open.targetId ?? null) === (next.targetId ?? null) &&
    heldTextKey(open.text) === key && next.at >= open.lastAt && next.at - open.lastAt <= HELD_REPEAT_WINDOW_MS
  );
}

/** A held item's label in the queue: "Sent 3 times" once repeated. */
export const heldRepeatLabel = (count: number) => (count > 1 ? t("squad:moderation.sentTimes", { number: count }) : null);

/** Held items first (the most serious at the top), then reports, oldest first within each. */
export function queueOrder<T extends { urgent: boolean; source: "held" | "report"; createdAt: number }>(items: readonly T[]): T[] {
  const rank = (x: T) => (x.urgent ? 0 : x.source === "held" ? 1 : 2);
  return [...items].sort((a, b) => rank(a) - rank(b) || a.createdAt - b.createdAt);
}

/**
 * Marks an account made by a test or a simulator run. It goes in the account's app_metadata, which only the secret key
 * can write, so a member can never mark themself to dodge an alert.
 */
export const TEST_DATA = { test_data: true } as const;

/** Whether an account's app_metadata marks it, and so everything it writes, as test data. */
export const isTestData = (appMetadata: unknown): boolean =>
  typeof appMetadata === "object" && appMetadata !== null && (appMetadata as Record<string, unknown>)["test_data"] === true;

/** Whether the back end at this address is the live one: a hosted Supabase project over HTTPS, not a local stack. */
export function isLiveBackEnd(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".supabase.co");
  } catch {
    return false;
  }
}

/**
 * How the team hears about urgent held content: an email only from the live back end and only for real members.
 * Test data, and anything on a local stack, is logged instead.
 */
export function alertDelivery(x: { backEndUrl: string | undefined; testData: boolean }): "email" | "log" {
  return isLiveBackEnd(x.backEndUrl) && !x.testData ? "email" : "log";
}

/**
 * For a post of a Strava workout, which the squad function refuses: the help to show (Samaritans, or Beat and
 * Samaritans) if the member's own caption suggests they may need it, from the local word filter only. Nothing is
 * held, reported or sent anywhere for it. Strong words or a held topic get no help line unless they carry one too.
 */
export function stravaPostSupport(caption: string, age: number): SupportKind | null {
  return moderateText(caption.slice(0, CAPTION_MAX * 2), age).support ?? null;
}

/**
 * What found an urgent item. Only the moderation service (OpenAI) can today: the word filter has no child safety
 * check. "unknown" is any other or missing source, and its alert line claims nothing about where the item went.
 */
export type UrgentFoundBy = "moderation-service" | "unknown";

/** Which check found an urgent verdict: the moderation service's checks carry the mark "ai". Anything else is unknown. */
export function urgentFoundBy(verdict: { mark: string }): UrgentFoundBy {
  return verdict.mark === "ai" ? "moderation-service" : "unknown";
}

/**
 * The team alert's line for suspected sexual content involving a child, true to where the item went. A missing or
 * unknown source gets the neutral line, never a claim that the item went nowhere.
 */
export function minorsAlertLine(what: string, foundBy: UrgentFoundBy | null | undefined): string {
  return foundBy === "moderation-service" ? t("squad:moderation.alertMinorsModerationService", { what }) : t("squad:moderation.alertMinorsUnknown", { what });
}
