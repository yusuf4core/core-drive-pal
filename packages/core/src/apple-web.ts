// Sign in with Apple on Android, behind FEATURES.appleSignIn. Pure: the phone and the apple-return edge function use it.
//
// Apple has no sheet on Android, so the phone opens Apple's own sign-in page in an auth session. Apple posts the
// result (an authorization code and an ID token) to 4Core's apple-return function, which hands it to the app at
// APPLE_APP_RETURN. The phone then signs in with the ID token and a nonce, as on iPhone.
//
// Why not Supabase's Apple page: that needs an entry on Supabase Auth's redirect allow list, and an entry there is
// honoured by every Supabase auth flow, including ones without PKCE. Here the allow list stays empty.
//
// What is and is not protected:
// - The ID token signs in only with the raw nonce, which never leaves the phone (Apple sees only its SHA-256 hash, and
//   Supabase refuses a token carrying a nonce when the nonce is not given). An app that intercepts the return cannot
//   sign in with it.
// - The authorization code can only be swapped at Apple with 4Core's client secret, which is held only by the
//   delete-account function. An interceptor cannot use it.
// - Not protected: an app on the phone that also claims the fourcore scheme could read the return. The ID token names
//   the Apple ID and its email (often a Hide My Email address). A verified https App Link would close this
//   (WAITING_FOR_YUSUF.md, a decision for the owner).
// - The state parameter ties a return to the sign-in this phone started, so a forged return is ignored.

export const APPLE_AUTHORIZE_URL = "https://appleid.apple.com/auth/authorize";
/** Where apple-return hands Apple's answer to the app. Not on Supabase's allow list: nothing in Supabase redirects here. */
export const APPLE_APP_RETURN = "fourcore://auth/apple";
export const APPLE_RETURN_FUNCTION = "apple-return";

/** The return URL registered on the Services ID: 4Core's apple-return function. */
export function appleReturnUrl(supabaseUrl: string): string {
  return `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/${APPLE_RETURN_FUNCTION}`;
}

/**
 * Apple's sign-in page. `askNameAndEmail` for signing in (Apple gives the name only the first time); deleting an
 * account asks for nothing, it only needs a fresh code. Apple requires form_post whenever a scope is asked.
 */
export function appleAuthorizeUrl(s: { servicesId: string; returnUrl: string; state: string; hashedNonce: string; askNameAndEmail: boolean }): string {
  const p = new URLSearchParams({ client_id: s.servicesId, redirect_uri: s.returnUrl, response_type: "code id_token", response_mode: "form_post", state: s.state, nonce: s.hashedNonce });
  if (s.askNameAndEmail) p.set("scope", "name email");
  return `${APPLE_AUTHORIZE_URL}?${p.toString()}`;
}

const MAX = 4096;
const fit = (v: unknown): string | null => (typeof v === "string" && v.length > 0 && v.length <= MAX ? v : null);
const STATE = /^[A-Za-z0-9_-]{16,128}$/;

/** The first name in the `user` field Apple posts on the first sign-in only. Email and last name are not passed on. */
export function appleFirstName(user: string | null | undefined): string | null {
  try {
    const name = (JSON.parse(user ?? "") as { name?: { firstName?: unknown } }).name?.firstName;
    return typeof name === "string" && name.trim() && name.length <= 100 ? name.trim() : null;
  } catch {
    return null;
  }
}

/**
 * What apple-return answers Apple's form post with: the app address carrying only the state, the code, the ID token
 * and a first name, or an error. Values are checked for size and shape; nothing else from the form is passed on.
 */
export function appleAppReturn(form: Record<string, string | undefined>): string {
  const out = new URLSearchParams();
  const state = fit(form["state"]);
  if (!state || !STATE.test(state)) {
    out.set("error", "invalid_request");
    return `${APPLE_APP_RETURN}?${out.toString()}`;
  }
  out.set("state", state);
  const error = form["error"];
  if (error) {
    out.set("error", /^[a-z_]{1,64}$/.test(error) ? error : "unknown");
    return `${APPLE_APP_RETURN}?${out.toString()}`;
  }
  const code = fit(form["code"]);
  const idToken = fit(form["id_token"]);
  if (!code || !idToken) {
    out.set("error", "invalid_response");
    return `${APPLE_APP_RETURN}?${out.toString()}`;
  }
  out.set("code", code);
  out.set("id_token", idToken);
  const given = appleFirstName(form["user"]);
  if (given) out.set("given_name", given);
  return `${APPLE_APP_RETURN}?${out.toString()}`;
}

export type AppleWebReturn =
  | { kind: "tokens"; code: string; idToken: string; givenName: string | null }
  | { kind: "cancelled" }
  | { kind: "error"; error: string }
  /** Not this sign-in's return: another address, or another state. Ignored. */
  | { kind: "other" };

/** Reads the address the auth session came back on. Only the exact address with this sign-in's state counts. */
export function appleCallback(url: string, expectedState: string): AppleWebReturn {
  if (!url.startsWith(`${APPLE_APP_RETURN}?`)) return { kind: "other" };
  const p = new URLSearchParams(url.slice(APPLE_APP_RETURN.length + 1));
  if (!expectedState || p.get("state") !== expectedState) return { kind: "other" };
  const error = p.get("error");
  if (error) return error === "user_cancelled_authorize" ? { kind: "cancelled" } : { kind: "error", error };
  const code = p.get("code");
  const idToken = p.get("id_token");
  if (!code || !idToken) return { kind: "error", error: "invalid_response" };
  return { kind: "tokens", code, idToken, givenName: p.get("given_name") };
}

/**
 * Whether a link the system hands the app is Apple's return (any form: `fourcore://auth/apple?…`,
 * `fourcore:///auth/apple/`, `/auth/apple`, an https address with that path, or a deeper path under it). The auth
 * session reads it through its own listener, so the router must never see it: it has no screen, and its query holds
 * the ID token and code.
 */
export function isAppleReturnLink(link: string): boolean {
  let path = link.trim().split(/[?#]/)[0] ?? "";
  const scheme = /^([a-z][a-z0-9+.-]*):\/\//i.exec(path);
  if (scheme) {
    path = path.slice(scheme[0].length);
    // A web address's host is not part of the path. The app's own scheme puts "auth" where a host would be.
    if (/^https?$/i.test(scheme[1] ?? "")) path = path.slice(path.indexOf("/") === -1 ? path.length : path.indexOf("/"));
  }
  const parts = path.split("/").filter(Boolean).map((s) => s.toLowerCase());
  return parts[0] === "auth" && parts[1] === "apple";
}

/**
 * Where the router goes for a link (`redirectSystemPath`): Apple's return goes nowhere while the app is open, so the
 * member stays where they were, and to the start ("/") from closed, as the sign-in that asked for it is gone. Never
 * with a query. `undefined` means the link is not Apple's return.
 */
export function routeForAppleReturn(link: string, initial: boolean): "/" | null | undefined {
  if (!isAppleReturnLink(link)) return undefined;
  return initial ? "/" : null;
}
