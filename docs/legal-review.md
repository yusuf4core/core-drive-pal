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

## Health Connect on Android (December 2026)

4Core reads from Health Connect on the member’s phone, only after its own screen says what and why and the member allows
it in Android’s sheet (Profile > Connected apps > Health Connect). It never writes to Health Connect.

What is read (the 10 read permissions):
- Exercise sessions (runs, walks, hikes, rides), with the distance, total calories and heart rate during each session.
- Steps per day.
- Sleep sessions (length of the night, less time awake).
- Resting heart rate and heart rate variability (RMSSD).
- Weight and body fat from smart scales. Body fat is never asked for or saved for under 18s.

Where it goes: saved to the member’s 4Core account (Supabase, EU) for their 4 Cores, plan, Body metrics and weekly
check-in. Never shown in Squad or to friends. Disconnecting deletes everything it brought in.

Strava’s data in Health Connect: Strava’s app can write its activities into Health Connect. 4Core checks the app that
wrote each record (its data origin) and treats anything from a Strava app (`com.strava`) exactly as data from the
Strava connection, under Strava’s API Agreement (`writtenByStrava`, `packages/core/src/activity-sources.ts`):
- Its activities are saved as Strava activities: they count for the member’s own plan and Performance core, earn no XP,
  are never shown to anyone else (Squad, leagues, groups, challenges, training together), and never go to the AI coach
  or OpenAI.
- Strava’s other records (sleep, heart rate, weight, body fat, steps) are not used. A session’s distance, calories and
  heart rate are read only from the app that wrote it, so Strava’s figures never mix into another app’s session.
- When the same activity comes from the Strava connection and from Health Connect, one copy is kept: the connection’s.
- Disconnecting Health Connect deletes the Strava activities read through it; disconnecting Strava leaves them, as
  they came through Health Connect.

- [ ] Confirm that treating Strava’s data in Health Connect this way meets Strava’s API Agreement, as for the Strava
  connection.

- [ ] **The AI coach (OpenAI).** When the member has turned the AI coach on (`consents` kind `ai_coach`) and asks a
  question, readings imported from Health Connect can be sent to OpenAI the same way as readings entered by hand:
  - weight and body fat, and their trends, on nutrition questions (adults only for body fat; under 18s send direction
    and muscle only, with no figures; nothing when Hide numbers is on or the eating-concern flag is up);
  - on training questions, workouts (title and minutes) and hours of sleep, which can also come from Health Connect.
    Never anything a Strava app wrote into Health Connect, and never a workout from the Strava connection.
  Confirm this is allowed under Google’s Health Connect permissions policy and the Play User Data policy, and that the
  coach consent screen covers it. If it is not allowed, the coach must leave out anything with source `health_connect`.
- [ ] **Privacy policy** (`apps/site/pages/privacy.html`): it must say what is read from Health Connect, why, that it is
  read only, where it is stored, that it can reach OpenAI through the coach when the member uses it, that it is never
  sold or used for advertising, and how to delete it (disconnect, or delete the account). Google’s Health Connect data
  policy requires this before the app can be approved, and Health Connect links to this page from its permission
  screens (Android 13 and older through `ACTION_SHOW_PERMISSIONS_RATIONALE`, Android 14 and later through
  `VIEW_PERMISSION_USAGE`). The page is still a placeholder.
- [ ] Under 18s (16 and 17): weight only from Health Connect, never body fat. Confirm this fits the Children’s code.
- [ ] The permissions screen wording (`packages/core/languages/en-GB/screens.json`, `settings.healthConnect`).

## AI coach and AI logging (December 2026)

- [ ] Privacy policy, `apps/site/pages/privacy.html`: the new row in What we collect and why, the new section AI coach
  and AI logging (`#ai`), the OpenAI row in Who we share data with, the two new rows in How long we keep it, and AI in
  Withdraw consent.
- [ ] The in-app consent screen (`packages/core/languages/en-GB/coach.json`, `consent`): what is sent, what is never
  sent, why, OpenAI as processor, and how to turn it off. It is explicit consent for health data sent to a US processor.
- [ ] The consent list, completed in December 2026 (before, it left out body metrics, experience, equipment, training
  days, workout names and the recent chat). Food and general questions send body metrics (only training-only questions
  leave them out). The list depends on age (`aiSharedList` in `packages/core/src/coach.ts`; `COACH_FIELD_LINES` ties
  every field sent to a line, and the tests check it). What 4Core sends OpenAI, for 18 and over:
  - “Your last 14 days of food, water and sleep totals, and workout names and minutes”
  - “Your training plan, experience, equipment and training days”
  - “Your daily targets, goal and age group”
  - “Your weight, body fat, skeletal muscle and waist, target weight and weekly check-in” (the latest of each, the
    weekly weight trend worked out from them, the target weight with its date, the weekly check-in’s reason)
  - “What you type or say, any meal photo you take, and your recent chat with the coach”
  - For 16 and 17 the fourth line is “Your weight trend (up, down or steady) and skeletal muscle”: only the direction
    and skeletal muscle % are sent, never weight, body fat, waist, target or check-in.
  - The Privacy and safety switch now reads “Sends your logs, plan, targets and body metrics to OpenAI when you ask.
    Never Strava or photos of you.”
  - The coach intro now reads “Ask about your training, food or recovery. I see your plan, targets, body metrics and
    the last 14 days.” then “I never see your Strava workouts. They stay private to you.”
  - The consent intro now names every AI feature: “The coach, Describe a meal, Describe a workout and meal photos use
    OpenAI to understand what you write, say or snap.”
  - Two never-sent lines were not true of what a member types or says themselves, so they now read “Anything about
    your friends or groups, unless you type or say it” and “Your name, email or contact details, unless you type or
    say them”. Confirm this wording, or propose better.
  - Usage analytics (Profile > Privacy and safety) now reads “Which features you use and how you answer permission
    requests, with a random ID and the app version. Never your health data.” Each event carries its name, the random
    ID and the app version; a permission prompt also carries which permission and the answer.
  - Decide: should members who agreed before this change see the updated list and agree again? And a member who
    agreed at 16 or 17 saw the youth line: when they turn 18 the coach starts sending weight, body fat, waist, target
    and check-in, and they never see the adult line. The privacy policy’s What is sent (`#ai`) needs the same list.
  - Decide: a message that got the crisis or eating-help reply stays in the chat history, so it is sent to OpenAI
    again as part of the recent chat on the member’s next questions (`supabase/functions/coach/index.ts`, the last 8
    messages). Should those messages be left out of later requests? That is a back end change for a later PR.
- [ ] OpenAI: a signed data processing agreement, the international transfer basis (UK Extension to the EU-US Data
  Privacy Framework or the IDTA), and whether to ask OpenAI for zero data retention so the 30 days can be removed.
- [ ] Speech to text runs on Apple’s or Google’s speech service under their terms: confirm the wording.
- [ ] The coach’s safety wording: not medical advice, the eating disorder and crisis signposts (Beat, Beat Youthline,
  National Alliance for Eating Disorders, Samaritans, Shout) and their numbers.
- [ ] No health claims about creatine or 4Core drinks: the coach refuses them. Confirm this meets the advertising and
  nutrition and health claims rules.
- [ ] Under 18s (16 and 17): AI is available with the youth limits (no cutting or fat loss advice, no max lifts,
  sessions within 60 minutes). Confirm this fits the Children’s code.

## Diet and allergies (X10, December 2026)

Stage 1 (a Diet setting in Nutrition settings, behind a flag that is off) is built. Stage 2 (allergies) is only a
proposal. Wording is in `packages/core/languages/en-GB/diet.json`.

- [ ] Diet: the five choices (omnivore, pescatarian, vegetarian, vegan, halal) change only which meal ideas Log food
  shows. Halal reads “Ideas leave out meat, as we can’t check how it was prepared”. Confirm that a diet such as
  vegetarian, vegan or halal is not, on its own, a special category of data (it can reveal religious belief), or say
  what consent or notice it needs. Nothing about the diet is sent to the AI coach or shown to other members.
- [ ] Allergies (proposed): a list of foods a member reacts to is health data (UK GDPR Article 9). Confirm the basis
  (explicit consent, as for the AI coach) and the consent wording: “Your allergies are health data. We use them only
  to leave foods out of meal ideas. You can remove them at any time.”
- [ ] The “check the label” line on every food view while allergies are set: “We can’t promise a food is free from
  anything. Always check the label.” Confirm it is enough, and where it must appear (meal ideas, search results, the
  food’s own page, scans).
- [ ] Foods with no allergen information (most of the database today, and many Open Food Facts items): confirm that
  showing them with “No allergen information. Check the label.” rather than hiding them is acceptable, and that we
  must never say a food “contains no” allergen.
- [ ] Under 18s (16 and 17): may they record allergies with the same consent, and does the Children’s code ask for
  more (a parent, a shorter retention)?
- [ ] Should the AI coach ever be told the diet or allergies? Proposed: the diet only after a new consent line, the
  allergies never.
