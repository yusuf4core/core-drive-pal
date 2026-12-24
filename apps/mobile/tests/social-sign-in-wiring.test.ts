// A new Google (or Apple) account is deleted only if they are under 16 or stop onboarding. When the server refuses the
// profile as under 16 during sign-up (the phone's own check normally stops it first), the account is removed the same
// way the phone-side under-16 path removes it (abandonNewAccount: the delete-account function, then sign out), not
// only signed out. The decision is abandonAfterSignInError in core.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(join(import.meta.dir, "..", "src", "lib", "social-sign-in.ts"), "utf8");
const cont = src.slice(src.indexOf("export async function continueWith("), src.indexOf("export async function finishNewProfile("));
const failed = cont.slice(cont.indexOf("} catch (e) {", cont.indexOf("const release = holdAuth();")));
const abandon = src.slice(src.indexOf("export async function abandonNewAccount("));

describe("Google sign-up refused as under 16 by the server", () => {
  test("the step is known in the catch, so the decision can see it", () => {
    expect(cont).toContain("let step: SocialSignInStep | null = null;");
    expect(cont).toContain("step = socialSignInStep({ hasProfile: await hasProfile(db), hasAnswers: Boolean(opts.answers) });");
    expect(cont).not.toContain("const step = socialSignInStep(");
  });

  test("removes the account through abandonNewAccount, else only signs out on the phone", () => {
    expect(failed).toContain("const exit = abandonAfterSignInError(step, e);");
    expect(failed).toContain("if (exit) await abandonNewAccount(exit);");
    expect(failed).toContain('else await db.auth.signOut({ scope: "local" }).catch(() => undefined);');
    // The member still hears why.
    expect(failed).toContain("socialSignInError(e, provider)");
    // No second deletion path.
    expect(src.match(/deleteMyAccount\(/g)?.length).toBe(1);
  });

  test("abandonNewAccount is the one deletion: delete-account, then sign out, then forget the provider", () => {
    // With Apple's fresh credential from this sign-in, if there is one, so delete-account revokes it.
    const del = abandon.indexOf("await deleteMyAccount(db, { apple: keptAppleCredential() })");
    const out = abandon.indexOf('await db.auth.signOut({ scope: "local" })');
    const provider = abandon.indexOf("await signOutOfProviders({ revoke: true })");
    expect(del).toBeGreaterThan(-1);
    expect(out).toBeGreaterThan(del);
    expect(provider).toBeGreaterThan(out);
  });
});
