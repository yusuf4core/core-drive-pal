// 4Core Plus offers in the app: every card, line or preview that shows Plus is drawn only where usePlusOffer said yes,
// and usePlusOffer asks the one gate in core (plusOfferDecision), which hides everything for under 18s, Plus members,
// with the flag off and during a workout, a GPS session, onboarding, logging or training together. These tests read
// the source, as the analytics and purchases gates do.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { entryKind, PLUS_ENTRY_IDS, PLUS_ENTRY_POINTS, PLUS_NOWHERE_BUSY, plusBusy, plusOfferDecision, type PlusEntry } from "@4core/core/plus-offers";
import { plusWhereOf } from "../src/lib/plus-offer-state";

const root = join(import.meta.dir, "..");
const read = (f: string) => readFileSync(join(root, f), "utf8");
function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}
const sources = files("src").filter((f) => /\.(ts|tsx)$/.test(f) && !f.startsWith("src/app/dev/"));

/** Where each entry point is wired in the app, or why it is not yet. A new entry point fails here until it is listed. */
const WIRED: Record<string, { file: string; card: string } | { waits: string }> = {
  coachLimit: { file: "src/app/coach/index.tsx", card: "CoachPlusCard" },
  previewAdvancedMetrics: { waits: "advanced metrics (90-day and 1-year trends) are not built" },
  previewSessionInsights: { waits: "session insights are not built" },
  previewHistory90: { waits: "the 90-day history view is not built" },
  previewHistory365: { waits: "the 1-year history view is not built" },
  previewMealIdeas: { waits: "Plus meal ideas are not built (the free body-response ideas in Log food stay free)" },
  previewCosmetics: { waits: "cosmetic packs are not built" },
  previewExerciseInsights: { waits: "exercise progress insights are not built (the exercise sheet, item EX6)" },
  profileCard: { file: "src/app/profile.tsx", card: "ProfilePlusCard" },
  recapLast: { file: "src/app/recap/index.tsx", card: "StoryPlusCard" },
  wrappedLast: { file: "src/app/wrapped/index.tsx", card: "StoryPlusCard" },
  // Wired, and held by core until streak freezes are built (the gate answers not-built).
  streakFreeze: { file: "src/app/streak.tsx", card: "StreakPlusCard" },
  paywall: { file: "src/app/plus.tsx", card: "PaywallView" },
  subscription: { file: "src/app/settings/subscription.tsx", card: "SubscriptionView" },
};

describe("every entry point goes through the gate", () => {
  test("every entry point in core is listed here, wired or waiting", () => {
    expect(Object.keys(WIRED).sort()).toEqual(PLUS_ENTRY_POINTS.map((e) => e.id).sort());
  });

  for (const [entry, w] of Object.entries(WIRED)) {
    if (!("file" in w) || entry === "paywall" || entry === "subscription") continue;
    test(`${entry}: ${w.card} shows only when usePlusOffer("${entry}") says so`, () => {
      const src = read(w.file);
      expect(src).toContain(`usePlusOffer("${entry}"`);
      // Every place the card is drawn sits behind `.show ?` of that offer.
      const uses = src.split(`<${w.card}`).length - 1;
      expect(uses).toBeGreaterThan(0);
      const guarded = src.match(new RegExp(`\\.show \\? \\(?\\s*<${w.card}\\b`, "g"))?.length ?? 0;
      expect(guarded).toBe(uses);
    });
  }

  test("the cards are drawn nowhere else in the app", () => {
    for (const card of ["CoachPlusCard", "StoryPlusCard", "StreakPlusCard", "ProfilePlusCard", "PlusFeaturePreview", "PlusOfferCard"]) {
      const users = sources.filter((f) => new RegExp(`<${card}\\b`).test(read(f)));
      const allowed = Object.values(WIRED).flatMap((w) => ("file" in w ? [w.file] : []));
      for (const f of users) expect([...allowed, "src/components/plus/PlusOffers.tsx", "src/components/plus/PlusOffersPreview.tsx"]).toContain(f);
    }
    // The preview file draws them with made-up members, and only a development route reaches it.
    const importers = files("src").filter((f) => /\.(ts|tsx)$/.test(f) && /components\/plus\/PlusOffersPreview/.test(read(f)));
    expect(importers).toEqual(["src/app/dev/plus.tsx"]);
  });

  test("the hook asks core, with the flag, the age, whether they have Plus and where the member is", () => {
    const hook = read("src/lib/plus-offers.ts");
    const state = read("src/lib/plus-offer-state.ts");
    expect(hook).toMatch(/return usePlusOfferFrom\(entry, \{\n\s*flagOn: FEATURES\.plus,/);
    expect(state).toMatch(/const input: PlusOfferInput = \{ flagOn: c\.flagOn, adult: c\.adult, hasPlus, where: c\.where, dismissed: c\.list\.dismissed, today: ukDate\(c\.now\(\)\) \};/);
    expect(state).toMatch(/show: when && ready && plusOfferDecision\(entry, input\)\.show,/);
    // Unknown age is null, never an adult.
    expect(hook).toMatch(/const adult = FEATURES\.plus && profile \? isAdultOn\(profile\.date_of_birth, Date\.now\(\)\) : null;/);
    expect(hook).toMatch(/where: plusWhereOf\(\{ first, liveWorkout: live !== null, gpsSession: gps\.run !== null, inTogether: together\.current !== null \}\),/);
    // Shown only once the saved Not now list has loaded, for this member, and what they are doing is known.
    expect(state).toMatch(/const ready = c\.whereKnown && c\.list\.loaded && c\.list\.uid === c\.uid && c\.uid !== null;/);
  });

  test("busy: a live workout, a GPS session, onboarding, logging, and a training together session the member is in", () => {
    const none = { first: "(tabs)", liveWorkout: false, gpsSession: false, inTogether: false };
    expect(plusBusy(plusWhereOf(none))).toBe(false);
    expect(plusWhereOf({ ...none, inTogether: true }).together).toBe(true);
    expect(plusBusy(plusWhereOf({ ...none, inTogether: true }))).toBe(true);
    expect(plusBusy(plusWhereOf({ ...none, first: "together" }))).toBe(true);
    expect(plusBusy(plusWhereOf({ ...none, liveWorkout: true }))).toBe(true);
    expect(plusBusy(plusWhereOf({ ...none, gpsSession: true }))).toBe(true);
    expect(plusBusy(plusWhereOf({ ...none, first: "(onboarding)" }))).toBe(true);
    expect(plusBusy(plusWhereOf({ ...none, first: "(auth)" }))).toBe(true);
    // The session they are in, from the together query (an invite alone is not `current`).
    expect(read("src/lib/plus-offers.ts")).toMatch(/const together = useMyTogether\(FEATURES\.plus\);/);
    expect(read("src/data/together.ts")).toMatch(/current: /);
  });

  test("whether they have Plus is unknown (nothing offered) until the server row and the store have both answered", () => {
    const hook = read("src/lib/plus-offers.ts");
    const state = read("src/lib/plus-offer-state.ts");
    // Never `standing.kind === "free"` alone: the standing reads free while it loads, on an error and offline.
    expect(state).toMatch(/const hasPlus = plusKnown\(\{ \.\.\.c\.answers, kind: c\.kind \}\);/);
    expect(hook).toMatch(/kind: standing\?\.kind \?\? null,\n\s*answers: known,/);
    expect(hook + state).not.toMatch(/kind === "free"|kind !== "plus"/);
    // The store's reply goes through as it came: answered (with Plus or none) or unreachable, nothing while asked.
    const data = read("src/data/plus.ts");
    expect(data).toMatch(/const known: PlusAnswers = \{ row: row\.status, store: store\.status, storeReply: store\.data \? store\.data\.reply : null \};/);
    const purchases = read("src/lib/purchases.ts");
    const storePlus = purchases.slice(purchases.indexOf("export async function storePlus"), purchases.indexOf("const isOffline"));
    // A member with no Plus is an answer; only what could not be asked is unreachable.
    expect(storePlus).toMatch(/return answered\(fromEntitlement\(await s\.getCustomerInfo\(\)\)\);/);
    expect(storePlus).toMatch(/if \(!s \|\| login\.member === null\) return UNREACHABLE;/);
    expect(storePlus).toMatch(/\} catch \{\n\s*return UNREACHABLE;/);
    expect(storePlus).toMatch(/if \(!FEATURES\.plus\) return UNREACHABLE;/);
    // The pretend store gives both: no Plus ("1", "expired") answers, "offline" and "unavailable" cannot be asked.
    expect(storePlus).toMatch(/if \(fake === "unavailable" \|\| fake === "offline"\) return UNREACHABLE;/);
    expect(storePlus).toMatch(/return answered\(null\);\n\s*\}/);
    expect(storePlus).not.toMatch(/return null/);
  });

  test("showing records nothing and counts nothing (no daily or weekly limit); the UK date is that of the moment", () => {
    const hook = read("src/lib/plus-offers.ts");
    const state = read("src/lib/plus-offer-state.ts");
    // Only Not now saves; nothing runs when a card is shown.
    expect(state.match(/c\.save\(/g)?.length).toBe(1);
    expect(state).not.toMatch(/useEffect|decideAndRecord|holdsTodaysPrompt/);
    expect(hook).toMatch(/latest: \(\) => notNowList\(\)\.dismissed,/);
    // No date frozen when the screen opened.
    expect(hook + state).not.toMatch(/useState\(\(\) => ukDate/);
    expect(hook).toMatch(/now: Date\.now,/);
  });

  test("the Not now list leaves the phone on sign-out", () => {
    expect(read("src/lib/sign-out.ts")).toMatch(/await forgetPlusPrompts\(/);
  });
});

/**
 * Every place in the app that shows the Plus mark, opens the paywall or uses an offer's words. A file that does any of
 * these must be on one of the lists below: an entry point (wired through usePlusOffer, and covered by the gate's
 * under 18, flag off, has Plus and busy checks here and in core), or exempt with its reason. A new entry point added
 * anywhere else fails here.
 */
const ENTRY_FILES: Record<string, PlusEntry> = {
  "src/app/coach/index.tsx": "coachLimit",
  "src/app/profile.tsx": "profileCard",
  "src/app/recap/index.tsx": "recapLast",
  "src/app/wrapped/index.tsx": "wrappedLast",
  "src/app/streak.tsx": "streakFreeze",
};
const EXEMPT: Record<string, string> = {
  "src/app/plus.tsx": "the paywall itself (flag, adult and busy checks of its own)",
  "src/app/settings/subscription.tsx": "Profile > Subscription, asked for by the member (flag and adult checks of its own)",
  "src/components/plus/PaywallView.tsx": "the paywall's drawing, from props",
  "src/components/plus/SubscriptionView.tsx": "Subscription's drawing, from props",
  "src/components/plus/PlusMark.tsx": "the mark itself",
  "src/components/plus/mark.ts": "the mark's options",
  "src/components/plus/PlusOfferCard.tsx": "the cards' drawing, from props",
  "src/components/plus/PlusOffers.tsx": "the cards with their words; drawn only by the entry files",
  "src/components/plus/PlusOffersPreview.tsx": "development preview, made-up state",
  "src/components/plus/Under18PreviewNote.tsx": "development preview only: the under 18 page says it is empty on purpose",
  "src/app/dev/plus.tsx": "development route",
  "src/app/settings/help.tsx": "the Manage or cancel 4Core Plus row, only for a member who has Plus (usePlusManage)",
  "src/components/plus/PlusManage.tsx": "Manage or cancel for a member who has Plus: never an offer",
  "src/components/plus/PlusDeleteNoteView.tsx": "the Delete account note for a member who has Plus: never an offer",
  "src/lib/plus-offer-state.ts": "the offers' decision, from core (no words of its own)",
};
const PLUS_USE = [
  /<PlusMark\b/,
  /\bopenPaywall\(|\bopenPreviewPaywall\(/,
  /["'`]\/plus["'`?]|pathname: ["']\/plus["']/,
  /fourcore:\/\/plus\b/,
  /["'`]plus:[a-zA-Z]/,
  /from "@\/components\/plus\/(PlusOffers|PlusOfferCard|PlusMark|PaywallView)"/,
];

describe("no entry point outside the list", () => {
  const all = files("src").filter((f) => /\.(ts|tsx)$/.test(f));
  test("every file that shows the mark, opens the paywall or uses offer words is an entry point or exempt", () => {
    const users = all.filter((f) => PLUS_USE.some((re) => re.test(read(f))));
    for (const f of users) expect({ file: f, listed: f in ENTRY_FILES || f in EXEMPT }).toEqual({ file: f, listed: true });
    // The lists hold no stale names.
    for (const f of [...Object.keys(ENTRY_FILES), ...Object.keys(EXEMPT)]) expect(all).toContain(f);
  });
  for (const [file, entry] of Object.entries(ENTRY_FILES)) {
    test(`${file} goes through usePlusOffer("${entry}"), which the gate covers`, () => {
      expect(read(file)).toContain(`usePlusOffer("${entry}"`);
      expect(PLUS_ENTRY_IDS).toContain(entry);
      const base = { flagOn: true, adult: true, hasPlus: false as boolean | null, where: PLUS_NOWHERE_BUSY, dismissed: [], today: "2027-01-10", isBuilt: () => true };
      expect(plusOfferDecision(entry, { ...base, adult: false }).show).toBe(false);
      expect(plusOfferDecision(entry, { ...base, flagOn: false }).show).toBe(false);
      if (entryKind(entry) !== "screen") {
        expect(plusOfferDecision(entry, { ...base, hasPlus: true }).show).toBe(false);
        expect(plusOfferDecision(entry, { ...base, hasPlus: null }).show).toBe(false);
        for (const busy of ["workout", "gps", "onboarding", "logging", "together"] as const) expect(plusOfferDecision(entry, { ...base, where: { ...PLUS_NOWHERE_BUSY, [busy]: true } }).show).toBe(false);
      }
    });
  }
});

describe("the paywall route", () => {
  test("goes back while a workout, GPS or training together session is on, and exists only after onboarding", () => {
    const screen = read("src/app/plus.tsx");
    expect(screen).toMatch(/const busy = plusBusy\(where\);/);
    expect(screen).toMatch(/if \(FEATURES\.plus && busy\) \{\n\s*if \(router\.canGoBack\(\)\) router\.back\(\);/);
    expect(screen).toMatch(/if \(adult !== true \|\| busy \|\| !known\) return <AgeUnknown \/>;/);
    const layout = read("src/app/_layout.tsx");
    const home = layout.slice(layout.indexOf('<Stack.Protected guard={step === "home"}>'));
    expect(home.slice(0, home.indexOf("</Stack.Protected>"))).toContain('<Stack.Screen name="plus"');
  });
});

describe("Not now is as easy as See Plus", () => {
  test("the card draws both from one set of props: same control, size and weight", () => {
    const card = read("src/components/plus/PlusOfferCard.tsx");
    const body = card.slice(card.indexOf("export function PlusOfferCard"), card.indexOf("export function ProfilePlusCard"));
    expect(body.match(/<Button /g)?.length).toBe(2);
    expect(body).toMatch(/<Button label=\{seePlus\} onPress=\{onSeePlus\} \{\.\.\.ACTION\} \/>/);
    expect(body).toMatch(/<Button label=\{notNow\} onPress=\{onNotNow\} \{\.\.\.ACTION\} \/>/);
    // Stacked full width, See Plus first, at the same text size as ListGroup; an edge from the theme in light and dark.
    expect(card).toMatch(/export const STACK_AT_FONT_SCALE = 1\.35;/);
    expect(card).toMatch(/const edge: ViewStyle = \{ borderWidth: 1, borderColor: c\.textMuted \};/);
    expect(card).toMatch(/minHeight: 44/);
  });
  test("Not now closes that card, in that place, for the day, with one tap", () => {
    expect(read("src/lib/plus-offer-state.ts")).toMatch(/notNow: \(\) => \{\n\s*if \(c\.uid\) c\.save\(dismissPlusPrompt\(c\.latest\(\), entry, ukDate\(c\.now\(\)\)\)\);/);
  });
  test("the recap and Wrapped mention is quiet, first in the footer, so Share and Done keep their places", () => {
    expect(read("src/components/plus/PlusOffers.tsx")).toMatch(/<PlusOfferCard quiet /);
    // At the largest text it stays small: both buttons' labels capped alike, side by side, and no mark beside the line.
    const card = read("src/components/plus/PlusOfferCard.tsx");
    expect(card).toMatch(/export const QUIET_MAX_FONT_SCALE = 1\.5;/);
    expect(card).toMatch(/const scale = quiet \? \{ maxFontSizeMultiplier: QUIET_MAX_FONT_SCALE \} : \{\};/);
    expect(card).toMatch(/action: \{ variant: "secondary", style, \.\.\.scale \} as const/);
    expect(card).toMatch(/const stacked = !quiet && fontScale >= STACK_AT_FONT_SCALE;/);
    expect(card).toMatch(/\{quiet \? null : mark\}/);
    expect(read("src/ui/Button.tsx")).toMatch(/<Text variant="bodyStrong" align="center" maxFontSizeMultiplier=\{maxFontSizeMultiplier\}/);
    const viewer = read("src/components/recap/StoryViewer.tsx");
    expect(viewer.indexOf("{lastCard && offer ? offer : null}")).toBeLessThan(viewer.indexOf("{footer.share ? ("));
  });
});

describe("no fake urgency or countdowns", () => {
  test("no Plus screen or card runs a timer, or draws a countdown", () => {
    for (const f of ["src/app/plus.tsx", "src/components/plus/PaywallView.tsx", "src/components/plus/PlanOption.tsx", "src/components/plus/PlusOfferCard.tsx", "src/components/plus/PlusOffers.tsx", "src/lib/plus-offer-state.ts", "src/lib/plus-offers.ts"]) {
      // The code, not its comments (which may say there is none).
      const code = read(f).replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
      expect({ f, timer: /setInterval|setTimeout|useCountdown|countdown|requestAnimationFrame/i.test(code) }).toEqual({ f, timer: false });
    }
  });
});

describe("the paywall's plans", () => {
  test("yearly first and chosen as it opens, by core's rule; monthly one tap away; a screen reader hears which is selected", () => {
    const screen = read("src/app/plus.tsx");
    expect(screen).toMatch(/const selected = chosenPlan\(picked, prices\);/);
    expect(screen).toMatch(/onSelect=\{\(p\) => \{\n\s*setPicked\(p\);/);
    const view = read("src/components/plus/PaywallView.tsx");
    expect(view).toMatch(/\{PAYWALL_PLAN_ORDER\.map\(\(period\) =>/);
    expect(view).not.toMatch(/\["monthly", "annual"\] as const\)\.map/);
    expect(read("src/components/plus/PlanOption.tsx")).toMatch(/\{\.\.\.radioRole\(selected, \{ disabled \}\)\}/);
    expect(view).toMatch(/onPress=\{\(\) => p\.onSelect\(period\)\}/);
    // The development preview uses the same rule, so its screenshots are what members see.
    expect(read("src/app/dev/plus.tsx")).toMatch(/selected=\{chosenPlan\(p\.picked \?\? null, prices\)\}/);
    // Its one-plan views pick nothing themselves: the rule chooses the only plan, as the screen does.
    expect(read("src/app/dev/plus.tsx")).toMatch(/"month-only": \{ state: "ready", monthOnly: true \},/);
    expect(read("src/app/dev/plus.tsx")).toMatch(/"year-only": \{ state: "ready", yearOnly: true \},/);
  });
});

describe("the coach limit", () => {
  test("the card sits under the coach's line, only for a free adult at the free limit", () => {
    const coach = read("src/app/coach/index.tsx");
    expect(coach).toMatch(/usePlusOffer\("coachLimit", capped && \(status\.data\?\.cap \?\? FREE_AI_USES_A_DAY\) <= FREE_AI_USES_A_DAY\)/);
    expect(coach).toMatch(/offer=\{plus\.show \? <CoachPlusCard onNotNow=\{plus\.notNow\} \/> : null\}/);
    // Inside the conversation, as its last items: they scroll with it at every text size.
    expect(coach).toMatch(/ListFooterComponent=\{capped && resetsAt \? <CapNote /);
    // The coach's own words are still the same for everyone and never name Plus.
    const note = read("src/components/coach/CapNote.tsx");
    expect(note).toMatch(/capReachedText\(time, cap\)/);
    expect(note).not.toMatch(/plus:/);
  });
});
