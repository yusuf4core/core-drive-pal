# Monetisation proposal

A proposal only. Nothing here is built, and nothing gets built until Yusuf decides. Written 21 December 2026 against
the spec v2 (Revenue model, 4Core Plus, Pricing), `packages/core/src/free-forever.ts`, `play-fair.ts`, `coach.ts`,
`game.ts` and the under-18 rules in `CLAUDE.md`.

## The rules every idea is checked against

1. **Play fair.** Nothing paid may give an advantage in leagues, XP, streak milestones, 1v1s, challenges, Group
   leader or anything else competitive. Money never buys XP, levels, badges that are earned, or protection of a score.
2. **The core stays free.** The 4 Cores, all logging, barcode scanning, generated and custom plans, the workout
   logger, friends, groups and leagues (the Free for everyone list), and the coach’s 10 uses a day. The coach never
   shows an upgrade prompt. Nothing that is free today moves behind a paywall later (spec, Pricing).
3. **Under 18s.** No purchases, no paid nudges, no paid streak pressure. They never see a price, a trial or a locked
   preview. The store products are not loaded on an under-18 account at all.
4. **Words.** No health claims. Never “forever” in member copy.

Marks used below: **OK** passes the rule, **Care** passes only with the condition given, **No** breaks it.

## Summary

| # | Idea | Recommendation | Borderline? |
| --- | --- | --- | --- |
| 1 | Cosmetic themes, app icons and share card styles | Build first | No |
| 2 | Advanced Metrics (longer trends, comparisons) | Build | No |
| 3 | Session insights after a workout or run | Build | Slightly: AI cost and safety |
| 4 | More AI uses a day | Build with strict conditions | **Yes** |
| 5 | Report and convenience exports | Build, small | **Yes**: the legal export must stay free |
| 6 | Premium wearable connections (Whoop, Oura) | Build after Metrics | No |
| 7 | Meal ideas | Later | Slightly: eating-safety wording |
| 8 | Supporter badge (“Backer”) | Optional | Slightly: a visible badge |
| 9 | Extra streak freezes for money | **Do not build** | **Yes: breaks Play fair and the under-18 rule in spirit** |
| 10 | Advanced progress charts | Only for views that do not exist yet | **Yes** |
| 11 | Smarter plans, custom plan builder (in the spec’s Plus list) | **Drop**: already free | **Yes: breaks rule 2** |
| 12 | XP boosts, paid league entry, paid badges, paid streak repair | **Never** | Breaks rule 1 |

Suggested shape: one subscription, **4Core Plus**, at **£4.99 a month or £34.99 a year** with a 7-day trial (the
spec’s range is £4.99 to £7.99: start at the bottom while the cans are not on sale), holding ideas 2 to 7. Cosmetics
(idea 1) are included in Plus and also sold as one-off packs, so nobody needs a subscription for a colour.

## Each idea

### 1. Cosmetic themes, app icons and share card styles

- **Free:** Light, Dark and Match device. The brand purple accent. All share cards in Brand, Light and Transparent.
  Every earned badge and league badge.
- **Paid:** accent colour packs, alternate app icons, extra share card backgrounds and frames, a seasonal pack.
- **Price:** £1.99 a pack, or all packs with Plus.
- **Effort:** small to medium. Theme tokens already exist (`src/ui/theme.ts`); alternate icons need a native build.
- **Rules:** Play fair OK (looks only; nothing others can mistake for an earned badge). Core OK. Under 18 OK if the
  packs are simply not shown. Words OK.
- **Watch:** paid frames must not look like league or Group leader badges. Contrast must still pass in every theme.

### 2. Advanced Metrics

- **Free:** the Metrics screen as the spec has it: Sleep, Recovery, Activity and Heart, today, 7 and 30 days, with
  the source. Every free connection (Apple Health, Health Connect, Google Health, Strava, Garmin).
- **Paid:** 90-day and 1-year trends, compare two periods, sleep against training load on one chart.
- **Price:** in Plus.
- **Effort:** medium, after the Metrics screen (work item G4) is in.
- **Rules:** Play fair OK (private, changes no score; closing rules for the 4 Cores stay the same for everyone).
  Core OK. Under 18 OK if hidden. Words: Care. Charts describe, they do not diagnose: “Your sleep was shorter in
  heavy weeks”, never “improves recovery”.

### 3. Session insights

- **Free:** the finish summary as it is: duration, sets, volume, personal bests, XP, how the Performance ring moved.
- **Paid:** two or three lines after a workout or run (“Best squat volume in 3 weeks”), from the member’s own logs.
- **Price:** in Plus.
- **Effort:** medium. Most lines can come from rules in core with no AI call. An AI version costs money per session.
- **Rules:** Play fair OK. Core OK. Under 18 OK if hidden. Words OK with the coach’s safety checks (`replyBreaks`),
  no body comments, no praise for eating less, nothing from Strava sent to AI.
- **Watch:** start with rules, not AI, so there is no cost per member and no consent step.

### 4. More AI uses a day (borderline)

- **Free:** 10 uses a day across the coach, Describe and photo logging, for every member, as now.
- **Paid:** a higher cap for adults, for example 40 a day.
- **Price:** in Plus. At gpt-4.1-mini prices, 40 uses a day costs pennies per member per month.
- **Effort:** small. `claim_ai_use` takes the cap from an entitlement.
- **Rules:** Play fair OK (the coach awards no XP). Core: **Care.** The 10 stay free, and the message at the limit
  stays exactly as friendly as it is now, with no mention of Plus, no button and no price. Plus is found only in
  Profile > Subscription. Under 18: **Care.** Under 18s stay at 10 and are never told a higher cap exists.
- **Why it is borderline:** a cap that money lifts is one sentence away from an upgrade prompt. If the limit screen
  ever names Plus, it breaks your rule. A test should fail if the limit words mention Plus, price or upgrade.
- **Also decide:** the spec says “AI coach without the daily cap”. An uncapped coach has no cost ceiling. A higher
  cap is the safer promise.

### 5. Report and convenience exports (borderline)

- **Free, always:** Export my data, complete, as now. That is the member’s legal right under UK GDPR and cannot be
  sold, shortened or delayed. CSV of workouts and food logs (work item P1) is also planned free.
- **Paid:** a formatted training report (PDF) for a coach or physio, a year in review document, scheduled exports.
- **Price:** in Plus.
- **Effort:** small to medium.
- **Rules:** Play fair OK. Core: **Care.** Only presentation is paid, never the data or its history. “Longer history
  exports” as a paid feature would break this: a member’s full history must come free.
- **Recommendation:** rename the idea from “longer history exports” to “reports”.

### 6. Premium wearable connections

- **Free:** Apple Health, Health Connect, Google Health, Strava, Garmin.
- **Paid:** direct Whoop and Oura connections, which bring those brands’ own scores into Metrics.
- **Price:** in Plus.
- **Effort:** a few days each, plus a developer account with each brand (yours to open).
- **Rules:** Play fair OK. A device score shows on Metrics and the Recovery sheet and never closes a core, so paying
  changes no ring, XP or league. Core OK. Under 18 OK if hidden. Words OK.

### 7. Meal ideas

- **Free:** targets, logging, saved meals, collections.
- **Paid:** meal ideas that fit the day’s remaining targets and the member’s diet and allergies.
- **Price:** in Plus.
- **Effort:** medium to large (content, and checking it).
- **Rules:** Play fair OK. Core OK. Under 18: hidden, and if ever shown to them, never framed around eating less.
  Words: Care. No “burns fat”, no “boosts”. Hide numbers mode must hide the numbers here too.

### 8. Supporter badge (optional)

- **Free:** everything.
- **Paid:** a one-off “Backer” mark on the member’s own profile, and their name on a thank-you list if they want.
- **Price:** £9.99 once.
- **Effort:** small.
- **Rules:** Play fair: **Care.** It is visible to friends, so it must look nothing like an earned badge and carry no
  XP. Under 18 OK if not shown. Words OK.
- **Why it is borderline:** any paid thing others can see starts to rank people by money. Keep it small and plain,
  or skip it.

### 9. Extra streak freezes for money (do not build)

- **Today:** a freeze is earned every 7 streak days or bought for 200 XP, and a member holds up to 2.
- **The idea:** buy more freezes, or hold more than 2.
- **Rules:** Play fair: **No.** Streak milestones award XP and badges, so a bought freeze protects a score with
  money. Under 18: **No** in spirit. It is paid streak pressure by design: the offer would appear at the moment a
  streak is about to break. Core: Care.
- **Recommendation:** do not sell freezes, repairs or a higher freeze limit, to anyone. Keep them earned.
- **If you still want something here:** a cosmetic only, such as a different flame or ice icon, under idea 1.

### 10. Advanced progress (borderline)

- **Free today:** exercise charts with Heaviest weight, Estimated 1RM, Best set volume, Total volume and Reps; the
  muscle map and levels; weekly sets per muscle; personal records.
- **The spec’s Plus list** has estimated one-rep maxes, weekly volume per muscle over time, PR history and run
  predictions. Most of that is already free, so it cannot move.
- **Could be paid:** only views that do not exist yet, such as run time predictions and multi-year comparisons.
- **Rules:** Core: **Care.** Rule 2 forbids taking back anything on screen today. Play fair OK. Under 18: no max
  lift views for under 18s in any tier.

### 11. Smarter plans and the custom plan builder (drop)

The spec’s Plus list includes “the full custom plan builder, plans that adjust to recovery and wearable data, deload
weeks”. Custom plans are on the Free for everyone list, and adaptive training and deloads have shipped free. Selling
them would break rule 2 and the store listing. **Recommendation:** remove this line from the Plus list in the spec.

### 12. Never

XP boosts or multipliers, paid league entry or promotion protection, buying earned badges, paid streak repair, paid
extra 1v1 slots or challenge slots, paying to see who viewed or beat you, ads, selling data. Each breaks Play fair
or the spec’s “What we won’t do”.

## How it would be sold, if approved

- No paywall screen and nothing at the end of onboarding. Plus lives in Profile > Subscription. A locked preview may
  sit on the two screens the spec names (workout finish, Progress), one line and one button, never in the coach,
  never while logging, never on Today, never in Squad.
- A reminder 2 days before a trial ends. Manage subscription in Profile. Restore purchases stays.
- Under 18s: the Subscription row says only that 4Core is free to use. No products are fetched, no previews shown,
  no purchase is possible, and turning 18 does not trigger an offer.
- The welcome line stays “Free to use. No card needed.”

## Other revenue in the spec, for completeness (not proposed here)

Founders Package deposits and the cans subscription (physical goods through Stripe, adults only, clear refund terms,
no claims about what the drink does), paid coach programmes, teams and business, sponsored challenges. Each needs its
own check against the same four rules, and the Founders Package also needs legal terms.

## Decisions for Yusuf

1. Sell streak freezes? Recommended: no.
2. A higher AI cap in Plus, on the condition that the limit message never mentions it? Or keep 10 for everyone.
3. Drop “Smarter plans” and most of “Advanced progress” from the Plus list, since they are already free?
4. Cosmetic packs as one-off purchases, inside Plus, or both?
5. Starting price: £4.99 a month and £34.99 a year?
6. Supporter badge: yes or skip?
