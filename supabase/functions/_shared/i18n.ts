// Languages on the server. Each request runs in the caller's language: the one the app sends (x-app-language), else English (UK).
// The app always sends it (packages/api/src/client.ts). Text from packages/core (moderation
// refusals, "too many messages") follows it too, because core's t reads the request's translator from here.
// Emails and pushes to someone other than the caller use memberLanguage(id). Team emails and logs stay in English.
import { AsyncLocalStorage } from "node:async_hooks";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { FALLBACK_LANGUAGE, LANGUAGE_HEADER, resolveLanguage, setLanguage, translatorFor, type Params, type Translate } from "../../../packages/core/src/i18n.ts";

const requestLanguage = new AsyncLocalStorage<{ lang: string; t: Translate }>();
const english = translatorFor(FALLBACK_LANGUAGE);
setLanguage(FALLBACK_LANGUAGE, (key, params) => (requestLanguage.getStore()?.t ?? english)(key, params));

/** The language a request asked for, if the app supports it. */
export function languageOf(req: Request): string | null {
  const asked = req.headers.get(LANGUAGE_HEADER);
  return asked ? resolveLanguage(asked, []) : null;
}

/** A member's saved language, for text sent to them outside a request of theirs (emails, pushes). */
export async function memberLanguage(db: SupabaseClient, userId: string): Promise<string> {
  const { data } = await db.from("settings").select("language").eq("user_id", userId).maybeSingle();
  return resolveLanguage((data as { language?: string | null } | null)?.language ?? null, []);
}

/** Runs a request's work in its language. */
export function inLanguage<T>(lang: string, work: () => T): T {
  return requestLanguage.run({ lang, t: translatorFor(lang) }, work);
}

/** Wraps a Deno.serve handler so everything it says is in the caller's language. */
export function speaks(handler: (req: Request) => Response | Promise<Response>): (req: Request) => Promise<Response> {
  return (req) => Promise.resolve(inLanguage(languageOf(req) ?? FALLBACK_LANGUAGE, () => handler(req)));
}

/** Text in the request's language. */
export function t(key: string, params?: Params): string {
  return (requestLanguage.getStore()?.t ?? english)(key, params);
}

/** The request's language code. */
export function currentRequestLanguage(): string {
  return requestLanguage.getStore()?.lang ?? FALLBACK_LANGUAGE;
}
