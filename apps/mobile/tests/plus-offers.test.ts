// 4Core Plus offers in the app: every card, line or preview that shows Plus is drawn only where usePlusOffer said yes,
// and usePlusOffer asks the one gate in core (plusOfferDecision), which hides everything for under 18s, Plus members,
// with the flag off and during a workout, a GPS session, onboarding, logging or training together. These tests read
// the source, as the analytics and purchases gates do.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { entryKind, PLUS_ENTRY_IDS, PLUS_ENTRY_POINTS, PLUS_NOWHERE_BUSY, plusOfferDecision, type PlusEntry } from "@4core/core/plus-offers";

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
    expect(hook).toMatch(/const input = \(history: PromptRecord\[\]\): PlusOfferInput => \(\{ flagOn: FEATURES\.plus, adult, hasPlus, where, history, today: ukDate\(Date\.now\(\)\) \}\);/);
    expect(hook).toMatch(/plusOfferDecision\(entry, now\)/);
    // Unknown age is null, never an adult.
    expect(hook).toMatch(/const adult = FEATURES\.plus && profile \? isAdultOn\(profile\.date_of_birth, Date\.now\(\)\) : null;/);
    for (const busy of ["workout: live !== null", "gps: gps.run !== null", "onboarding:", "logging: isLoggingRoute(first)", "together:"]) expect(hook).toContain(busy);
    // Shown only once the saved history has loaded, for this member, and what they are doing is known.
    expect(hook).toMatch(/const ready = whereKnown && store\.loaded && store\.uid === uid && uid !== null;/);
  });

  test("whether they have Plus is unknown (nothing offered) until the server row and the store have both answered", () => {
    const hook = read("src/lib/plus-offers.ts");
    // Never `standing.kind === "free"` alone: the standing reads free while it loads, on an error and offline.
    expect(hook).toMatch(/const hasPlus = plusKnown\(\{ \.\.\.known, kind: standing\?\.kind \?\? null \}\);/);
    expect(hook).not.toMatch(/kind === "free"|kind !== "plus"/);
    const data = read("src/data/plus.ts");
    expect(data).toMatch(/const known: PlusAnswers = \{ row: row\.status, store: store\.status, storeAnswered: store\.data !== null && store\.data !== undefined \};/);
  });

  test("an unrequested entry is decided and recorded in one step, with the UK date of that moment, and drawn only once it holds the day", () => {
    const hook = read("src/lib/plus-offers.ts");
    expect(hook).toMatch(/const r = decideAndRecord\(entry, input\(current\.history\)\);\n\s*if \(r\.show\) save\(uid, r\.history\);/);
    expect(hook).toMatch(/const holds = unrequested && ready && when && holdsTodaysPrompt\(entry, now\);/);
    expect(hook).toMatch(/const show = unrequested \? holds \|\| \(eligible && !visible\) : eligible;/);
    // No date frozen when the screen opened.
    expect(hook).not.toMatch(/useState\(\(\) => ukDate/);
  });

  test("the prompt list leaves the phone on sign-out", () => {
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
  "src/app/dev/plus.tsx": "development route",
};
const PLUS_USE = [
  /<PlusMark\b/,
  /\bopenPaywall\(|\bopenPreviewPaywall\(/,
  /["'`]\/plus["'`?]|pathname: ["']\/plus["']/,
  /fourcore:\/\/plus\b/,
  /plus:(offers|preview|compare|paywall)\./,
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
      const base = { flagOn: true, adult: true, hasPlus: false as boolean | null, where: PLUS_NOWHERE_BUSY, history: [], today: "2027-01-10", isBuilt: () => true };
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
  test("Not now closes it for the day with one tap", () => {
    expect(read("src/lib/plus-offers.ts")).toMatch(/notNow: \(\) => \{\n\s*if \(uid\) save\(uid, dismissPlusPrompt\(current\.history, entry, ukDate\(Date\.now\(\)\)\)\);/);
  });
  test("the recap and Wrapped mention is quiet, first in the footer, so Share and Done keep their places", () => {
    expect(read("src/components/plus/PlusOffers.tsx")).toMatch(/<PlusOfferCard quiet /);
    const viewer = read("src/components/recap/StoryViewer.tsx");
    expect(viewer.indexOf("{lastCard && offer ? offer : null}")).toBeLessThan(viewer.indexOf("{footer.share ? ("));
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
