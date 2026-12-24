// Sign in with Apple (behind FEATURES.appleSignIn) and the Android side of Google sign-in: which buttons show, what a
// failed sheet means, Apple's hidden email and one-time name, the web flow's one redirect, and revoking Apple's token
// when the account is deleted.
import { describe, expect, it } from "bun:test";
import {
  afterAppleForDeletion,
  appleDeletionStep,
  deleteAnywayWords,
  AUTH_REDIRECT_URLS,
  freshAppleCode,
  sameAppleId,
  isPrivateRelayEmail,
  keepNewAccount,
  nameToKeep,
  providerFailure,
  socialButtons,
  socialSignInError,
  socialSignInMessage,
  socialSignInStep,
} from "../src/social-sign-in.ts";
import { APPLE_APP_RETURN, appleAppReturn, appleAuthorizeUrl, appleCallback, appleFirstName, appleReturnUrl, isAppleReturnLink, routeForAppleReturn } from "../src/apple-web.ts";
import { appleClientId, appleClientSecretClaims, appleCodeGrant, appleConfigured, appleCredentialFrom, appleRevokeSkip, appleSubFromIdentities, appleSubOf, APPLE_BUNDLE_ID } from "../src/apple-revoke.ts";
import { validateSignUp } from "../src/signup.ts";

const ids = { googleWebClientId: "web.apps.googleusercontent.com", googleIosClientId: "ios.apps.googleusercontent.com" };

describe("which sign-in buttons show", () => {
  it("with Apple off (as now), only Google, on both phones", () => {
    expect(socialButtons({ platform: "ios", appleFlag: false, ...ids })).toEqual({ providers: ["google"], appleFlow: null });
    expect(socialButtons({ platform: "android", appleFlag: false, ...ids })).toEqual({ providers: ["google"], appleFlow: null });
  });
  it("Google needs the Web client ID everywhere, and the iOS one on iPhone", () => {
    expect(socialButtons({ platform: "android", appleFlag: false, googleWebClientId: "w", googleIosClientId: "" }).providers).toEqual(["google"]);
    expect(socialButtons({ platform: "ios", appleFlag: false, googleWebClientId: "w", googleIosClientId: "" }).providers).toEqual([]);
    expect(socialButtons({ platform: "android", appleFlag: false, googleWebClientId: "", googleIosClientId: "i" }).providers).toEqual([]);
  });
  it("with Apple on: Apple first and native on iPhone, after Google and through the web on Android", () => {
    expect(socialButtons({ platform: "ios", appleFlag: true, ...ids })).toEqual({ providers: ["apple", "google"], appleFlow: "native" });
    expect(socialButtons({ platform: "android", appleFlag: true, ...ids, appleServicesId: "s" })).toEqual({ providers: ["google", "apple"], appleFlow: "web" });
    expect(socialButtons({ platform: "ios", appleFlag: true, googleWebClientId: "", googleIosClientId: "" })).toEqual({ providers: ["apple"], appleFlow: "native" });
    expect(socialButtons({ platform: "web", appleFlag: true, ...ids }).appleFlow).toBeNull();
  });
});

describe("a provider sheet that did not finish", () => {
  it("cancelling, on either phone, is not an error", () => {
    for (const code of ["12501", "-5", "SIGN_IN_CANCELLED", "ASYNC_OP_IN_PROGRESS"]) expect(providerFailure("google", code)).toBe("cancelled");
    expect(providerFailure("apple", "ERR_REQUEST_CANCELED")).toBe("cancelled");
  });
  it("Android without Google Play services says so, and offers email", () => {
    expect(providerFailure("google", "PLAY_SERVICES_NOT_AVAILABLE")).toBe("play-services");
    const err = Object.assign(new Error("Play services not available"), { code: "PLAY_SERVICES_NOT_AVAILABLE" });
    expect(socialSignInError(err, "google")).toBe("Google sign-in needs Google Play services on this phone. Use your email instead.");
  });
  it("a build whose signing key is not on a Google Android client (DEVELOPER_ERROR, 10) is a set-up failure", () => {
    expect(providerFailure("google", "10")).toBe("setup");
    const err = Object.assign(new Error("DEVELOPER_ERROR: Follow troubleshooting instructions"), { code: "10" });
    expect(socialSignInError(err, "google")).toBe("Couldn’t sign in with Google. Try again, or use your email.");
  });
  it("anything else is a plain failure", () => {
    expect(providerFailure("google", null)).toBe("other");
    expect(providerFailure("apple", "ERR_REQUEST_UNKNOWN")).toBe("other");
    expect(socialSignInError(Object.assign(new Error("x"), { code: "ERR_REQUEST_UNKNOWN" }), "apple")).toBe("Couldn’t sign in with Apple. Try again, or use your email.");
  });
  it("Apple not switched on in Supabase says so", () => {
    expect(socialSignInError(new Error("Unsupported provider: provider is not enabled"), "apple")).toBe("Apple sign-in isn’t switched on yet.");
    // How Supabase words it for an ID token from a provider that is off.
    expect(socialSignInError(new Error('Provider (issuer "https://appleid.apple.com") is not enabled'), "apple")).toBe("Apple sign-in isn’t switched on yet.");
  });
});

describe("Apple accounts follow the same rules as Google", () => {
  it("no profile until start_profile; kept for onboarding; deleted if under 16 or stopped", () => {
    expect(socialSignInStep({ hasProfile: false, hasAnswers: true })).toBe("create-profile");
    expect(socialSignInStep({ hasProfile: false, hasAnswers: false })).toBe("finish-profile");
    expect(socialSignInMessage("finish-profile", "apple")).toBe("Your Apple Account is new to 4Core. Answer a few questions to finish.");
    expect(keepNewAccount("under-16")).toBe(false);
    expect(keepNewAccount("cancelled")).toBe(false);
  });
  it("a password account with the same email just signs in (linked by Supabase)", () => {
    expect(socialSignInStep({ hasProfile: true, hasAnswers: true })).toBe("signed-in");
  });
  it("Apple’s private relay address is a valid email everywhere", () => {
    const relay = "x7k2p9q4mn@privaterelay.appleid.com";
    expect(isPrivateRelayEmail(relay)).toBe(true);
    expect(isPrivateRelayEmail("X7K2@PrivateRelay.AppleID.com ")).toBe(true);
    expect(isPrivateRelayEmail("sam@example.com")).toBe(false);
    expect(isPrivateRelayEmail(null)).toBe(false);
    // The sign-up form accepts it, as does any email field that uses the same check.
    const verdict = validateSignUp({ firstName: "Sam", email: relay, password: "long enough 1", dateOfBirth: { day: "1", month: "2", year: "1990" } });
    expect(verdict.ok).toBe(true);
  });
  it("Apple’s name, given once, is kept on a new account at once; nothing needs it later", () => {
    expect(nameToKeep("finish-profile", "Sam", "Sam Jones")).toEqual({ given_name: "Sam" });
    expect(nameToKeep("finish-profile", null, null)).toBeNull();
    // An account that already exists, or one made from the answers straight away, needs nothing saved.
    expect(nameToKeep("signed-in", "Sam")).toBeNull();
    expect(nameToKeep("create-profile", "Sam")).toBeNull();
  });
});

describe("Supabase's redirect allow list", () => {
  it("is empty, with Apple on or off", () => {
    expect(AUTH_REDIRECT_URLS).toEqual([]);
  });
});

describe("Apple on Android: Apple's own page, returned by apple-return", () => {
  const STATE = "a".repeat(32);
  it("opens Apple's page for the Services ID, returning to apple-return, with the state and the hashed nonce", () => {
    expect(appleReturnUrl("https://ref.supabase.co/")).toBe("https://ref.supabase.co/functions/v1/apple-return");
    const url = new URL(appleAuthorizeUrl({ servicesId: "com.fourcorenutrition.signin", returnUrl: "https://ref.supabase.co/functions/v1/apple-return", state: STATE, hashedNonce: "h", askNameAndEmail: true }));
    expect(url.origin + url.pathname).toBe("https://appleid.apple.com/auth/authorize");
    expect(Object.fromEntries(url.searchParams)).toEqual({ client_id: "com.fourcorenutrition.signin", redirect_uri: "https://ref.supabase.co/functions/v1/apple-return", response_type: "code id_token", response_mode: "form_post", state: STATE, nonce: "h", scope: "name email" });
    // Deleting asks for nothing: only a fresh code.
    expect(new URL(appleAuthorizeUrl({ servicesId: "s", returnUrl: "r", state: STATE, hashedNonce: "h", askNameAndEmail: false })).searchParams.has("scope")).toBe(false);
  });
  it("apple-return passes on only the state, code, ID token and first name, size-checked", () => {
    const back = new URL(appleAppReturn({ state: STATE, code: "c", id_token: "t", user: JSON.stringify({ name: { firstName: "Sam", lastName: "Lee" }, email: "x@privaterelay.appleid.com" }), extra: "nope" }));
    expect(back.protocol + "//" + back.host + back.pathname).toBe(APPLE_APP_RETURN);
    expect(Object.fromEntries(back.searchParams)).toEqual({ state: STATE, code: "c", id_token: "t", given_name: "Sam" });
    expect(appleAppReturn({ code: "c", id_token: "t" })).toBe("fourcore://auth/apple?error=invalid_request");
    expect(appleAppReturn({ state: "short", code: "c", id_token: "t" })).toBe("fourcore://auth/apple?error=invalid_request");
    expect(appleAppReturn({ state: STATE, error: "user_cancelled_authorize" })).toBe(`fourcore://auth/apple?state=${STATE}&error=user_cancelled_authorize`);
    expect(appleAppReturn({ state: STATE, error: "<script>" })).toBe(`fourcore://auth/apple?state=${STATE}&error=unknown`);
    expect(appleAppReturn({ state: STATE, code: "c" })).toBe(`fourcore://auth/apple?state=${STATE}&error=invalid_response`);
    expect(appleAppReturn({ state: STATE, code: "c", id_token: "x".repeat(5000) })).toBe(`fourcore://auth/apple?state=${STATE}&error=invalid_response`);
    expect(appleFirstName("not json")).toBeNull();
  });
  it("the phone takes only its own return, with its own state", () => {
    expect(appleCallback(`fourcore://auth/apple?state=${STATE}&code=c&id_token=t&given_name=Sam`, STATE)).toEqual({ kind: "tokens", code: "c", idToken: "t", givenName: "Sam" });
    expect(appleCallback(`fourcore://auth/apple?state=${STATE}&error=user_cancelled_authorize`, STATE)).toEqual({ kind: "cancelled" });
    expect(appleCallback(`fourcore://auth/apple?state=${STATE}&error=invalid_response`, STATE)).toEqual({ kind: "error", error: "invalid_response" });
    expect(appleCallback(`fourcore://auth/apple?state=${"b".repeat(32)}&code=c&id_token=t`, STATE)).toEqual({ kind: "other" });
    expect(appleCallback(`fourcore://auth/apple?code=c&id_token=t`, STATE)).toEqual({ kind: "other" });
    expect(appleCallback(`fourcore://auth/applex?state=${STATE}&code=c&id_token=t`, STATE)).toEqual({ kind: "other" });
    expect(appleCallback(`https://evil.example/auth/apple?state=${STATE}&code=c&id_token=t`, STATE)).toEqual({ kind: "other" });
    expect(appleCallback(`fourcore://auth/apple?state=&code=c&id_token=t`, "")).toEqual({ kind: "other" });
  });
  it("apple-return's target is fixed in code: no form field can choose where it sends the tokens", () => {
    const evil = "https://evil.example/steal";
    const fields = ["redirect_uri", "redirect_to", "return_to", "returnTo", "Location", "location", "next", "target", "url", "callback"];
    for (const field of fields) {
      for (const form of [
        { state: STATE, code: "c", id_token: "t", [field]: evil },
        { state: STATE, error: "user_cancelled_authorize", [field]: evil },
        { [field]: evil, code: "c", id_token: "t" },
      ]) {
        const to = appleAppReturn(form);
        expect(to.startsWith(`${APPLE_APP_RETURN}?`)).toBe(true);
        expect(to).not.toContain("evil");
        expect([...new URL(to).searchParams.keys()].every((k) => ["state", "code", "id_token", "given_name", "error"].includes(k))).toBe(true);
      }
    }
  });
  it("apple-return's answer is the same with or without any extra field, whatever its name or value", () => {
    // Any field outside state, code, id_token, user and error, named like a redirect or not, holding another scheme or
    // host, changes nothing: the answer is exactly the one for Apple's own fields.
    const fields = ["redirect", "Redirect", "REDIRECT", "redirect_url", "location", "return_to", "returnUrl", "url", "uri", "to", "dest", "destination", "continue", "goto", "forward", "app", "scheme", "host", "x"];
    const values = ["https://evil.example/steal", "http://evil.example", "//evil.example/x", "intent://auth/apple#Intent;scheme=other;end", "javascript:alert(1)", "otherapp://auth/apple", "fourcore://evil", "fourcore://auth/apple.evil.example/", "fourcore://auth/applex", "data:text/html,x", " https://evil.example", "evil.example"];
    const bases = [
      { state: STATE, code: "c", id_token: "t", user: JSON.stringify({ name: { firstName: "Sam" } }) },
      { state: STATE, code: "c", id_token: "t" },
      { state: STATE, error: "user_cancelled_authorize" },
      { state: STATE, code: "c" },
      { code: "c", id_token: "t" },
    ];
    for (const base of bases) {
      const expected = appleAppReturn(base);
      expect(expected.startsWith(`${APPLE_APP_RETURN}?`)).toBe(true);
      for (const field of fields) {
        for (const value of values) {
          expect(appleAppReturn({ ...base, [field]: value })).toBe(expected);
          expect(appleAppReturn({ [field]: value, ...base })).toBe(expected);
        }
      }
    }
  });
  it("needs the Services ID to show on Android", () => {
    expect(socialButtons({ platform: "android", appleFlag: true, ...ids }).providers).toEqual(["google"]);
    expect(socialButtons({ platform: "android", appleFlag: true, ...ids, appleServicesId: "s" }).providers).toEqual(["google", "apple"]);
  });
});

describe("Apple's return never reaches the router", () => {
  const T = "state=" + "a".repeat(32) + "&code=c.1&id_token=h.p.s";
  const shapes = [
    `fourcore://auth/apple?${T}`,
    `fourcore://auth/apple/?${T}`,
    `fourcore:///auth/apple?${T}`,
    `fourcore:///auth/apple/?${T}&extra=1&given_name=Sam`,
    `FOURCORE://Auth/Apple?${T}`,
    `fourcore://auth/apple#${T}`,
    `fourcore://auth/apple`,
    `fourcore://auth/apple/deeper?${T}`,
    `/auth/apple?${T}`,
    `auth/apple/?${T}`,
    `https://app.4corefuel.com/auth/apple?${T}`,
    `  fourcore://auth/apple?${T}`,
  ];
  it("recognises every shape of the link", () => {
    for (const link of shapes) expect(isAppleReturnLink(link)).toBe(true);
  });
  it("from closed it starts at the root, and while open it goes nowhere: never with a query, token, code or state", () => {
    for (const link of shapes) {
      for (const initial of [true, false]) {
        const to = routeForAppleReturn(link, initial);
        expect(to).toBe(initial ? "/" : null);
        for (const secret of ["?", "#", "state", "code", "id_token", "h.p.s", "c.1", "Sam"]) expect(String(to)).not.toContain(secret);
      }
    }
  });
  it("leaves every other link to the deep links", () => {
    for (const link of ["fourcore://invite/abc", "fourcore://auth/applex?x=1", "fourcore://auth", "fourcore://group/apple", "https://app.4corefuel.com/invite/apple", "/", "fourcore://applesauce/auth/apple"]) {
      expect(isAppleReturnLink(link)).toBe(false);
      expect(routeForAppleReturn(link, true)).toBeUndefined();
      expect(routeForAppleReturn(link, false)).toBeUndefined();
    }
  });
});

describe("deleting an account that signs in with Apple", () => {
  it("asks Apple first only with an Apple sign-in and Apple switched on", () => {
    expect(appleDeletionStep({ hasAppleIdentity: true, appleFlow: "native" })).toBe("native");
    expect(appleDeletionStep({ hasAppleIdentity: true, appleFlow: "web" })).toBe("web");
    expect(appleDeletionStep({ hasAppleIdentity: false, appleFlow: "native" })).toBe("none");
    expect(appleDeletionStep({ hasAppleIdentity: true, appleFlow: null })).toBe("none");
  });
  it("reuses the code from sign-in only while it is fresh", () => {
    expect(freshAppleCode({ code: "c", at: 0 }, 60_000)).toBe("c");
    expect(freshAppleCode({ code: "c", at: 0 }, 4 * 60_000)).toBeNull();
    expect(freshAppleCode(null, 0)).toBeNull();
  });
  it("reads the credential from the request, and nothing else", () => {
    expect(appleCredentialFrom({ apple: { client: "native", authorizationCode: "c" } })).toEqual({ client: "native", authorizationCode: "c" });
    expect(appleCredentialFrom({ apple: { client: "web", authorizationCode: "c" } })).toEqual({ client: "web", authorizationCode: "c" });
    // Refresh tokens are no longer accepted: only fresh codes, whose swap Apple documents as naming the Apple ID.
    expect(appleCredentialFrom({ apple: { client: "web", refreshToken: "r" } })).toBeNull();
    expect(appleCredentialFrom({})).toBeNull();
    expect(appleCredentialFrom(null)).toBeNull();
    expect(appleCredentialFrom({ apple: { client: "desktop", authorizationCode: "c" } })).toBeNull();
    expect(appleCredentialFrom({ apple: { client: "native", authorizationCode: "" } })).toBeNull();
    expect(appleCredentialFrom({ apple: { client: "native", authorizationCode: "x".repeat(5000) } })).toBeNull();
  });
  it("is inert until the Apple secrets exist, and never stops the deletion", () => {
    const cred = { client: "native", authorizationCode: "c" };
    expect(appleConfigured({})).toBe(false);
    expect(appleConfigured({ teamId: "T", keyId: "K", privateKey: "P" })).toBe(true);
    expect(appleRevokeSkip({ appleSub: null, configured: true, credential: cred, clientId: APPLE_BUNDLE_ID })).toBe("none");
    expect(appleRevokeSkip({ appleSub: "001.a", configured: true, credential: null, clientId: APPLE_BUNDLE_ID })).toBe("missing");
    expect(appleRevokeSkip({ appleSub: "001.a", configured: false, credential: cred, clientId: APPLE_BUNDLE_ID })).toBe("not-configured");
    expect(appleRevokeSkip({ appleSub: "001.a", configured: true, credential: cred, clientId: null })).toBe("not-configured");
    expect(appleRevokeSkip({ appleSub: "001.a", configured: true, credential: cred, clientId: APPLE_BUNDLE_ID })).toBeNull();
  });
  it("uses the bundle ID for iPhone codes and the Services ID for Android codes", () => {
    expect(appleClientId("native", { servicesId: "" })).toBe("com.fourcorenutrition.app");
    expect(appleClientId("web", { servicesId: "" })).toBeNull();
    expect(appleClientId("web", { servicesId: "com.fourcorenutrition.signin" })).toBe("com.fourcorenutrition.signin");
  });
  it("swaps a code with the authorization_code grant, naming the return URL only for Android codes", () => {
    expect(appleCodeGrant({ client: "native", authorizationCode: "c" }, "https://r")).toEqual({ grant_type: "authorization_code", code: "c" });
    expect(appleCodeGrant({ client: "web", authorizationCode: "c" }, "https://r")).toEqual({ grant_type: "authorization_code", code: "c", redirect_uri: "https://r" });
  });
  it("never lets Apple stop a deletion: a closed sheet or page, a failure or another Apple Account all offer to delete anyway", () => {
    expect(afterAppleForDeletion("none")).toBe("delete");
    expect(afterAppleForDeletion("ready")).toBe("delete");
    expect(afterAppleForDeletion("cancelled")).toBe("offer-delete-anyway");
    expect(afterAppleForDeletion("error")).toBe("offer-delete-anyway");
    expect(afterAppleForDeletion("other-apple-id")).toBe("offer-delete-anyway");
  });
  it("says plainly what is and is not done, and why Apple did not confirm", () => {
    for (const kind of ["cancelled", "error", "other-apple-id"]) {
      for (const platform of ["ios", "android"]) {
        const { title, body } = deleteAnywayWords(kind, platform);
        expect(title.length).toBeGreaterThan(0);
        expect(body).toContain("nothing is deleted yet");
        expect(body).toContain("Delete anyway deletes your 4Core account.");
        expect(body).toContain("4Core may stay listed in your Apple Account until you remove it");
        expect(body).toContain(platform === "ios" ? "Settings, tap your name, then Sign-In & Security, then Sign in with Apple" : "account.apple.com");
        expect(body).not.toMatch(/Apple ID|—/);
      }
    }
    expect(deleteAnywayWords("cancelled", "ios").title).toBe("Delete without Apple?");
    expect(deleteAnywayWords("error", "ios").title).toBe("Apple didn’t confirm");
    expect(deleteAnywayWords("other-apple-id", "ios").title).toBe("A different Apple Account");
    expect(deleteAnywayWords("other-apple-id", "android").body).toContain("That isn’t the Apple Account you used for 4Core");
  });
  it("checks the Apple ID on the phone before deleting", () => {
    expect(sameAppleId("001.a", "001.a")).toBe(true);
    expect(sameAppleId("001.a", "001.b")).toBe(false);
    expect(sameAppleId(null, null)).toBe(false);
    expect(sameAppleId("001.a", null)).toBe(false);
  });
  it("signs a short-lived client secret for Apple", () => {
    expect(appleClientSecretClaims({ teamId: "TEAM", clientId: "com.fourcorenutrition.app", nowSeconds: 1000 })).toEqual({ iss: "TEAM", iat: 1000, exp: 1300, aud: "https://appleid.apple.com", sub: "com.fourcorenutrition.app" });
  });
  it("finds the account’s Apple ID and the one Apple answered for", () => {
    expect(appleSubFromIdentities([{ provider: "email", id: "x" }, { provider: "apple", id: "001.abc", identity_data: { sub: "001.abc" } }])).toBe("001.abc");
    expect(appleSubFromIdentities([{ provider: "google", id: "g" }])).toBeNull();
    expect(appleSubFromIdentities(null)).toBeNull();
    const token = ["e30", Buffer.from(JSON.stringify({ sub: "001.abc", aud: "x" })).toString("base64url"), "sig"].join(".");
    expect(appleSubOf(token)).toBe("001.abc");
    expect(appleSubOf("nope")).toBeNull();
    expect(appleSubOf(null)).toBeNull();
  });
});
