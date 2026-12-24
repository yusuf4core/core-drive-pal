// Sign in with Apple on Android: the return URL registered on the Services ID. Apple posts its answer here (a form,
// response_mode form_post), and this hands it to the app at fourcore://auth/apple. The rules, and what is and is not
// protected, are in packages/core/src/apple-web.ts.
//
// Public (Apple calls it, with no 4Core token). It stores nothing, logs nothing from the form, reads no secret and
// talks to nothing: it only answers with a redirect. Nothing calls it until Apple is switched on for Android.
import { appleAppReturn } from "../../../packages/core/src/apple-web.ts";

const LIMIT = 20_000;

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Use POST.", { status: 405, headers: { Allow: "POST" } });
  if (!(req.headers.get("Content-Type") ?? "").toLowerCase().startsWith("application/x-www-form-urlencoded")) return new Response("Expected a form.", { status: 415 });
  const text = await req.text();
  if (text.length > LIMIT) return new Response("Too large.", { status: 413 });
  const form: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(text)) if (!(key in form)) form[key] = value;
  return new Response(null, { status: 303, headers: { Location: appleAppReturn(form), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
});
