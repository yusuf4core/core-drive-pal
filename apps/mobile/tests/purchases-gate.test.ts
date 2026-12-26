// 4Core Plus stays behind its flag. The store SDK (react-native-purchases) lives only in src/lib/purchases.ts, which
// does nothing while FEATURES.plus is false, never for an under 18, and never without the native module. With the
// flag off, the app shows and does exactly what it did before Plus. These tests read the source, as the analytics gate
// does, so they hold without a native build.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const GATE = "src/lib/purchases.ts";
const read = (f: string) => readFileSync(join(root, f), "utf8");

function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}
const sources = files("src").filter((f) => /\.(ts|tsx)$/.test(f));

describe("the store only behind the gate", () => {
  test("no other file imports react-native-purchases", () => {
    expect(sources.filter((f) => f !== GATE && /react-native-purchases/.test(read(f)))).toEqual([]);
  });
  test("the gate loads the SDK lazily, only with the flag on, a key and the native module", () => {
    const gate = read(GATE);
    // No top-level import: a type-only reference is fine, a value import would load the SDK with the flag off.
    expect(gate).not.toMatch(/^import [^\n]*from ["']react-native-purchases["']/m);
    expect(gate).toMatch(/if \(!FEATURES\.plus \|\| fake \|\| !apiKey\) return null;/);
    expect(gate).toMatch(/if \(!NativeModules\["RNPurchases"\]\) return null;/);
    expect(gate.indexOf('NativeModules["RNPurchases"]')).toBeLessThan(gate.indexOf('require("react-native-purchases")'));
  });
  test("never set up or logged in for an under 18", () => {
    const gate = read(GATE);
    const start = gate.slice(gate.indexOf("export async function startPurchases"));
    expect(start.indexOf("mayUseStore(age)")).toBeGreaterThan(-1);
    expect(start.indexOf("mayUseStore(age)")).toBeLessThan(start.indexOf("configure("));
  });
  test("the app user id is the Supabase user id, logged out on sign-out", () => {
    expect(read(GATE)).toMatch(/configure\(\{ apiKey, appUserID: userId \}\)/);
    expect(read("src/lib/sign-out.ts")).toMatch(/await stopPurchases\(\);/);
    expect(read("src/app/_layout.tsx")).toMatch(/usePurchasesSync\(\);/);
  });
  test("the fake is for development builds only", () => {
    expect(read("src/lib/env.ts")).toMatch(/fakePlus: __DEV__ \? \(process\.env\.EXPO_PUBLIC_FAKE_PLUS \?\? ""\) : ""/);
  });
  test("only public SDK keys in the app config, never a secret key", () => {
    const config = read("app.config.ts") + read(".env.example");
    expect(config).toMatch(/EXPO_PUBLIC_REVENUECAT_ANDROID_KEY/);
    expect(config).toMatch(/EXPO_PUBLIC_REVENUECAT_IOS_KEY/);
    expect(config).not.toMatch(/REVENUECAT_SECRET|sk_[A-Za-z0-9]{10,}/);
    for (const key of config.match(/\b(goog|appl)_[A-Za-z0-9]+/g) ?? []) expect(key).toMatch(/^(goog|appl)_/);
  });
});

describe("with Plus off, the app is as it was", () => {
  test("the flag is off", () => {
    expect(read("src/lib/features.ts")).toMatch(/^\s*plus: false,$/m);
  });
  test("every Plus screen and call checks the flag first", () => {
    const gate = read(GATE);
    for (const fn of ["purchasesAvailable", "storePlus", "plusOffer", "buyPlus", "restorePurchases"]) {
      const body = gate.slice(gate.indexOf(`export async function ${fn}`) >= 0 ? gate.indexOf(`export async function ${fn}`) : gate.indexOf(`export function ${fn}`));
      expect(body.slice(0, 200)).toMatch(/if \(!FEATURES\.plus\) return/);
    }
    expect(read("src/app/plus.tsx")).toMatch(/if \(!FEATURES\.plus \|\| adult === false\) return <Redirect/);
    expect(read("src/data/plus.ts")).toMatch(/if \(!FEATURES\.plus\) return;/);
  });
  test("restore finds nothing, as before", () => {
    expect(read(GATE)).toMatch(/export async function restorePurchases\(\): Promise<RestoreResult> \{\n  if \(!FEATURES\.plus\) return "nothing";/);
  });
  test("Subscription keeps exactly what main showed", () => {
    const screen = read("src/app/settings/subscription.tsx");
    expect(screen).toMatch(/\{FEATURES\.plus \? <WithPlus \/> : <BeforePlus \/>\}/);
    const before = screen.slice(screen.indexOf("function BeforePlus"));
    for (const key of ["subscription.n4core\"", "subscription.free\"", "subscription.n4corePlus\"", "subscription.comingSoon\"", "subscription.restorePurchases\"", "subscription.manageSubscriptions\"", "subscription.billedThroughAppStore\"", "subscription.billedThroughGooglePlay\""]) {
      expect(before).toContain(key);
    }
    expect(before).not.toContain("plus:");
  });
  test("the Profile row still says 4Core Plus", () => {
    expect(read("src/app/profile.tsx")).toMatch(/const plusWords = !FEATURES\.plus \|\|/);
  });
  test("Help and Delete account show nothing about Plus with the flag off, or to an under 18", () => {
    const data = read("src/data/plus.ts");
    // With the flag off, or before the profile loads, there is no standing at all; under 18 is always "youth".
    expect(data).toMatch(/if \(!FEATURES\.plus \|\| adult === null\) return null;\n\s*if \(!adult\) return \{ kind: "youth" \};/);
    expect(data).toMatch(/const standing = standingOf\(\);/);
    // The hook hands that standing back as it is: never defaulted (a null must stay null for Help and Delete account).
    const start = data.indexOf("export function usePlusStanding");
    const hook = data.slice(data.indexOf("{\n", start), data.indexOf("function standingOf"));
    expect(hook).toMatch(/\n {2}return \{ known, standing, refresh \};\n/);
    expect(hook.match(/\breturn\b/g)?.length).toBe(1);
    expect(hook).not.toMatch(/standing \?\?|standing: /);
    const manage = read("src/components/plus/PlusManage.tsx");
    expect(manage).toMatch(/if \(!standing \|\| standing\.kind === "youth"\) return null;/);
    expect(manage).toMatch(/if \(standing\?\.kind !== "plus"\) return null;/);
    expect(read("src/app/settings/help.tsx")).toMatch(/\{plus \? <ListRow/);
    expect(read("src/app/settings/account.tsx")).toMatch(/<PlusDeleteNote \/>/);
  });
  test("an under 18 never reaches the store, a price or a purchase record", () => {
    // The paywall redirects them; the store is never set up for them; the server refuses their record.
    expect(read("src/app/plus.tsx")).toMatch(/adult === false\) return <Redirect/);
    expect(read(GATE)).toMatch(/if \(!mayUseStore\(age\)\) \{\n\s*await stopPurchases\(\);/);
    const migration = readFileSync(join(root, "../../supabase/migrations/20270115091000_plus_records.sql"), "utf8");
    expect(migration).toMatch(/raise exception 'not offered'/);
  });
  test("until the member is known to be an adult, nothing of Plus renders on the paywall", () => {
    const screen = read("src/app/plus.tsx");
    // adult === null (profile loading, or offline with none) shows a spinner with no words, never the paywall.
    expect(screen).toMatch(/if \(adult !== true \|\| busy \|\| !known\) return <AgeUnknown \/>;\n\s*return <Paywall \/>;/);
    const unknown = screen.slice(screen.indexOf("function AgeUnknown"), screen.indexOf("function Paywall"));
    expect(unknown).toMatch(/<ActivityIndicator/);
    expect(unknown).not.toMatch(/t\(|<Text|PaywallView|Plus/);
    // The paywall component is only rendered from one place, after that check.
    expect(screen.match(/<Paywall\b/g)?.length).toBe(1);
    expect(screen.match(/<PaywallView\b/g)?.length).toBe(1);
    // Every other Plus surface: Subscription shows a spinner with no standing; Profile drops “4Core Plus” with no
    // known birthday; Help and Delete account read the same null standing.
    expect(read("src/app/settings/subscription.tsx")).toMatch(/if \(!standing\) return <ActivityIndicator/);
    expect(read("src/app/profile.tsx")).toMatch(/const plusWords = !FEATURES\.plus \|\| isAdultOn\(profileQuery\.data\?\.date_of_birth, Date\.now\(\)\);/);
  });
  test("an unknown age (no profile yet, or no birthday) is never treated as an adult", () => {
    // Each default pinned, not just the line after it: changing any `: null` to `: true`, or `return null` to a
    // number, fails here. isAdultOn itself is false for a missing birthday (core tests).
    expect(read("src/app/plus.tsx")).toMatch(/const adult = profile \? isAdultOn\(profile\.date_of_birth, Date\.now\(\)\) : null;/);
    const data = read("src/data/plus.ts");
    expect(data).toMatch(/const adult = profile \? isAdultOn\(profile\.date_of_birth, Date\.now\(\)\) : null;/);
    expect(data).toMatch(/const on = FEATURES\.plus && uid !== null && adult === true;/);
    expect(data).toMatch(/function useStoreAge\(\): number \| null \{\n\s*const profile = useProfile\(\)\.data;\n\s*if \(!profile\) return null;/);
    expect(data).toMatch(/if \(age === null\) return;/);
    // The store is only started for an age it may use (18+, never NaN or null).
    expect(read(GATE)).toMatch(/if \(!mayUseStore\(age\)\) \{/);
  });
  test("the key information is always drawn before the Subscribe button", () => {
    const view = read("src/components/plus/PaywallView.tsx");
    const body = view.slice(view.indexOf("export function PaywallView"));
    // Rendered, never swapped for null, wherever plans are shown (every state where Subscribe can be pressed).
    expect(body).toMatch(/\{showPlans && !loading \? <KeyInformation store=\{p\.store\} prices=\{p\.prices\} \/> : null\}\n\s*\{actions\}/);
    expect(body.indexOf("<KeyInformation")).toBeLessThan(body.indexOf("{actions}"));
    expect(body.indexOf("radiogroup")).toBeLessThan(body.indexOf("<KeyInformation"));
    // Subscribe is pressable only with a chosen plan, which exists only once prices are in (so is the key information).
    expect(body).toMatch(/disabled=\{!chosen \|\| loading\}/);
    expect(body).toMatch(/const chosen = p\.selected \? planLines\(p\.selected, p\.prices\) : null;/);
    // The actions are never in a pinned footer.
    expect(body).toMatch(/<SheetScreen title=\{copy\.title\}>/);
    const key = view.slice(view.indexOf("function KeyInformation"), view.indexOf("export function PaywallView"));
    expect(key).toMatch(/if \(!k\) return null;/);
    expect(key).toMatch(/k\.paying\.firstPayment/);
  });
  test("the store's age check uses the UK date, as every other Plus check", () => {
    const data = read("src/data/plus.ts");
    expect(data).toMatch(/return isAdultOn\(profile\.date_of_birth, Date\.now\(\)\) \? 18 : 0;/);
    expect(data).not.toMatch(/ageOn\(/);
  });
  test("if the record can't be saved, nothing is bought", () => {
    const screen = read("src/app/plus.tsx");
    const subscribe = screen.slice(screen.indexOf("const subscribe = async"), screen.indexOf("const restore = async"));
    // The record comes first, its failure returns before buyPlus, and says nothing was charged (notSaved).
    expect(subscribe.indexOf("await recordPlusPurchase(")).toBeGreaterThan(-1);
    expect(subscribe.indexOf("await recordPlusPurchase(")).toBeLessThan(subscribe.indexOf("await buyPlus("));
    expect(subscribe).toMatch(/\} catch \{\n(\s*\/\/[^\n]*\n)?\s*setBuying\(false\);\n\s*setOutcome\("notSaved"\);\n\s*return;\n\s*\}/);
  });
  test("an under 18 sees no rows on Subscription: no Restore, no Plus, no store", () => {
    const view = read("src/components/plus/SubscriptionView.tsx");
    expect(view).toMatch(/const youth = standing\.kind === "youth";/);
    // Every row group is behind the youth check; the refund route is null for them in core.
    expect(view).toMatch(/\{youth \? null : \(\n\s*<ListGroup>/);
    expect(view.match(/<ListGroup>/g)?.length).toBe(2);
    expect(view).toMatch(/\{s\.refund \? \(/);
  });
  test("one member's Plus never shows for the next on the same phone", () => {
    const gate = read(GATE);
    // Configured once per launch, then logIn for each later member (storeLoginStep in core), logOut on sign-out.
    expect(gate).toMatch(/const step = storeLoginStep\(login, userId, true\);/);
    expect(gate).toMatch(/if \(step === "configure"\) s\.configure\(\{ apiKey, appUserID: userId \}\);\n\s*else if \(step === "logIn"\) await s\.logIn\(userId\);/);
    expect(gate.match(/\.configure\(/g)?.length).toBe(1);
    // The phone's Plus queries are keyed by member.
    expect(read("src/data/plus.ts")).toMatch(/row: \(uid: string\) => \["plus-row", uid\]/);
    expect(read("src/data/plus.ts")).toMatch(/store: \(uid: string\) => \["plus-store", uid\]/);
  });
  test("react-native-purchases is pinned exactly (which major: tests/purchases-pin.test.ts)", () => {
    const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string> };
    expect(pkg.dependencies["react-native-purchases"]).toMatch(/^\d+\.\d+\.\d+$/);
  });
  test("the pretend store never writes a purchase record", () => {
    expect(read("src/app/plus.tsx")).toMatch(/if \(!fakeStore\) \{\n\s*const shown/);
  });
  test("nothing links to the paywall except Subscription and the gated offers (tests/plus-offers.test.ts)", () => {
    const links = sources.filter((f) => /["'`]\/plus["'`?]/.test(read(f)));
    expect(links.sort()).toEqual(["src/app/settings/subscription.tsx", "src/components/plus/PlusOffers.tsx"]);
  });
});
