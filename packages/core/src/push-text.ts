// The words of each push notification, in the member's language. notification_queue holds a kind and its data, never
// text, so the sender (the push-send edge function) writes each one in the language saved on the receiver's account
// (settings.language) at the moment it sends. Names come from the sender's lookups: first names and group names.
// Pure. Imports use explicit .ts paths so the edge functions can bundle it.
import { translate, translatorFor, type LanguageCode } from "./i18n.ts";
import { pushText as oneOnOnePushText, type OneOnOnePush, type OneOnOneMetric, type OneOnOneOutcome } from "./one-on-one.ts";

export type PushKind =
  | "friend_request" | "friend_accepted" | "nudge" | "comment" | "league_result" | "group_invite" | "group_joined" | "group_leader" | "message" | "challenge" | "warning" | "offer" | "test" | "recap";

/** What the sender looked up for the payload's ids. */
export type PushNames = { from?: string | null; group?: string | null };

export type PushText = { title: string; body: string };

const OUTCOMES = new Set(["promoted", "stayed", "relegated"]);
const NUDGE_TYPES = new Set(["together_invite", "together_joined"]);
const ONE_ON_ONE_TYPES = new Set(["one_on_one_invite", "one_on_one_halfway", "one_on_one_result"]);

/** A push's title and body, from its kind and data, in one language. */
export function pushText(kind: PushKind, payload: Record<string, unknown>, names: PushNames, lang: LanguageCode): PushText {
  const say = (key: string, params: Record<string, unknown> = {}) => translate(lang, `notifications:push.${key}`, { name: names.from ?? translate(lang, "common:people.aFriend"), group: names.group ?? "", ...params });
  const both = (key: string, params?: Record<string, unknown>): PushText => ({ title: say(`${key}.title`, params), body: say(`${key}.body`, params) });
  // 1v1s queue as "challenge" with a type: their words are the ones one-on-one.ts has always had.
  if (kind === "challenge" && typeof payload["type"] === "string" && ONE_ON_ONE_TYPES.has(payload["type"])) {
    return oneOnOnePushText(payload["type"] as OneOnOnePush, {
      from: names.from ?? translate(lang, "common:people.aFriend"),
      metric: String(payload["metric"] ?? "cores") as OneOnOneMetric,
      ...(typeof payload["outcome"] === "string" ? { outcome: payload["outcome"] as OneOnOneOutcome } : {}),
      mine: Number(payload["mine"]) || 0,
      theirs: Number(payload["theirs"]) || 0,
    }, translatorFor(lang));
  }
  if (kind === "nudge" && typeof payload["type"] === "string" && NUDGE_TYPES.has(payload["type"])) return both(payload["type"]);
  if (kind === "league_result") {
    // The league job writes "demoted"; the words call it relegated.
    const raw = payload["outcome"] === "demoted" ? "relegated" : payload["outcome"];
    const outcome = typeof raw === "string" && OUTCOMES.has(raw) ? raw : "stayed";
    const tier = typeof payload["tier"] === "string" ? translate(lang, `game:tiers.${payload["tier"].toLowerCase()}`) : "";
    return both(`leagueResult.${outcome}`, { tier, count: Number(payload["rank"]) || 0 });
  }
  if (kind === "message" && payload["kind"] === "photo") return both("messagePhoto");
  // Recap and Wrapped (recap-push.ts): fixed words, never a figure, a name or anything from the period itself.
  if (kind === "recap") return both(payload["type"] === "month" ? "recapMonth" : "recapWeek");
  const key = kind.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  return both(key);
}

/**
 * A coach push's words (coach-push.ts), from its payload only: never a name, food, weight, body or health figure, as
 * it shows on a lock screen. The numbers are a session's length (left out for an under 18 when over 60 minutes, by
 * coachPushDue) and the streak's days.
 */
export function coachPushText(payload: Record<string, unknown>, lang: LanguageCode): PushText {
  const say = (key: string, params: Record<string, unknown> = {}) => translate(lang, `notifications:coach.${key}`, params);
  const minutes = typeof payload["minutes"] === "number" && payload["minutes"] > 0 ? payload["minutes"] : null;
  switch (payload["type"]) {
    case "session":
      return { title: say("session.title"), body: minutes ? say("session.body", { minutes }) : say("session.bodyNoLength") };
    case "streak":
      return { title: say("streak.title"), body: say("streak.body", { count: Math.max(2, Number(payload["streak"]) || 2) }) };
    default:
      if (payload["rest"] === true) return { title: say("digest.title"), body: say("digest.rest") };
      return { title: say("digest.title"), body: minutes ? say("digest.session", { minutes }) : say("digest.sessionNoLength") };
  }
}

/** The words for anything in the queue: coach pushes by coachPushText, the rest by pushText. */
export function queuedPushText(kind: PushKind | "coach", payload: Record<string, unknown>, names: PushNames, lang: LanguageCode): PushText {
  return kind === "coach" ? coachPushText(payload, lang) : pushText(kind, payload, names, lang);
}
