// Sign in with Apple (behind FEATURES.appleSignIn) and the Android side of Google sign-in: which buttons show, what a
// failed sheet means, Apple's hidden email and one-time name, the web flow's one redirect, and revoking Apple's token
// when the account is deleted.
import { describe, expect, it } from "bun:test";
import {
  APPLE_WEB_REDIRECT,
  appleCallback,
  appleDeletionStep,
  authRedirectUrls,
  freshAppleCode,
  isPrivateRelayEmail,
  keepNewAccount,
  nameToKeep,
  providerFailure,
  socialButtons,
  socialSignInError,
  socialSignInMessage,
  socialSignInStep,
} from "../src/social-sign-in.ts";
import { appleClientId, appleClientSecretClaims, appleConfigured, appleCredentialFrom, appleRevokeSkip, appleSubFromIdentities, appleSubOf, APPLE_BUNDLE_ID } from "../src/apple-revoke.ts";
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
    expect(socialButtons({ platform: "android", appleFlag: true, ...ids })).toEqual({ providers: ["google", "apple"], appleFlow: "web" });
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
    expect(socialSignInError(err, "google")).toBe("Google sign-in needs Google Play services on this phone. Use your email instead.");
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
    expect(socialSignInMessage("finish-profile", "apple")).toBe("Your Apple account is new to 4Core. Answer a few questions to finish.");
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

describe("Apple on Android: the web flow’s one redirect", () => {
  it("the allow list stays empty while Apple is off, and gains exactly one address when on", () => {
    expect(authRedirectUrls({ appleSignIn: false })).toEqual([]);
    expect(authRedirectUrls({ appleSignIn: true })).toEqual(["fourcore://auth/callback"]);
    expect(APPLE_WEB_REDIRECT).toBe("fourcore://auth/callback");
  });
  it("reads the code or the error, from that address only", () => {
    expect(appleCallback("fourcore://auth/callback?code=abc")).toEqual({ kind: "code", code: "abc" });
    expect(appleCallback("fourcore://auth/callback#error=access_denied&error_description=User+cancelled")).toEqual({ kind: "error", message: "User cancelled" });
    expect(appleCallback("fourcore://auth/callback")).toEqual({ kind: "other" });
    expect(appleCallback("fourcore://auth/callbackx?code=abc")).toEqual({ kind: "other" });
    expect(appleCallback("https://evil.example/auth/callback?code=abc")).toEqual({ kind: "other" });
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
    expect(appleCredentialFrom({ apple: { client: "web", refreshToken: "r" } })).toEqual({ client: "web", refreshToken: "r" });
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
  it("uses the bundle ID for iPhone codes and the Services ID for Android tokens", () => {
    expect(appleClientId("native", { servicesId: "" })).toBe("com.fourcorenutrition.app");
    expect(appleClientId("web", { servicesId: "" })).toBeNull();
    expect(appleClientId("web", { servicesId: "com.fourcorenutrition.signin" })).toBe("com.fourcorenutrition.signin");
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
