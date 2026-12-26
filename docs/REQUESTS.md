# Requests

Everything the owner has asked for, across all sessions. Nothing here gets dropped.

## How this list is kept

- One row per request: the date asked, what was asked (the owner’s words, short), who owns it (which session or
  agent), its status, and the pull request or commit that delivers it.
- Status is one of: not started, in progress, in review, waiting for Yusuf, done.
- Done needs evidence: a merged pull request, a test result or a screenshot. A builder saying so is not enough.
- Every new instruction goes in here before any work starts on it.
- If a later instruction changes an earlier one, the earlier row is updated and says what changed.
- A row is never deleted. Only the owner can mark one dropped.
- If something cannot be done (blocked, against a rule, or needs the owner), the row says so and so does the
  morning summary. Nothing is skipped silently.
- Every session reads this file first: at the start, after any usage-limit pause, and at each hourly check. Before
  any work is called finished, it is checked against this list.
- Each morning summary in `docs/overnight-progress.md` starts with: requests not started, requests stuck for more than
  a day, and anything at risk of being missed.

Owners: “lead” is the lead planner session (it plans; its builder and reviewer agents do the work). “figures
session” is the owner’s other session that makes the exercise figures (pull requests 65 and 74).

The owner’s decisions and set-up steps are in `WAITING_FOR_YUSUF.md`. The record of every step is
`docs/overnight-progress.md` on the branch `claude/4core-overnight-build-8134d3`. The plan is `docs/plan-2027.md` on
the same branch.

## 26 December 2026

| # | Asked | What the owner asked | Owner | Status | Delivered by, and evidence |
|---|---|---|---|---|---|
| 26-01 | 26 Dec | “Exercise library and exercise sheet: one joined-up flow. Start from what exists … Don’t build a second version.” | lead | in progress | Rows 26-02 to 26-09. The one source in core: #243, merged 26 Dec (`fdfdc12`). |
| 26-02 | 26 Dec | “ONE EXERCISE SHEET used everywhere, as a pop-up sheet”: figure at the top, name, equipment, difficulty, muscle map with names, how to do it, cues, mistakes, safety note, your history, alternatives or Swap; “a clean placeholder, never a broken image”. | lead | in review | #251, flag `exerciseSheet` off. Code review asked for changes (a double tap on Swap swaps twice); device check and screenshots still owed. No exercise has numbered steps yet: the sheet shows none (the owner’s decision who writes them). |
| 26-03 | 26 Dec | “IN A WORKOUT … one tap on the exercise name or its thumbnail opens the sheet. Keep ‘How to do it’ in the ‘...’ menu too. The workout, rest timer and Live Activity keep running underneath; nothing is lost on close.” | lead | in review | #251. No workout screen shows a thumbnail today, so the name is the tap. Not yet seen on a device. |
| 26-04 | 26 Dec | “THE LIBRARY, reachable from: Train (as now); Profile: a new ‘Exercise library’ row”; “search and filters: muscle (tapping a muscle on the map filters by it), equipment, movement, difficulty; recent and favourites at the top in the app.” | lead | not started | The rules are in core (#243, merged). The screens are the sheet builder’s second pull request, after #251. |
| 26-05 | 26 Dec | “app.4corefuel.com: a public exercise library (search, filter by muscle and equipment, a page per exercise …, no member data). Generated from the same core data and figures at build time so web and app never differ. Good page titles and descriptions for search. Link ‘Get the app’ on each page.” | lead | in review | #250, site switch `exerciseLibrary` off. Code review passed; UX review’s changes made, confirmation owed. Figures reach the website by one script and a commit after pull request 74 is on main, not by themselves. |
| 26-06 | 26 Dec | “Same data everywhere … Add tests that the app sheet, library and website read the same source.” | lead | in progress | Core source and tests: #243, merged. Website tests in #250, sheet tests in #251, both in review. |
| 26-07 | 26 Dec | “Rules: plain words; British English; under-18 rules …; not-for-launch exercises never appear; accessibility labels; light and dark; first-time-member test of the flow ‘start a workout, open an exercise sheet, swap it, finish’.” | lead | in progress | Checked in each review of #243, #250, #251. The first-time-member test of the whole flow has not been run: it needs #251 on a device. Plans can still pick four not-for-launch exercises (the owner’s decision what plans do). |
| 26-08 | 26 Dec | “New screens and the website library are big changes: build them, put light and dark screenshots on the Ready list, and merge with flags off … Website changes merge from main after review.” | lead | in progress | #250 has its screenshots; #251’s are owed. Neither is merged or on the Ready list yet. |
| 26-09 | 26 Dec | “When PR 65’s figures are approved: swap them in (PR 74), no other change needed.” | figures session, then lead | not started | Waits for pull request 74 to reach main. The sheet and website read figures through one place in core and show a placeholder until then. |
| 26-10 | 26 Dec | “Everyone: last session’s weights, sets and reps on the sheet, also prefilled in the logger.” | lead | in review | #251 (the sheet). The logger already prefills from the last session on main, by the builder’s reading of the code: to be confirmed on a device. |
| 26-11 | 26 Dec | “4Core Plus only: per-exercise progress insights on the sheet … trend over time, best sets and personal records, estimated one-rep max, volume. Free adults see a small Plus preview … Under 18s see neither.” Changed the same day by 26-13 and 26-16. | lead | not started | After #251 and #245. By 26-13 the best set and estimated one-rep max stay free, so Plus adds trend, record history and volume. |
| 26-12 | 26 Dec | “Before building: check whether any per-exercise progress … is shown to free members on main today. If it is, tell me before moving it behind Plus.” | lead | done | Checked and reported to the owner on 26 Dec (recorded in `docs/overnight-progress.md`); his answer is 26-13. |
| 26-13 | 26 Dec | “Keep them free” (the best set and the estimated one-rep max on the exercise sheet). | lead | in review | Kept free in #251; the paywall row in #245 says so. |
| 26-14 | 26 Dec | “Free members keep their progress on the muscle map and everywhere else it is today.” | lead | in progress | Nothing moved in #245 or #251; holds until 26-11 is built and reviewed. |
| 26-15 | 26 Dec | “Add ‘Exercise progress insights’ to the paywall’s feature list.” | lead | in review | #245, flag `plus` off. Code review passed twice; UX review and first-time run owed. |
| 26-16 | 26 Dec | “remove the one-a-day limit on Plus prompts and the once-a-week limit on the streak-freeze line. Offer Plus wherever a Plus feature appears. Keep: never during a workout, never in onboarding, push or email; ‘Not now’ always as easy as ‘See Plus’; no Plus anywhere for under 18s; no fake urgency or countdowns. Update the core rules and tests to match.” Replaces the limits in the request of 24 Dec. | lead | in review | #245. What “Not now” does now is the builder’s reading, for the owner to confirm. |
| 26-17 | 26 Dec | “annual plan shown first and pre-selected on the paywall, with the exact saving.” | lead | in review | #245. Screenshots sent to the owner 26 Dec. |
| 26-18 | 26 Dec | “write me a one-page proposal (no build): a free trial (7 vs 14 vs 30 days) and a skippable trial offer straight after onboarding, with what the UK subscription rules and store rules require for each.” | lead | done | #244, merged 26 Dec (`54f20dd`): `docs/plus-trial-proposal.md`, sent to the owner. Its three questions wait for the owner. |
| 26-19 | 26 Dec | 4Core Fuel: “Logo files … Copy them into the app and site assets …, add the sizes needed, and use them wherever the 4Core Fuel drink is shown … Never recolour or stretch them; keep clear space around them.” | lead | in review | #247 (app, flag `fuelBrandFrom16` off) and #246 (site files). Code and UX review done on #247; confirmation of the fixes owed. Screenshots sent to the owner 26 Dec. |
| 26-20 | 26 Dec | “Every mention of the 4Core Fuel drink links to https://4corefuel.com (opens in the browser from the app).” | lead | in review | #247, #246. For the owner: the linked site makes product claims the card does not, and whether the “4Core cans” lines are the drink. |
| 26-21 | 26 Dec | “Age rule: the drink can be shown to everyone 16+, not just adults … Update the age rule in core, CLAUDE.md, the tests and the spec note.” | lead | waiting for Yusuf | #247 (rule behind the flag), #248 (a migration: waits for the owner), #246 (privacy policy lines: waits for the owner). The spec is the owner’s document: the note to change is listed in #247. |
| 26-22 | 26 Dec | “Keep: no health claims anywhere, nothing about the drink in the coach’s replies, waitlist emails only with explicit consent.” | lead | in review | #247. A gap found on main: the coach could name the drink; closed by #253 (core only), in review. Whether one tap is explicit consent is a question for the solicitor. |
| 26-23 | 26 Dec | “Add to docs/legal-review.md for the solicitor: marketing the drink to 16-17 year olds (creatine, any caffeine content, CAP code rules for food and supplement marketing).” | lead | in review | #247. |
| 26-24 | 26 Dec | 4Core Fuel: “Big design change rules apply: light and dark screenshots to the Ready list, merge flag-off … Site changes from main after review.” | lead | in progress | Screenshots are in #247; not yet merged or on the Ready list. |
| 26-25 | 26 Dec | “The new exercise figures come from the Meshy session via PR 74. Don’t build or change figure assets or exercise-figures-data.ts yourself, and stand down the animation-lead agent.” | lead | done | The animation-lead was never started and is stood down (recorded 26 Dec in `docs/overnight-progress.md`). Code reviews of #243, #250 and #251 each confirm no figure asset or figure data file was added or changed. |
| 26-26 | 26 Dec | “Build the exercise sheet, library and website library against the existing figure data file, so they pick up the new figures automatically.” | lead | in review | #243 (merged), #250, #251. The app picks them up through one place in core; the website needs one script and a commit (see 26-05). |
| 26-27 | 26 Dec | “When the Meshy session tells you PR 74 is on main, merge main into your branches, re-run the tests and the first-time-member check, and send me fresh screenshots.” | lead | not started | Waits for the figures session. |
| 26-28 | 26 Dec | The exercise figures themselves (pull requests 65 and 74). | figures session | in progress | Pull requests 65 and 74 are open. Asked of the other session; listed here so it is not lost. |
| 26-29 | 26 Dec | “the streak icon in the widgets should match the streak icon in the app” | lead | in review | #249: seen on the iPhone simulator, screenshots sent to the owner 26 Dec. Not seen on Android. Code review running; UX review owed. |
| 26-30 | 26 Dec | “STANDING RULE: NOTHING I ASK FOR GETS DROPPED”: keep this file on main; one row per request; done needs evidence; new instructions go in before work starts; add “Every session reads docs/REQUESTS.md first.” to CLAUDE.md; morning summaries start with what is not started, stuck or at risk; never skip silently. | lead | in progress | This file and the CLAUDE.md line: this pull request. Earlier requests (21 to 25 December) are being added from the records before it merges. |
| 26-31 | 26 Dec | “PLUS BRANDING (not built yet: do this first). A 4Core Plus mark … Make 3 options (e.g. ‘4Core Plus’ wordmark, ‘4Core+’ lockup, and the 4 mark with a ‘+’ badge), each in light and dark, at paywall size, badge size … and app-icon-adjacent size. Put them in docs/screenshots/plus-brand/ and on the Ready list for me to choose; don’t use any until I pick.” | lead | not started | First asked on 24 Dec. Three options made then are on main in `docs/screenshots/plus-brand/` (merged with #118), but they are not the three kinds asked for here, are at two sizes only, and the code draws one of them behind the flag before any pick. New options to this brief are next; the code stops drawing a mark until the owner picks. |
| 26-32 | 26 Dec | “Then use the chosen mark on the paywall, Plus badges, the Profile Plus card and Plus previews.” | lead | waiting for Yusuf | Waits for the owner’s pick (26-31). |
| 26-33 | 26 Dec | “WIDER NUTRIENT TRACKING (Plus). Track and show micronutrients beyond the free calories and macros: creatine, potassium, magnesium, sodium, calcium, iron, vitamin D and the other common vitamins and minerals where food data allows.” | lead | not started | |
| 26-34 | 26 Dec | Nutrients: “Data: from Open Food Facts and our UK list where present; show ‘partly tracked’ when logged foods lack the data, never a falsely low total.” | lead | not started | |
| 26-35 | 26 Dec | Nutrients: “Creatine: from supplement logging (add a simple supplement log: name, amount) and from 4Core Fuel cans once can data exists; amount only, no target, no claims about what it does.” | lead | not started | A supplement log needs a new table, so its migration will wait for the owner. |
| 26-36 | 26 Dec | Nutrients: “Minerals and vitamins: shown against UK reference intakes, plain words, no health claims.” | lead | not started | |
| 26-37 | 26 Dec | Nutrients: “Free members see their macros as now plus a Plus preview of the nutrients card (adults only); under 18s see no Plus.” | lead | not started | |
| 26-38 | 26 Dec | Nutrients: “Add it to the paywall feature list.” “Big design change rules: build, screenshots light and dark to the Ready list, merge flag-off.” | lead | not started | |

## 21 to 25 December 2026

Being added from `docs/overnight-progress.md`, `docs/plan-2027.md`, `WAITING_FOR_YUSUF.md` and the pull requests,
each with its evidence, before this file first merges.
