// AI moderation: OpenAI's omni-moderation-latest, after the UK word filter in packages/core/src/moderation.ts.
// What each result means (held, support, urgent) is decided in core (aiTextVerdict, aiImageVerdict), so it is tested.
//
// The key is the OPENAI_API_KEY edge function secret, and lives nowhere else.
// - No key yet: words pass on the word filter alone (marked 'basic') and photos pass marked 'unchecked', as in part 1.
// - The service down: words pass on the word filter, marked 'ai-unavailable' so they can be checked again later.
//   Photos are refused, so a photo nobody checked never goes up.
// - Anything already suspected of involving a child is never sent: callers check the words first, and skip the photos.
import { aiImageVerdict, aiTextVerdict, type AiCategories, type AiVerdict } from "../../../packages/core/src/moderation.ts";

export type AiCheck = AiVerdict & { mark: "ai" | "basic" | "unchecked" | "ai-unavailable"; categories: AiCategories | null; unavailable?: boolean };

const URL = "https://api.openai.com/v1/moderations";
const MODEL = "omni-moderation-latest";
const PASS = { held: false, reasons: [], support: false, urgent: false } as const;

async function moderate(input: unknown): Promise<AiCategories | null> {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) return null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: MODEL, input }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const body = (await res.json()) as { results?: Array<{ categories?: AiCategories }> };
        return body.results?.[0]?.categories ?? {};
      }
      // Too many requests or a fault at their end: one more try. Anything else will not get better.
      if (res.status !== 429 && res.status < 500) break;
    } catch {
      // Timed out or the network failed: one more try.
    }
  }
  throw new Error("AI moderation unavailable");
}

export const aiConfigured = () => Boolean(Deno.env.get("OPENAI_API_KEY"));

export async function checkTextWithAi(text: string): Promise<AiCheck> {
  if (!text.trim() || !aiConfigured()) return { ...PASS, reasons: [], mark: "basic", categories: null };
  try {
    const categories = await moderate([{ type: "text", text }]);
    return { ...aiTextVerdict(categories), mark: "ai", categories };
  } catch (error) {
    console.error("Text moderation unavailable", error);
    return { ...PASS, reasons: [], mark: "ai-unavailable", categories: null, unavailable: true };
  }
}

function base64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

/** A stripped JPEG, with no location or camera data left in it. */
export async function checkImageWithAi(jpeg: Uint8Array): Promise<AiCheck> {
  if (!aiConfigured()) return { ...PASS, reasons: [], mark: "unchecked", categories: null };
  try {
    const categories = await moderate([{ type: "image_url", image_url: { url: `data:image/jpeg;base64,${base64(jpeg)}` } }]);
    return { ...aiImageVerdict(categories), mark: "ai", categories };
  } catch (error) {
    console.error("Image moderation unavailable", error);
    return { held: true, reasons: [], support: false, urgent: false, mark: "ai-unavailable", categories: null, unavailable: true };
  }
}
