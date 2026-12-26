# Proposal: a free trial for 4Core Plus, and a trial offer after onboarding

A document only (26 December 2026): nothing is built and nothing members see changes. The owner chooses a free trial
of **7, 14 or 30 days** (or none, as today), and separately whether it is offered **once, on one skippable screen,
straight after onboarding**. Plus is £4.99 a month or £37.99 a year; the paywall shows the yearly plan as “That’s
£3.17 a month”, rounded up to the penny so it is never understated. Members are 16+; Plus is 18+ only. Not legal
advice: the solicitor’s review (`docs/legal-review.md`) should confirm every UK point before anything ships.

## 1. Trial length

**Only one Plus benefit is built today: 40 AI uses a day** (`PLUS_BENEFITS` in `packages/core/src/plus.ts`). Freezes,
session insights, meal ideas, cosmetics, advanced metrics and longer history are not, and the paywall lists only built
benefits. A trial started today would give 40 AI uses a day and nothing else.

| | 7 days | 14 days | 30 days (“1 month”) | Offer after onboarding |
| --- | --- | --- | --- | --- |
| First payment | Day 8: soonest | Day 15 | About a month in: latest | As the length chosen |
| Tried, once built | 1 week, 3 sessions | 2 training weeks | A month, 2 freezes | No history yet |
| Charge in first 14 days | Yes: cooling-offs overlap | Around day 14 | No | As the length chosen |
| Apple’s own reminder | 1 to 2 days before | Not stated | 20 to 30 days before | As the length chosen |

Once built, much of Plus works by the week or month: 2 freezes **a month**, insights **per session**, trends over
**repeated** sessions. A new member has no history, so longer views show nothing new in any trial.
**Recommendation: 14 days, on both plans, switched on only once freezes and session insights are built.** It rests on
how those features will work; with today’s Plus, the length is a decision for later. No conversion figures are used.

## 2. A skippable trial offer after onboarding

- **What it would be:** one screen, adults only, after the plan is made, with the trial terms (section 3). “Not now”
  as large and easy as “Start free trial”. Skipping blocks nothing, and it never shows again by itself.
- **It reverses the owner’s rule “No paywall in onboarding”.** That is the owner’s call. “Free to use. No card
  needed.” stays true only if skipping is one tap, nothing is locked, and the trial starts only through the store’s
  own confirmation sheet.
- **Never:** under 18s; a pre-ticked choice; a countdown; words suggesting the free app ends; a faint close control.

## 3. What the UK rules require (every length, and the onboarding offer)

The subscription rules (DMCCA 2024 Part 4 Chapter 2; SI 2026/1275) start **1 January 2027** (SI 2026/1365) for
contracts made from then, so every Plus trial. For subscriptions they replace the 2013 Consumer Contracts
Regulations’ information and cooling-off duties. The unfair practices rules are in force.

1. **Before the trial**, together and readable without a link (DBT guidance s.4.1, FAQ 17, 20): it becomes paid unless
   cancelled; the first charge’s date and amount; how often after; the yearly monthly equivalent; the least payable;
   how and by when to cancel; when reminders come; the 14-day rights.
2. **After purchase:** the full pre-contract information on a durable medium, such as an email (s.4.2, FAQ 18).
3. **Reminder** by email before the first charge after the trial (s.258), in the stated window, early enough to act.
   Into yearly, also plan the **extra, earlier reminder** (s.259(6) to (8)), as `docs/legal-review.md` does; the
   solicitor to confirm. Duties sit with the trader (FAQ 11). Apple’s UK terms call Apple an agent, name Apple
   Distribution International as merchant of record and send trial reminders; Google’s were not confirmed. So plan
   4Core’s own emails.
4. **Cooling-off:** 14 days from the start, a new 14 days from the first charge after the trial (s.265), and after
   each yearly renewal. The notice comes on the first day of the period or as soon as reasonably practicable after,
   separate from any other information (s.266, FAQ 26). A refund may keep a proportionate charge.
5. **Cancelling:** online, as easy as starting; an end-of-contract notice within 24 hours.
6. **“Free” and pressure:** the price after and the renewal immediately follow the “free” claim, not in a pop-up (ASA
   free trials notice; CAP 3.9, 3.10, 3.23, 3.24); total price is material (s.230); no false time limits (Sch 20
   para 7); nothing aimed at children (para 30; CAP 5.4.2): no offer fetched or shown under 18, nothing on turning 18.

These emails are legal notices, not Plus offers: they sell nothing, so the rule of no Plus in push or email holds.

## 4. What the stores require

- All three lengths exist: Apple’s 1 week, 2 weeks and 1 month; Google’s 3 days to 3 years. Apple: one introductory
  offer per person per subscription group; one current and one future offer per storefront. Google: offers per base
  plan, eligibility set by the developer. A trial can be on monthly, yearly or both.
- **Apple:** 3.1.2(a) allows trials set up in App Store Connect and removes apps that trick people into subscribing;
  3.1.2(c) and 5.6 ask for a clear description and no tricks. The offer shows the trial length and price after,
  billed amount most prominent. Apple suggests benefits in onboarding; no rule read requires a paywall close control.
- **Google:** state the length, that it converts, the price after and how to cancel. Violations include a missing or
  faint dismiss button, a “free trial” name for a product that charges, and a yearly plan led by a monthly price.

## 5. What it would take, and questions

The owner creates the offers in App Store Connect and Play Console. The paywall gains trial lines; `PLUS_BANNED_WORDS`
(which bans “trial”) changes with its tests; core keeps trials to 18+, once. Emails: confirmation, reminders, notice.

1. Trial length: 7, 14 or 30 days?
2. On both plans, or the yearly only?
3. Offer it straight after onboarding: yes or no?

Sources, read 26 December 2026: legislation.gov.uk (DMCCA Part 4 Chapter 2, still marked prospective; s.230; Sch 20;
SI 2026/1365, 2026/1275, 2013/3134 reg 37); DBT “Subscription contracts” guidance; CMA207; CAP Code s.3; ASA free
trials notice; Apple Review Guidelines, “Auto-renewable Subscriptions”, App Store Connect Help on introductory
offers, Media Services Terms (UK); Play Console Help “Subscriptions” and “Understanding subscriptions”.
