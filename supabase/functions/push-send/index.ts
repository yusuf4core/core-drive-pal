// Sends push notifications. pg_cron calls this every minute (private.push_tick) with the shared secret from Vault;
// nothing else may. Each run drains notification_queue: see drain.ts.
import { adminClient, json } from "../_shared/http.ts";
import { drain } from "./drain.ts";

/** Compares without stopping at the first difference. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const secret = Deno.env.get("PUSH_SEND_SECRET");
  const given = req.headers.get("x-push-secret") ?? "";
  if (!secret || !same(given, secret)) return json({ error: "Not allowed." }, 401);
  try {
    const report = await drain(adminClient() as unknown as Parameters<typeof drain>[0], { expoToken: Deno.env.get("EXPO_ACCESS_TOKEN") ?? null });
    return json(report);
  } catch (error) {
    console.error("push-send", error instanceof Error ? error.message : String(error));
    return json({ error: "Push run failed." }, 500);
  }
});
