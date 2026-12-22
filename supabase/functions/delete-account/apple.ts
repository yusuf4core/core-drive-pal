// Revokes a member's Sign in with Apple token before their account is deleted, as Apple requires. The rules are in
// packages/core/src/apple-revoke.ts. Nothing is stored: the phone sends a fresh Apple credential with the request.
//
// Secrets (Supabase > Edge Functions > Secrets), none set until the Apple developer account exists, so this is inert:
//   APPLE_TEAM_ID       the 10-character Team ID
//   APPLE_KEY_ID        the Key ID of a Sign in with Apple key
//   APPLE_PRIVATE_KEY   that key's .p8 file contents
//   APPLE_SERVICES_ID   the Services ID used by Apple sign-in on Android (the iPhone uses the bundle ID)
//
// Test accounts (app_metadata test_data) never reach Apple: their calls go to fakeApple below, which answers in Apple's
// own format, so the local stack can check every path without an Apple account.
import { APPLE_AUDIENCE, appleClientId, appleClientSecretClaims, appleCodeGrant, appleConfigured, appleRevokeSkip, appleSubOf, type AppleRevokeCredential, type AppleRevokeOutcome, type AppleSecrets } from "../../../packages/core/src/apple-revoke.ts";
import { appleReturnUrl } from "../../../packages/core/src/apple-web.ts";

const FAKE_SERVICES_ID = "fake.services.id";

const TOKEN_URL = "https://appleid.apple.com/auth/token";
const REVOKE_URL = "https://appleid.apple.com/auth/revoke";

function secrets(): AppleSecrets {
  return {
    teamId: Deno.env.get("APPLE_TEAM_ID") ?? "",
    keyId: Deno.env.get("APPLE_KEY_ID") ?? "",
    privateKey: Deno.env.get("APPLE_PRIVATE_KEY") ?? "",
    servicesId: Deno.env.get("APPLE_SERVICES_ID") ?? "",
  };
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlText = (text: string) => b64url(new TextEncoder().encode(text));

/** The ES256 client secret Apple asks for, signed with the team's key. */
async function clientSecret(s: AppleSecrets, clientId: string): Promise<string> {
  const pem = s.privateKey.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64urlText(JSON.stringify({ alg: "ES256", kid: s.keyId }));
  const body = b64urlText(JSON.stringify(appleClientSecretClaims({ teamId: s.teamId, clientId, nowSeconds: Math.floor(Date.now() / 1000) })));
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${head}.${body}`)));
  return `${head}.${body}.${b64url(signature)}`;
}

type Post = (url: string, form: Record<string, string>) => Promise<Response>;

const realPost: Post = (url, form) => fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form), signal: AbortSignal.timeout(10_000) });

/**
 * Apple, for test accounts. A code "fake:<sub>" is good for that Apple ID; "fake-bad" is refused. Like Apple, it
 * wants the return URL back for an Android (Services ID) code and none for an iPhone code. It answers with an
 * unsigned ID token naming the sub, as Apple's token endpoint does (signed).
 */
const fakeApple = (webReturnUrl: string): Post => (url, form) => {
  if (form["client_secret"] !== "fake-secret") return Promise.resolve(new Response(JSON.stringify({ error: "invalid_client" }), { status: 400 }));
  if (url === REVOKE_URL) return Promise.resolve(new Response("", { status: form["token"]?.startsWith("fake") ? 200 : 400 }));
  const given = form["code"] ?? "";
  const returnOk = form["client_id"] === FAKE_SERVICES_ID ? form["redirect_uri"] === webReturnUrl : form["redirect_uri"] === undefined;
  if (form["grant_type"] !== "authorization_code" || !returnOk || !given.startsWith("fake:")) return Promise.resolve(new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 }));
  const sub = given.slice("fake:".length);
  const idToken = [b64urlText("{}"), b64urlText(JSON.stringify({ sub, aud: form["client_id"], iss: APPLE_AUDIENCE })), "fake"].join(".");
  return Promise.resolve(new Response(JSON.stringify({ access_token: `fake-access:${sub}`, refresh_token: `fake:${sub}`, id_token: idToken, token_type: "Bearer" }), { status: 200 }));
};

/**
 * Swaps the credential at Apple's token endpoint (which says whose Apple ID it is), then revokes the token it gives.
 * Never throws: the account is deleted whatever Apple says, and the outcome goes in the log line and the response.
 */
export async function revokeApple(opts: { appleSub: string | null; credential: AppleRevokeCredential | null; fake: boolean }): Promise<AppleRevokeOutcome> {
  const s = opts.fake ? { teamId: "FAKE", keyId: "FAKE", privateKey: "FAKE", servicesId: FAKE_SERVICES_ID } : secrets();
  const clientId = opts.credential ? appleClientId(opts.credential.client, s) : null;
  const skip = appleRevokeSkip({ appleSub: opts.appleSub, configured: appleConfigured(s), credential: opts.credential, clientId });
  if (skip) return skip;
  const webReturnUrl = appleReturnUrl(Deno.env.get("SUPABASE_URL") ?? "");
  const post = opts.fake ? fakeApple(webReturnUrl) : realPost;
  try {
    const secret = opts.fake ? "fake-secret" : await clientSecret(s, clientId!);
    const swapped = await post(TOKEN_URL, { client_id: clientId!, client_secret: secret, ...appleCodeGrant(opts.credential!, webReturnUrl) });
    if (!swapped.ok) {
      console.error(JSON.stringify({ event: "apple-revoke", step: "token", status: swapped.status }));
      return "failed";
    }
    const tokens = (await swapped.json()) as { access_token?: string; refresh_token?: string; id_token?: string };
    if (appleSubOf(tokens.id_token) !== opts.appleSub) return "mismatch";
    const token = tokens.refresh_token ?? tokens.access_token;
    if (!token) return "failed";
    const hint = tokens.refresh_token ? "refresh_token" : "access_token";
    const revoked = await post(REVOKE_URL, { client_id: clientId!, client_secret: secret, token, token_type_hint: hint });
    return revoked.ok ? "revoked" : "failed";
  } catch (error) {
    console.error(JSON.stringify({ event: "apple-revoke", step: "call", error: error instanceof Error ? error.message : String(error) }));
    return "failed";
  }
}
