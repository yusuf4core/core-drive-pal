# Proposal: a free trial for 4Core Plus, and a trial offer after onboarding

A document only. Nothing is built and nothing members see changes. Written 26 December 2026 for the owner. Not legal
advice: the solicitor’s review (`docs/legal-review.md`) should confirm every UK point before anything ships.

## 1. The decision

- **A:** no trial (today), or a free trial of **7, 14 or 30 days** on Plus, offered where Plus is offered now.
- **B, separately:** whether that trial is also offered **once, on one skippable screen, straight after onboarding**.

## 2. Trial length

| | 7 days | 14 days | 30 days (“1 month”) |
| --- | --- | --- | --- |
| First charge | Day 8 | Day 15 | About a month in |
| What a member can try | The day-one features, 1 week | Plus 2 training weeks | Plus a month’s freezes |
| Business | Earliest payment; least time to see weekly value | A middle point | Latest payment; most time to value |
| Apple option | 1 week | 2 weeks | 1 month (Apple has no “30 days”) |
| Google option | Yes (3 days to 3 years) | Yes | Yes |

- Day-one features: 40 AI uses a day, meal ideas, cosmetics. Much of the rest works by the week or the month:
  2 streak freezes **a month**, insights **per session**, exercise trends over **repeated** sessions. In 7 days a
  3-day plan gives at most 3 sessions and perhaps no missed day to freeze.
- The weekly check-in is free, not Plus, but it shows the app’s rhythm: it needs 2 weeks of logging before it speaks.
- A brand-new member has no history, so the 90-day and 1-year views and advanced metrics show nothing new in any
  trial length. That is true of every option straight after onboarding.
- Stores: a trial is an introductory offer set on each product. Apple lets each product have one, and a person can
  redeem **one introductory offer per subscription group**. Google sets offers per base plan, with eligibility the
  developer chooses (for example, never subscribed before). So a trial can be on monthly, yearly or both; each member
  gets it once. The store ties the trial to the product it is set on.
- **Recommendation: 14 days, on both plans.** It rests on the weekly and monthly shape of the Plus features, on both
  stores offering it, and on the UK duties (section 4) being the same whatever the length. No conversion figures are
  used: none were found in a source read for this document.

## 3. A skippable trial offer after onboarding

- **What it would be:** one screen, adults only, after the plan is made and before Today. The trial’s length, the
  price after it, that it renews, and how and by when to cancel, all on the screen. “Not now” as large and as easy to
  reach as “Start free trial”. Skipping blocks nothing and the screen never shows again by itself.
- **What it changes:** it reverses the owner’s rule **“No paywall in onboarding”** (also in `plus-offers.ts` and its
  tests). That is the owner’s call. “Free to use. No card needed.” stays true only if skipping is one tap, nothing is
  locked, and the trial starts only through the store’s own confirmation sheet.
- **Must never happen:** any of it shown to under 18s; a pre-ticked choice; a countdown or “ends soon”; any words
  suggesting the free app ends or is limited without Plus; a hidden or faint close control.

## 4. What the UK rules require

**Status, 26 December 2026.** The subscription rules (DMCCA 2024, Part 4, Chapter 2, and Schedules 22 and 23) come
into force on **1 January 2027** under the Commencement No. 4 Regulations (SI 2026/1365, made 15 December 2026). The
Consumer Subscription Contracts (Cancellation and Information) Regulations 2026 (SI 2026/1275) start the same day.
legislation.gov.uk still marks Chapter 2 “prospective” (text current to 23 December 2026). The rules apply to
contracts made on or after that date, so every Plus trial is in scope. For those contracts they replace the 2013
Consumer Contracts Regulations’ pre-contract information and cooling-off duties; the 2013 rules (regulation 37,
digital content) still cover the £1.99 packs. The unfair practices rules (Part 4, Chapter 1) are in force.

**Must do, every trial length:**

1. **Before the trial starts** (key information, together, no link needed): that it turns into a paid subscription
   unless cancelled; the date of the first charge and its amount; how often it is charged after; for yearly, the
   monthly equivalent; the least the member will pay; how and by when to cancel; when reminders will come; a summary
   of the 14-day cooling-off rights. The guidance says this covers both the trial and the plan after it.
2. **Reminder** before the first charge after the trial (s.258), on a durable medium (an email; a push that cannot be
   found again does not count), in the window the key information gives, early enough to act. Then the usual cycle.
3. **Cooling-off:** 14 days from the start of the trial, and a **new 14 days from the first charge after it**
   (s.265), with a separate cooling-off notice on that day (s.266). A refund may keep a proportionate charge.
4. **Cancelling:** online, simple, as easy as starting; an end-of-contract notice within 24 hours.
5. **Advertising and “free”:** the price after the trial and that it renews must sit right by the “free” claim, not
   behind a link or pop-up (ASA notice on free trials; CAP 3.9, 3.10, 3.23, 3.24). The total price is material
   information (s.230). No false time limits (Sch 20 para 7; the CMA gives a resetting countdown as an example).

| | 7 days | 14 days | 30 days | Onboarding offer |
| --- | --- | --- | --- | --- |
| First charge in the first 14 days | Yes: both periods overlap | Around day 14 | No | As the length |
| Apple’s trial reminder (UK terms) | 1 to 2 days before | Not stated | 20 to 30 days before | As the length |
| Extra care | Short reminder window | Apple timing unknown | Reminder early in trial | Under 18s, pressure |

- **Who sends the reminders.** The duties fall on the trader the member contracts with (guidance FAQ 11). Apple’s UK
  terms say Apple acts as agent and sends trial reminders and gives the 14-day rights itself. Google’s terms name
  Google Commerce Limited as the seller; whether Google sends trial reminders was **not confirmed**. Until the
  solicitor says otherwise, plan for 4Core’s own email reminder and cooling-off notice (both already gaps in
  `docs/legal-review.md`).
- **The yearly plan after a trial:** whether the extra, earlier reminder for 12-month terms (s.259(6) to (8)) applies
  to the first charge after a trial is for the solicitor.
- **Children:** stays true only if no trial, price or offer is ever fetched or shown under 18, turning 18 triggers
  nothing, and the server refuses a trial record for an under 18 (Sch 20 para 30; CAP 5.4.2).

## 5. What the stores require

- **Apple:** guideline 3.1.2(a) allows a free trial set up in App Store Connect and removes apps that trick people
  into subscribing; 3.1.2(c) asks for a clear description of what the price buys; 5.6 bars tricking people into
  purchases. Apple’s subscriptions page says the purchase flow must show how long the trial lasts and the price billed
  after it, with the billed amount the most prominent price. It suggests showing subscription benefits in onboarding,
  so Apple does not forbid an onboarding offer. No Apple rule read requires a visible close control on a paywall
  (2.5.18 covers ads only). The Human Interface Guidelines page could not be opened (it needs a script); a search
  extract says to let people try the app first and make sure they know payment starts when the trial ends.
- **Google:** the Subscriptions policy requires the trial’s length, that it converts, the price after and how to
  cancel before it converts. Its violation examples include a missing or faint dismiss button, a “free trial” name
  for a product that charges, hiding the charge after the trial, and an annual plan led by a monthly price. The
  Payments policy requires Play billing and in-app prices that match Play’s.

## 6. What it would take to build

- The owner creates the introductory offers in App Store Connect and Play Console; the app reads them through
  RevenueCat and shows the trial only when the store says the member is eligible.
- The paywall’s key information gains the trial lines; `PLUS_BANNED_WORDS` bans “trial” today and would change, with
  its tests. A core rule for who may see a trial: 18 and over, once, never after a past Plus.
- Server emails: the reminder before the first charge and the cooling-off notice. A note for the solicitor.

## 7. Questions for the owner

1. Trial length: 7, 14 or 30 days?
2. On both plans, or the yearly only?
3. Offer it straight after onboarding: yes or no?

## Sources (all read 26 December 2026)

- legislation.gov.uk: DMCCA 2024, Part 4, Chapter 2; section 230; Schedule 20. SI 2026/1365 (Commencement No. 4).
  SI 2026/1275, regulation 1. SI 2013/3134, regulation 37. The list of DMCCA commencement regulations.
- gov.uk: “Subscription contracts” (DBT, updated 10 December 2026) and its guidance PDF (sections 1, 4.4, 6.1 to
  6.4, FAQ 11, 20, 23, Annexes A and C). CMA207 “Unfair commercial practices” (updated 18 November 2025).
- asa.org.uk: CAP Code section 3; “Enforcement notice on free trials and other promotional subscription models”.
- developer.apple.com: App Review Guidelines (updated 16 October 2026), “Auto-renewable Subscriptions”, App Store
  Connect Help “Set up introductory offers for auto-renewable subscriptions”. apple.com: Apple Media Services Terms
  and Conditions, UK (updated 9 December 2026).
- support.google.com: Play Console Help “Subscriptions” policy, “Payments” policy, “Understanding subscriptions”;
  Google Play Help “Cancel, pause, or change a subscription on Google Play”.
