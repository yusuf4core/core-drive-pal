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

  test("the auth settings script keeps the redirect allow list empty, Apple on or off", () => {
    // packages/api/tests/email-templates.test.ts also checks the list and that every auth email is code only.
    expect(authConfig).toContain('uri_allow_list: AUTH_REDIRECT_URLS.join(","),');
    expect(authConfig).not.toContain("APPLE_SIGN_IN");
  });

  test("nothing in the app asks Supabase to redirect anywhere", () => {
    for (const file of [lib, account, read("src", "lib", "supabase.ts")]) {
      expect(file).not.toMatch(/redirectTo|emailRedirectTo|signInWithOAuth|exchangeCodeForSession/);
    }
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

  test("VoiceOver hears both buttons as dimmed, and why", () => {
    const apple = buttons.slice(buttons.indexOf('if (appleFlow === "native" && appleNative)'), buttons.indexOf("return pill(\"apple\""));
    // The wrapper is the accessibility element (a plain View's state is ignored), and Apple's own view is hidden.
    expect(apple).toContain("accessible\n");
    expect(apple).toContain('accessibilityRole="button"');
    expect(apple).toContain("accessibilityState={{ disabled: off, busy: busy === \"apple\" }}");
    expect(apple).toContain("accessibilityElementsHidden");
    expect(apple).toContain("{...hint}");
    expect(buttons).toContain("const hint = disabled && disabledHint ? { accessibilityHint: disabledHint } : {};");
    expect(read("src", "components", "onboarding", "steps.tsx")).toContain('disabledHint={tx("screens:onboarding.steps.tickTheFirstBoxTo")}');
  });

  test("the label wraps evenly at the largest text sizes", () => {
    expect(buttons).toContain('maxFontSizeMultiplier={1.6} style={{ color: colours.text, flexShrink: 1, textAlign: "center" }}');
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
  test("Android opens Apple's own page and takes back only its own return, then signs in with the nonce", () => {
    const web = lib.slice(lib.indexOf("async function appleWebTokens("), lib.indexOf("async function credentialFor("));
    expect(web).toContain("WebBrowser.openAuthSessionAsync(url, APPLE_APP_RETURN)");
    expect(web).toContain("const back = appleCallback(res.url, state);");
    expect(web).toContain("hashedNonce: n.hashed");
    // No Supabase call here: nothing can sign in or make an account until the ID token goes with the raw nonce.
    expect(web).not.toMatch(/db\.|signIn|createFourCoreClient/);
    expect(lib).toContain("await signInWithIdToken(db, provider, cred.token, cred.nonce)");
  });
  test("Apple's name, given once, is kept on a new account", () => {
    expect(lib).toContain("const keep = nameToKeep(step, cred.givenName, cred.fullName);");
    expect(lib).toContain("await db.auth.updateUser({ data: keep })");
  });
  test("apple-return is public and only redirects to the app", () => {
    const fn = readFileSync(join(import.meta.dir, "..", "..", "..", "supabase", "functions", "apple-return", "index.ts"), "utf8");
    expect(fn).toContain("Location: appleAppReturn(form)");
    expect(fn).not.toMatch(/console\.|Deno\.env|fetch\(|createClient/);
    expect(readFileSync(join(import.meta.dir, "..", "..", "..", "supabase", "config.jsonc"), "utf8")).toContain('"apple-return": { "verify_jwt": false }');
  });
});

describe("deleting an account", () => {
  const remove = account.slice(account.indexOf("const remove = async () => {"), account.indexOf("const offerDeleteAnyway = () => {"));
  const anyway = account.slice(account.indexOf("const offerDeleteAnyway = () => {"), account.indexOf("const deleteNow = async ("));
  const now = account.slice(account.indexOf("const deleteNow = async ("), account.indexOf("const confirm = () => {"));
  const confirm = account.slice(account.indexOf("const confirm = () => {"), account.indexOf("return (\n"));
  test("says before Apple's sheet why Apple asks", () => {
    expect(confirm).toContain('appleAsksOnDeletion(Boolean(has("apple")))');
    expect(confirm).toContain('t("screens:settings.account.appleConfirmsNext")');
  });
  test("asks Apple first, and a cancel stops and says the account is not deleted", () => {
    expect(remove).toContain("await appleForDeletion(appleSubFromIdentities(linked))");
    expect(remove).toContain("const next = afterAppleForDeletion(apple.kind);");
    expect(remove).toContain('if (next === "stop") {');
    expect(remove).toContain('t("screens:settings.account.notDeletedConfirmWithApple")');
    expect(remove).toContain('await deleteNow(apple.kind === "ready" ? apple.credential : null);');
  });
  test("if Apple fails, the member can delete anyway, without Apple, and is told how to remove the link", () => {
    expect(remove).toContain('if (next === "offer-delete-anyway") {');
    expect(remove).toContain("return offerDeleteAnyway();");
    expect(anyway).toContain('t("screens:settings.account.deleteAnyway")');
    expect(anyway).toContain('style: "destructive"');
    expect(anyway).toContain("void deleteNow(null);");
    expect(anyway).toContain('"screens:settings.account.deleteAnywayIos" : "screens:settings.account.deleteAnywayAndroid"');
    // delete-account deletes with no credential (outcome "missing"), checked on the local stack in test:social-sign-in.
    expect(now).toContain("await deleteMyAccount(db, { apple });");
  });
  test("withdraws Google's grant too", () => {
    expect(now.indexOf("await signOutOfProviders({ revoke: true });")).toBeGreaterThan(now.indexOf("await deleteMyAccount("));
  });
  test("asking Apple again never signs in to Supabase, so it cannot make or link an account", () => {
    const fn = lib.slice(lib.indexOf("export async function appleForDeletion("), lib.indexOf("export async function abandonNewAccount("));
    expect(fn).not.toMatch(/signInWithIdToken|createFourCoreClient|db\.auth|exchangeCodeForSession/);
    expect(fn).toContain("await appleWebTokens(false)");
    expect(fn).toContain("if (!sameAppleId(accountAppleSub, appleSubOf(idToken)))");
  });
});
