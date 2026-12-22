// Revoking a member's Sign in with Apple token when they delete their account, as Apple requires (App Store Review
// Guideline 5.1.1(v)). Pure: the delete-account edge function does the calls. Nothing here is stored: the phone hands
// over a fresh Apple credential with the delete request, the function swaps it for a token and revokes it at once.
//
// - iPhone: an authorization code from Apple's sheet, issued to the app (client ID = the bundle ID).
// - Android: an authorization code from Apple's sign-in page (apple-web.ts), issued to the Services ID. Its swap names
//   the return URL it was issued for (appleReturnUrl).
//
// Both are swapped with the authorization_code grant. Apple's "Generate and validate tokens" page says that after
// validating a code "the endpoint returns the identity token, an access token, and a refresh token": the identity
// token (id_token) says whose Apple ID it is, and the refresh token is what is revoked. Refresh tokens are never sent
// by the phone, so nothing here depends on the refresh_token grant's reply.
//
// A code is used once. If the deletion itself fails after the revoke and is tried again, the second revoke reports
// "failed" (the code is spent); Apple's token is already revoked by then, and the account is still deleted.
//
// Inert until the Apple secrets exist (APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY, and APPLE_SERVICES_ID for
// Android): without them the account is still deleted and the function says the revoke was skipped.

export const APPLE_BUNDLE_ID = "com.fourcorenutrition.app";
export const APPLE_AUDIENCE = "https://appleid.apple.com";

export type AppleClient = "native" | "web";

/** What the phone sends with the delete request. */
export type AppleRevokeCredential = { client: AppleClient; authorizationCode: string };

/** The credential in a delete request's body, checked. Anything else is ignored. */
export function appleCredentialFrom(body: unknown): AppleRevokeCredential | null {
  const apple = body && typeof body === "object" ? (body as { apple?: unknown }).apple : null;
  if (!apple || typeof apple !== "object") return null;
  const a = apple as Record<string, unknown>;
  if (a["client"] !== "native" && a["client"] !== "web") return null;
  const client = a["client"];
  const fit = (v: unknown) => typeof v === "string" && v.length > 0 && v.length <= 4096;
  if (fit(a["authorizationCode"])) return { client, authorizationCode: a["authorizationCode"] as string };
  return null;
}

/**
 * The authorization_code grant Apple's token endpoint is sent. A code from the Android sign-in page was issued for a
 * return URL, and Apple asks for the same one back; a code from the iPhone sheet has none.
 */
export function appleCodeGrant(credential: AppleRevokeCredential, webReturnUrl: string): Record<string, string> {
  const grant: Record<string, string> = { grant_type: "authorization_code", code: credential.authorizationCode };
  if (credential.client === "web") grant["redirect_uri"] = webReturnUrl;
  return grant;
}

export type AppleSecrets = { teamId: string; keyId: string; privateKey: string; servicesId: string };

/** The client ID Apple issued the credential to. Null when Android's Services ID is not set up. */
export function appleClientId(client: AppleClient, secrets: Pick<AppleSecrets, "servicesId">): string | null {
  if (client === "native") return APPLE_BUNDLE_ID;
  return secrets.servicesId || null;
}

/** Whether the signing secrets are all there. Only whether each is set, never its value. */
export function appleConfigured(s: Partial<AppleSecrets>): boolean {
  return Boolean(s.teamId && s.keyId && s.privateKey);
}

/** The outcome, in the function's response and log line. Never stops the deletion. */
export type AppleRevokeOutcome =
  /** No Apple sign-in on the account: nothing to do. */
  | "none"
  /** Apple sign-in, but the secrets are not set yet (before the Apple account exists). */
  | "not-configured"
  /** Apple sign-in, but the phone sent no credential (an older app, or Apple switched off). */
  | "missing"
  /** The credential belongs to a different Apple ID than the account's. Not revoked. */
  | "mismatch"
  | "revoked"
  | "failed";

/**
 * Why the revoke is skipped, from what is known before calling Apple, or null to go ahead. The code is first swapped at Apple's token endpoint, whose ID token names the Apple ID, so a credential for another Apple ID
 * is never revoked ("mismatch").
 */
export function appleRevokeSkip(s: { appleSub: string | null; configured: boolean; credential: AppleRevokeCredential | null; clientId: string | null }): AppleRevokeOutcome | null {
  if (!s.appleSub) return "none";
  if (!s.credential) return "missing";
  if (!s.configured || !s.clientId) return "not-configured";
  return null;
}

/**
 * The claims of the client secret Apple asks for: a JWT signed with the team's key (ES256, kid = key ID). Short lived,
 * since one is made for each deletion. Apple allows up to 6 months.
 */
export function appleClientSecretClaims(s: { teamId: string; clientId: string; nowSeconds: number }): { iss: string; iat: number; exp: number; aud: string; sub: string } {
  return { iss: s.teamId, iat: s.nowSeconds, exp: s.nowSeconds + 300, aud: APPLE_AUDIENCE, sub: s.clientId };
}

/** The Apple ID (sub) in an ID token Apple returned from the code swap. Read only from Apple's own answer over TLS. */
export function appleSubOf(idToken: string | null | undefined): string | null {
  const part = (idToken ?? "").split(".")[1];
  if (!part) return null;
  try {
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "="))) as { sub?: unknown };
    return typeof json.sub === "string" ? json.sub : null;
  } catch {
    return null;
  }
}

/** The account's Apple ID, from its identities. Supabase keeps Apple's sub as the identity's id. */
export function appleSubFromIdentities(identities: Array<{ provider?: string; id?: string; identity_id?: string; identity_data?: Record<string, unknown> | null }> | null | undefined): string | null {
  for (const i of identities ?? []) {
    if (i.provider !== "apple") continue;
    const sub = i.identity_data?.["sub"];
    if (typeof sub === "string" && sub) return sub;
    if (i.id) return i.id;
  }
  return null;
}
