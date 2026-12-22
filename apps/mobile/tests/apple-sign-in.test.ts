// Sign in with Apple is built and switched off until the Apple developer account exists. These fail if it is switched
// on by accident (the feature flag, the native capability, or the redirect allow list), and check the wiring of the
// buttons, the cancel and error paths, and account deletion. The rules themselves are tested in core.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FEATURES } from "../src/lib/features";
import appConfig from "../app.config";

const read = (...p: string[]) => readFileSync(join(import.meta.dir, "..", ...p), "utf8");
const lib = read("src", "lib", "social-sign-in.ts");
const buttons = read("src", "components", "SocialSignIn.tsx");
const account = read("src", "app", "settings", "account.tsx");
const authConfig = readFileSync(join(import.meta.dir, "..", "..", "..", "packages", "api", "scripts", "auth-config.ts"), "utf8");

function config(env: Record<string, string | undefined>) {
  const saved = process.env["APPLE_SIGN_IN"];
  if (env["APPLE_SIGN_IN"] === undefined) delete process.env["APPLE_SIGN_IN"];
  else process.env["APPLE_SIGN_IN"] = env["APPLE_SIGN_IN"];
  try {
    return appConfig({ config: {} } as Parameters<typeof appConfig>[0]);
  } finally {
    if (saved === undefined) delete process.env["APPLE_SIGN_IN"];
    else process.env["APPLE_SIGN_IN"] = saved;
  }
}

describe("Sign in with Apple stays off until the owner switches it on", () => {
  test("the feature flag is off", () => {
    // Turn on only once the Apple account is approved and every step in WAITING_FOR_YUSUF.md is done.
    expect(FEATURES.appleSignIn).toBe(false);
  });

  test("the native capability is off without APPLE_SIGN_IN=1, so the build is the same as before", () => {
    expect(config({}).ios?.usesAppleSignIn).toBe(false);
    expect(config({ APPLE_SIGN_IN: "" }).ios?.usesAppleSignIn).toBe(false);
    expect(config({ APPLE_SIGN_IN: "1" }).ios?.usesAppleSignIn).toBe(true);
    // Apple on Android needs no native change: it returns on the app's own fourcore scheme.
    expect(config({}).scheme).toBe("fourcore");
    expect(JSON.stringify(config({}).android)).toBe(JSON.stringify(config({ APPLE_SIGN_IN: "1" }).android));
  });

  test("the auth settings script allows the one Apple redirect only with APPLE_SIGN_IN=1", () => {
    expect(authConfig).toContain('authRedirectUrls({ appleSignIn: process.env["APPLE_SIGN_IN"] === "1" })');
    expect(authConfig).toContain("uri_allow_list: APP_REDIRECT_URLS.join(\",\")");
  });
});

describe("the buttons", () => {
  test("come from core, in core's order, and hide when there are none", () => {
    expect(lib).toContain("socialButtons({ platform, appleFlag: FEATURES.appleSignIn,");
    expect(buttons).toContain("if (providers.length === 0) return null;");
    expect(buttons).toContain("{providers.map(button)}");
  });

  test("Apple's own button on iPhone, only when the build has it, else the drawn one", () => {
    expect(buttons).toContain('requireOptionalNativeModule("ExpoAppleAuthentication") !== null');
    expect(buttons).toContain('if (appleFlow === "native" && appleNative)');
    expect(buttons).toContain("AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK");
    // The same height as Google's.
    expect(buttons).toContain("style={{ height: BUTTON_HEIGHT }}");
    expect(buttons).toContain("minHeight: BUTTON_HEIGHT");
  });

  test("one tap at a time, and nothing while disabled", () => {
    expect(buttons).toContain("const off = disabled || busy !== null;");
    expect(buttons).toContain("if (off) return;");
    expect(buttons).toContain('pointerEvents={off ? "none" : "auto"}');
  });
});

describe("cancel and error paths", () => {
  const getting = lib.slice(lib.indexOf("export async function continueWith("), lib.indexOf("const release = holdAuth();"));
  test("closing the sheet is not an error; anything else is said in plain words", () => {
    expect(getting).toContain('if (wasCancelled(provider, e)) return { kind: "cancelled" };');
    expect(getting).toContain('if (!cred) return { kind: "cancelled" };');
    expect(getting).toContain('return { kind: "error", message: socialSignInError(e, provider) };');
    expect(lib).toContain('return providerFailure(provider, errorCode(e)) === "cancelled";');
  });
  test("Android's web flow returns only to the one redirect, with PKCE", () => {
    expect(lib).toContain("WebBrowser.openAuthSessionAsync(url, APPLE_WEB_REDIRECT)");
    expect(lib).toContain("const back = appleCallback(res.url);");
    expect(read("src", "lib", "supabase.ts")).toContain('flowType: "pkce"');
  });
  test("Apple's name, given once, is kept on a new account", () => {
    expect(lib).toContain("const keep = nameToKeep(step, givenName, fullName);");
    expect(lib).toContain("await db.auth.updateUser({ data: keep })");
  });
});

describe("deleting an account", () => {
  const remove = account.slice(account.indexOf("const remove = async () => {"), account.indexOf("const confirm = () => {"));
  test("asks Apple first, stops if they cancel, and sends the credential to delete-account", () => {
    const ask = remove.indexOf("await appleForDeletion(");
    const del = remove.indexOf("await deleteMyAccount(db, { apple:");
    expect(ask).toBeGreaterThan(-1);
    expect(del).toBeGreaterThan(ask);
    expect(remove).toContain('if (apple.kind === "cancelled" || apple.kind === "error") {');
  });
  test("withdraws Google's grant too", () => {
    expect(remove.indexOf("await signOutOfProviders({ revoke: true });")).toBeGreaterThan(remove.indexOf("await deleteMyAccount("));
  });
  test("re-asking Apple on Android never touches the phone's own session", () => {
    const fn = lib.slice(lib.indexOf("export async function appleForDeletion("), lib.indexOf("export async function abandonNewAccount("));
    expect(fn).toContain("const side = createFourCoreClient(");
    expect(fn).toContain("await appleWebCode(side)");
    expect(fn).toContain("finishAppleWebSignIn(side, code)");
    expect(fn).not.toContain("finishAppleWebSignIn(db");
  });
});
