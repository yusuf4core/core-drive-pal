// 4Core Plus offers in the app: every card, line or preview that shows Plus is drawn only where usePlusOffer said yes,
// and usePlusOffer asks the one gate in core (plusOfferDecision), which hides everything for under 18s, Plus members,
// with the flag off and during a workout, a GPS session, onboarding, logging or training together. These tests read
// the source, as the analytics and purchases gates do.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { PLUS_ENTRY_POINTS } from "@4core/core/plus-offers";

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
    {
    }
  });

  test("the hook asks core, with the flag, the age and where the member is", () => {
    const hook = read("src/lib/plus-offers.ts");
    expect(hook).toMatch(/plusOfferDecision\(entry, \{/);
    expect(hook).toMatch(/flagOn: FEATURES\.plus,/);
    // Unknown age is null, never an adult.
    expect(hook).toMatch(/const adult = FEATURES\.plus && profile \? isAdultOn\(profile\.date_of_birth, Date\.now\(\)\) : null;/);
    for (const busy of ["workout: live !== null", "gps: gps.run !== null", "onboarding:", "logging: isLoggingRoute(first)", "together:"]) expect(hook).toContain(busy);
    // Shown only once the saved history has loaded, for this member.
    expect(hook).toMatch(/const show = when && decision\.show && store\.loaded && store\.uid === uid;/);
  });
});

describe("Not now is as easy as See Plus", () => {
  test("the card draws both from one set of props: same control, size and weight", () => {
    const card = read("src/components/plus/PlusOfferCard.tsx");
    const body = card.slice(card.indexOf("export function PlusOfferCard"), card.indexOf("export function ProfilePlusCard"));
    expect(body.match(/<Button /g)?.length).toBe(2);
    expect(body).toMatch(/<Button label=\{seePlus\} onPress=\{onSeePlus\} \{\.\.\.ACTION\} \/>/);
    expect(body).toMatch(/<Button label=\{notNow\} onPress=\{onNotNow\} \{\.\.\.ACTION\} \/>/);
    expect(card).toMatch(/const ACTION = \{ variant: "secondary", style: \{ flexGrow: 1, flexBasis: 140 \} \} as const;/);
  });
  test("Not now closes it for the day with one tap", () => {
    expect(read("src/lib/plus-offers.ts")).toMatch(/notNow: \(\) => \{\n\s*if \(uid\) save\(uid, dismissPlusPrompt\(current\.history, entry, today\)\);/);
  });
});

describe("the coach limit", () => {
  test("the card sits under the coach's line, only for a free adult at the free limit", () => {
    const coach = read("src/app/coach/index.tsx");
    expect(coach).toMatch(/usePlusOffer\("coachLimit", capped && \(status\.data\?\.cap \?\? FREE_AI_USES_A_DAY\) <= FREE_AI_USES_A_DAY\)/);
    expect(coach).toMatch(/offer=\{plus\.show \? <CoachPlusCard onNotNow=\{plus\.notNow\} \/> : null\}/);
    // The coach's own words are still the same for everyone and never name Plus.
    const note = read("src/components/coach/CapNote.tsx");
    expect(note).toMatch(/capReachedText\(time, cap\)/);
    expect(note).not.toMatch(/plus:/);
  });
});
