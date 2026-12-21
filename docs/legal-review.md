# For legal review

Wording added or changed that a lawyer should check before release. Tick each off once reviewed.

## 4Core Fuel waitlist and Free for everyone list (December 2026)

Nothing on app.4corefuel.com has changed yet: the terms and privacy wording below are proposals. The app’s wording is
live in the branch.

### Claims check: every line on the 4Core Fuel card

From `packages/core/languages/en-GB/fuel.json` (`fuelCard`). The card shows on the Fuel tab to members aged 18 and over
only. `packages/core/tests/fuel-waitlist.test.mjs` fails if any line names an ingredient (creatine, caffeine, protein,
electrolytes and so on), a benefit (energy, performance, recovery, hydration, strength, focus, health), a price, or the
words reserve or deposit.

- [ ] Eyebrow: “Coming soon”
- [ ] Title: “4Core Fuel”
- [ ] Body: “Our own ready-to-drink sports drink. It’s in development now.”
- [ ] Before joining: “It’s not on sale yet. Join the waitlist and we’ll email you when it is.”
- [ ] Before joining: “We’ll use {email}. Free to join, and you can leave any time.” (without an email on the
  account: “We’ll use your account email. Free to join, and you can leave any time.”)
- [ ] Button: “Join the waitlist”
- [ ] After joining: “You’re on the waitlist.”
- [ ] After joining: “We’ll email {email} when it’s on sale. You can leave any time.” (without an email: “We’ll email
  you when it’s on sale. You can leave any time.”)
- [ ] Button: “Leave the waitlist”
- [ ] Messages: “You’re on the waitlist.”, “You’ve left the waitlist.”, “Couldn’t update the waitlist. Check your
  connection.”
- [ ] “Sports drink”: confirm this is an acceptable description of the product as it stands, with no claim implied.
- [ ] The card is called “4Core Fuel”, not “Reserve your can”: “reserve” suggests a deposit or a held order, and the
  waitlist takes no money and holds nothing. The Founders Package (a paid reservation) is separate and not built.

### Terms of use, `apps/site/pages/terms.html`

- [ ] “Nothing is sold in the app” stays true: the waitlist takes no money, makes no order and holds no stock.
- [ ] Proposed addition to Free features, after “Nothing is sold in the app.”: “You can join the waitlist for 4Core
  Fuel, our drink in development. It’s free, it isn’t an order or a reservation, and you can leave any time.”
- [ ] Proposed: bring Free features in line with the Free for everyone list now in onboarding (below), or leave the terms
  as they are and keep the promise only in onboarding and the store listing. Your call: in the terms it reads as a
  commitment.

### Privacy policy, `apps/site/pages/privacy.html`

- [ ] Proposed new row in What we collect and why: “4Core Fuel waitlist: that you joined and when” | “You, when you
  tap Join the waitlist” | “Emailing you, at your account email, when 4Core Fuel is on sale” | “Consent”.
- [ ] Proposed new row in How long we keep it: “Until you leave the waitlist or delete your account.” Decide whether it
  is also deleted once the on-sale email has gone.
- [ ] The waitlist keeps no copy of the email: the team reads the account email when writing to the list, so a changed
  email is used and leaving deletes the only record. It is in the data export and deleted with the account.
- [ ] PECR: is joining (with the line “we’ll email you when it is”) enough consent for one on-sale email, separate from
  the news and offers tick? Anything more than that one email should need the marketing tick.
- [ ] Under 18s cannot join (the card is hidden and the database refuses them), as with offers.

### Free for everyone list

From `packages/core/languages/en-GB/plan.json` (`freeForever`), shown on the onboarding plan screen, and the same
lines in `docs/store-listing.md` for the App Store and Google Play listings (the tests keep them identical).

- [ ] “Free for everyone” / “Barcode scanning” / “All logging: food, water, workouts and runs” / “Generated and custom
  plans” / “The workout logger” / “Friends, groups and leagues” / “These are never behind a paywall.”
- [ ] This is a promise a member can hold us to (CMA, consumer law): confirm the wording before it ships. The welcome
  screen still says only “Free to use. No card needed.”, which speaks for the whole app.

## AI coach and AI logging (December 2026)

- [ ] Privacy policy, `apps/site/pages/privacy.html`: the new row in What we collect and why, the new section AI coach
  and AI logging (`#ai`), the OpenAI row in Who we share data with, the two new rows in How long we keep it, and AI in
  Withdraw consent.
- [ ] The in-app consent screen (`packages/core/languages/en-GB/coach.json`, `consent`): what is sent, what is never
  sent, why, OpenAI as processor, and how to turn it off. It is explicit consent for health data sent to a US processor.
- [ ] Body metrics on the consent screen (added December 2026; the screen left them out before). Food questions send
  body metrics, and the list now says so, by age (`aiSharedList` in `packages/core/src/coach.ts`):
  - 18 and over: “Your weight, body measurements, weight target and weekly check-in, for food questions” (latest
    weight, weekly trend, body fat, skeletal muscle, waist, target weight and date, the weekly check-in’s reason).
  - 16 and 17: “Whether your weight is going up, down or steady, and your skeletal muscle, for food questions”.
  - The Privacy and safety switch now reads “Sends your logs, plan, targets and body readings to OpenAI when you ask.
    Never Strava or photos of you.”
  - Decide: should members who agreed before this line was added see the updated list and agree again? The privacy
    policy’s What is sent (`#ai`) also leaves out body metrics and needs the same line.
- [ ] OpenAI: a signed data processing agreement, the international transfer basis (UK Extension to the EU-US Data
  Privacy Framework or the IDTA), and whether to ask OpenAI for zero data retention so the 30 days can be removed.
- [ ] Speech to text runs on Apple’s or Google’s speech service under their terms: confirm the wording.
- [ ] The coach’s safety wording: not medical advice, the eating disorder and crisis signposts (Beat, Beat Youthline,
  National Alliance for Eating Disorders, Samaritans, Shout) and their numbers.
- [ ] No health claims about creatine or 4Core drinks: the coach refuses them. Confirm this meets the advertising and
  nutrition and health claims rules.
- [ ] Under 18s (16 and 17): AI is available with the youth limits (no cutting or fat loss advice, no max lifts,
  sessions within 60 minutes). Confirm this fits the Children’s code.
