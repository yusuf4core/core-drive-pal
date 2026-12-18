// Username rules, shared by the app and the username-check edge function. Pure: no imports.
import { t } from "./i18n.ts";

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;

export type UsernameVerdict = { ok: true } | { ok: false; reason: string };

// Matched anywhere in the name, after undoing common letter swaps, so "xX_Sl4g_Xx" is caught.
// Kept to words that are rarely part of an innocent name.
const BLOCKED_PARTS = [
  "nigger", "nigga", "faggot", "retard", "tranny", "paki", "chink", "spastic", "kike",
  "fuck", "cunt", "shit", "wank", "bitch", "whore", "slut", "twat", "bollock", "dick", "cock", "pussy", "penis", "vagina",
  "porn", "nude", "nudes", "rape", "rapist", "pedo", "paedo", "nazi", "hitler", "killyourself", "kys",
];
// Names that could pass as staff or the brand. Matched as the whole name (ignoring underscores and digits at the end).
const RESERVED = ["admin", "administrator", "moderator", "mod", "support", "help", "staff", "official", "team", "root", "system", "4core", "fourcore", "coach", "null", "undefined", "me", "you"];

const SWAPS: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g" };

/** Lower case, letter swaps undone, underscores removed. */
export function normaliseUsername(name: string): string {
  return name.toLowerCase().replace(/_/g, "").replace(/[0-9]/g, (d) => SWAPS[d] ?? d);
}

export function checkUsernameRules(raw: string): UsernameVerdict {
  const name = raw.trim();
  if (name.length < 3) return { ok: false, reason: t("squad:username.useAtLeast3Characters") };
  if (name.length > 20) return { ok: false, reason: t("squad:username.use20CharactersOrFewer") };
  if (!USERNAME_PATTERN.test(name)) return { ok: false, reason: t("squad:username.useLettersNumbersAndUnderscores") };
  const plain = normaliseUsername(name);
  const lower = name.toLowerCase().replace(/_/g, "");
  if (BLOCKED_PARTS.some((word) => plain.includes(word) || lower.includes(word))) return { ok: false, reason: t("squad:username.thatUsernameIsnTAllowed") };
  const base = lower.replace(/[0-9]+$/, "");
  if (RESERVED.includes(lower) || RESERVED.includes(base)) return { ok: false, reason: t("squad:username.thatUsernameIsReservedTry") };
  return { ok: true };
}
