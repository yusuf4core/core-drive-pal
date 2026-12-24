# Design proposals for the owner to approve

Laid out on 24 December 2026 from the owner’s list (`WAITING_FOR_YUSUF.md` on main, sections 5 and 6) and the
comments on each pull request. Every picture is a real screenshot, copied from the PR branches and main into
`img/` so this page still works after the branches are gone.

## How to use this

1. Each section is one proposal: what it does, why, before and after pictures (light, then dark), and a recommendation.
2. Tick one box under “Your call” in each section: Approve, Change (say what), or Drop.
3. Each feature will be merged to main switched off by its flag. Approving here means the flag is switched on.
4. Two have no flag: onboarding (#121) changes the screens directly, and sign-in (#116) is yours to merge by rule.
5. Change means the builder does another round on the branch; Drop means the PR is closed and nothing ships.
6. Nothing here needs Chrome or a console: read this page on GitHub, tick the boxes, and say which you ticked.

## Summary

| # | Proposal | PR | What it does | Recommendation |
|---|---|---|---|---|
| 1 | Onboarding in plain words | [#121](https://github.com/yusuf4core/core-drive-pal/pull/121) | Every onboarding question in plain words, with the same plan from the same answers | Approve, after the decisions in its PR |
| 2 | Today as the coach’s daily brief | [#119](https://github.com/yusuf4core/core-drive-pal/pull/119) | Today opens with up to three things the coach wants done, the 4 Cores below | Approve, fix the known faults before the flag goes on (my reading) |
| 3 | Fuel: see and correct a past day | [#125](https://github.com/yusuf4core/core-drive-pal/pull/125) | A day selector on Fuel: change yesterday, look back 30 days | Approve (my reading) |
| 4 | Cardio intervals timer and zones | [#127](https://github.com/yusuf4core/core-drive-pal/pull/127) | A go, rest, repeat timer for interval sessions | Approve, with the voice on by default (UX reviewer) |
| 5 | Notifications inbox, and the level in the header | [#128](https://github.com/yusuf4core/core-drive-pal/pull/128) | A bell on Today opens the last 7 days of what 4Core sent | Approve the inbox; Drop the level in the header (both reviewers) |
| 6 | Diet setting | [#131](https://github.com/yusuf4core/core-drive-pal/pull/131) | A Diet screen so meal ideas follow what the member eats | Approve, with option b for halal and vegetarian ideas (UX reviewer) |
| 7 | Collections in Fuel and Train | [#140](https://github.com/yusuf4core/core-drive-pal/pull/140) | Small named lists of foods and moves from the coach | Change: the first-time-member re-check asks for two fixes |
| 8 | Plan editor extras | [#142](https://github.com/yusuf4core/core-drive-pal/pull/142) | Copy a session to another day, and a “Sets a week” card | Approve (all three checks passed) |
| 9 | 4Core Plus | [#118](https://github.com/yusuf4core/core-drive-pal/pull/118) | The paywall and Plus screens | Wait: the screens are being changed today |
| 10 | Sign-in screens | [#116](https://github.com/yusuf4core/core-drive-pal/pull/116) | Sign in with Apple behind its flag, Google ready for Android, code-only emails | Yours by rule: four decisions first |
| 11 | Not built: three big changes | none | What the first-time-member run points to | Say which you want built |

A note on the pictures: most “before” pictures are of a made-up member on main, and most “after” pictures are from
the proposal’s development preview with made-up data, so names, numbers, dates and phone sizes differ. Each table
says where that matters.

## 1. Onboarding in plain words (#121)

**What it does:** every onboarding question is asked in plain words, the split question goes, and beginners get “How much to lift” in place of a form of best lifts; the same answers still build the same plan.

**Why:** the first-time-member run on main met “Choose your split”, “small surplus”, “deficit”, “conditioning” and a best-lifts form after choosing “New to it” ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#three-big-changes-the-first-time-member-run-points-to)). On the proposal, the first-time-member test passed ([comment](https://github.com/yusuf4core/core-drive-pal/pull/121#issuecomment-7978451503)) and 45,360 answer sets give 0 plan differences against main ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#121-onboarding-in-plain-words-do-this-one-first)).

**Before and after, light**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/121-onboarding/before-birthday-light.jpg" width="240" alt="Main: birthday in three boxes"> | <img src="img/121-onboarding/after-birthday-light.jpg" width="240" alt="Proposal: birthday in one box, read back in words"> |
| <img src="img/121-onboarding/before-goal-light.jpg" width="240" alt="Main: goal cards with surplus, maintenance and deficit"> | <img src="img/121-onboarding/after-goal-light.jpg" width="240" alt="Proposal: goal cards in plain words"> |
| <img src="img/121-onboarding/before-training-light.jpg" width="240" alt="Main: Choose your split"> | <img src="img/121-onboarding/after-training-light.jpg" width="240" alt="Proposal: days a week, with I don’t train yet, no split"> |
| <img src="img/121-onboarding/before-lifts-light.jpg" width="240" alt="Main: best lifts form shown to a beginner"> | <img src="img/121-onboarding/after-lifts-light.jpg" width="240" alt="Proposal: How much to lift, for a beginner"> |

The light “before” pictures are from the first-time-member run on main of 22 December. The birthday is empty before
and typed in after; the goal list is scrolled before and at the top after.

**Before and after, dark**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/121-onboarding/before-birthday-dark.jpg" width="240" alt="Main: birthday in three boxes, dark"> | <img src="img/121-onboarding/after-birthday-dark.jpg" width="240" alt="Proposal: birthday box with an impossible month, dark"> |
| <img src="img/121-onboarding/before-goal-dark.jpg" width="240" alt="Main: goal cards, dark"> | <img src="img/121-onboarding/after-goal-dark.jpg" width="240" alt="Proposal: goal cards in plain words, dark"> |
| <img src="img/121-onboarding/before-training-dark.jpg" width="240" alt="Main: Choose your split, dark"> | <img src="img/121-onboarding/after-training-dark.jpg" width="240" alt="Proposal: days a week, dark"> |
| <img src="img/121-onboarding/before-lifts-dark.jpg" width="240" alt="Main: best lifts form shown to a beginner, dark"> | <img src="img/121-onboarding/after-lifts-form-dark.jpg" width="240" alt="Proposal: best lifts form for an experienced member, dark"> |

Not like for like: the dark “before” pictures are main today, on the iPhone 17 simulator with a made-up member who
answered “New to it”. The dark “after” birthday shows a mistyped month, and the dark lifts picture is the form an
experienced member sees (a beginner sees the light picture above). The round gear is the development tools button.

**Recommendation:** Approve. The lead’s recommendation is to do this one first: it is every member’s first two minutes ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#three-big-changes-the-first-time-member-run-points-to)); code, UX and first-time-member checks all passed. Decide first the ones that change what members get, numbered in the PR: 2, 4, 6, 7, 12, 13, 14, and 15 (keep main’s three birthday boxes or not).

**Not seen yet:** VoiceOver, Reduce Motion, Android, the real onboarding flow at the current head, paste into the birthday box, the under-18 reps error.

**Your call:** - [ ] Approve  - [ ] Change: ______  - [ ] Drop

## 2. Today as the coach’s daily brief (#119)

**What it does:** Today opens with “From your coach: Here’s your day”, up to three things to do (the session, food, water) each with one button, and the 4 Cores move below it.

**Why:** the whole-app first-time-member run found that Today does not tie Fuel to Train: nothing on it says what to eat or how much is left ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#the-whole-app-first-time-member-run-of-23-december-evening)); a first-time member should not have to read four rings to know what to do next ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#119-today-as-the-coachs-daily-brief)).

**Before and after, light**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/119-today/before-today-light.jpg" width="240" alt="Main: Today with the 4 Cores first"> | <img src="img/119-today/after-first-day-light.jpg" width="240" alt="Proposal: first day brief"> |
| Main shows the same layout on every day (left). | <img src="img/119-today/after-training-day-light.jpg" width="240" alt="Proposal: a training day, before the session"> |
| Main shows the same layout on every day. | <img src="img/119-today/after-rest-day-light.jpg" width="240" alt="Proposal: a rest day"> |
| Main shows the same layout on every day. | <img src="img/119-today/after-all-done-light.jpg" width="240" alt="Proposal: the day’s plan done"> |

**Before and after, dark**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/119-today/before-today-dark.jpg" width="240" alt="Main: Today with the 4 Cores first, dark"> | <img src="img/119-today/after-first-day-dark.jpg" width="240" alt="Proposal: first day brief, dark"> |
| Main shows the same layout on every day. | <img src="img/119-today/after-training-day-dark.jpg" width="240" alt="Proposal: a training day, dark"> |
| Main shows the same layout on every day. | <img src="img/119-today/after-rest-day-dark.jpg" width="240" alt="Proposal: a rest day, dark"> |
| Main shows the same layout on every day. | <img src="img/119-today/after-all-done-dark.jpg" width="240" alt="Proposal: the day’s plan done, dark"> |

Not like for like: “before” is a made-up member on main with the flag off; “after” is the preview route with made-up
data, so it has a back arrow where Today has its header, and different names and numbers.

**Recommendation:** Approve, then fix before the flag goes on what the list names as known and not blocking (a failed food or water load showing a full day’s calories, “Same lunch as yesterday” wrapping on the smallest iPhone, and others in the [list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#119-today-as-the-coachs-daily-brief)). The list records no recommendation; this is my reading of the code and UX passes ([code](https://github.com/yusuf4core/core-drive-pal/pull/119#issuecomment-7990187055), [on screen](https://github.com/yusuf4core/core-drive-pal/pull/119#issuecomment-7991678992)). Decide first: the brief first and the 4 Cores second; whether Next up goes; the day-one water prompt; when food counts as done; what a rest day offers.

**Not seen yet:** live taps on a real member’s day, a real offline load, right to left, VoiceOver, and a first-time-member pass with the flag on.

**Your call:** - [ ] Approve  - [ ] Change: ______  - [ ] Drop

## 3. Fuel: see and correct a past day (#125)

**What it does:** a day selector at the top of Fuel: yesterday can be added to, changed and removed from, and days up to 30 back can be looked at.

**Why:** a member who forgot to log last night’s dinner has no way to add it, so their day and their coach’s view of it stay wrong ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#125-fuel-see-and-correct-a-past-day)). On the proposal the first-time-member test passed all nine tasks with no help ([comment](https://github.com/yusuf4core/core-drive-pal/pull/125#issuecomment-7975442675)).

**Before and after, light**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/125-fuel-past-day/before-fuel-light.jpg" width="240" alt="Main: Fuel with a date line"> | <img src="img/125-fuel-past-day/after-today-light.jpg" width="240" alt="Proposal: Fuel with a day selector, today"> |
| No way to see yesterday on main. | <img src="img/125-fuel-past-day/after-yesterday-light.jpg" width="240" alt="Proposal: yesterday, which can be changed"> |
| No way to see an older day on main. | <img src="img/125-fuel-past-day/after-older-light.jpg" width="240" alt="Proposal: an older day, look only"> |
| + Log on main always logs to today, with no line about it. | <img src="img/125-fuel-past-day/after-plus-log-light.jpg" width="240" alt="Proposal: + Log opened from yesterday"> |

**Before and after, dark**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/125-fuel-past-day/before-fuel-dark.jpg" width="240" alt="Main: Fuel with a date line, dark"> | <img src="img/125-fuel-past-day/after-today-dark.jpg" width="240" alt="Proposal: Fuel with a day selector, dark"> |
| No way to see yesterday on main. | <img src="img/125-fuel-past-day/after-yesterday-dark.jpg" width="240" alt="Proposal: yesterday, dark"> |
| No way to see an older day on main. | <img src="img/125-fuel-past-day/after-older-dark.jpg" width="240" alt="Proposal: an older day, dark"> |
| + Log on main always logs to today, with no line about it. | <img src="img/125-fuel-past-day/after-plus-log-dark.jpg" width="240" alt="Proposal: + Log opened from yesterday, dark"> |

Not like for like: the light “before” is a made-up member on main on 22 December, the dark one a new made-up member
on main today with nothing logged; “after” is the preview route with made-up food, so the numbers differ.

**Recommendation:** Approve. The list records no recommendation; this is my reading of the passes (code [comment](https://github.com/yusuf4core/core-drive-pal/pull/125#issuecomment-7991903391), UX on screen [comment](https://github.com/yusuf4core/core-drive-pal/pull/125#issuecomment-7992999329), first-time member [comment](https://github.com/yusuf4core/core-drive-pal/pull/125#issuecomment-7975442675)). Decide first the 13 decisions numbered in the PR, among them: yesterday’s awards can still be earned during today, how far back (30 days, change yesterday only), and whether to hide the streak line while “Adding to today” shows (the UX reviewer recommends hiding it).

**Not seen yet:** the second tap on the Fuel tab, the real toasts, VoiceOver; a write queued offline for yesterday and sent after it closes is not refused by the server.

**Your call:** - [ ] Approve  - [ ] Change: ______  - [ ] Drop

## 4. Cardio intervals timer and zones (#127)

**What it does:** a go, rest, repeat timer a first-timer can start in two taps, from + Log or a planned interval session, with time in each heart rate zone where a session has heart rate.

**Why:** intervals are already in members’ plans and in + Log’s cardio entry, but the app has no way to run them ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#127-cardio-intervals-timer-and-zones)). The first-time-member re-test passed: 7 taps from Today to a saved session, never lost (same entry).

**Before and after, light**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/127-intervals/before-plus-log-light.jpg" width="240" alt="Main: + Log, where intervals can only be logged afterwards"> | <img src="img/127-intervals/after-setup-light.jpg" width="240" alt="Proposal: intervals setup"> |
| No timer on main. | <img src="img/127-intervals/after-go-light.jpg" width="240" alt="Proposal: Go"> |
| No timer on main. | <img src="img/127-intervals/after-rest-light.jpg" width="240" alt="Proposal: Rest"> |
| No timer on main. | <img src="img/127-intervals/after-finished-light.jpg" width="240" alt="Proposal: rounds done"> |

**Before and after, dark**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/127-intervals/before-plus-log-dark.jpg" width="240" alt="Main: + Log, dark"> | <img src="img/127-intervals/after-setup-dark.jpg" width="240" alt="Proposal: intervals setup, dark"> |
| No timer on main. | <img src="img/127-intervals/after-go-dark.jpg" width="240" alt="Proposal: Go, dark"> |
| No timer on main. | <img src="img/127-intervals/after-rest-dark.jpg" width="240" alt="Proposal: Rest, dark"> |
| No timer on main. | <img src="img/127-intervals/after-finished-dark.jpg" width="240" alt="Proposal: rounds done, dark"> |

Not like for like: the first row compares main’s + Log with the timer’s setup screen, because no picture shows the
new “Intervals timer” tile on + Log. “After” is the preview route with made-up numbers.

**Recommendation:** Approve; the list says it is ready for your decision ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#127-cardio-intervals-timer-and-zones)). Decide first the voice: as built it is silent by default, and the UX reviewer recommends it follow spoken splits alone, so the timer talks by default. Also yours: no buzz or voice on a locked phone (fixing it needs a build), no total cap for adults, zones from 220 less age.

**Not seen yet:** haptic feel, spoken cues, a real VoiceOver pass, the away line and the voice on a real phone.

**Your call:** - [ ] Approve  - [ ] Change: ______  - [ ] Drop

## 5. Notifications inbox, and the level in the header (#128)

**What it does:** a bell on Today opens a list of the last 7 days of what 4Core sent (friend requests, messages, challenges, league results, notes); a second flag shows “Level 7” in Today’s header.

**Why:** a member can see what 4Core sent them after the push has gone ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#128-notifications-inbox-and-the-level-in-the-header)). The first-time-member re-test with both flags on passed ([comment](https://github.com/yusuf4core/core-drive-pal/pull/128#issuecomment-7990679532)).

**Before and after, light**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/128-inbox/before-today-header-light.jpg" width="240" alt="Main: Today header with the streak and profile picture"> | <img src="img/128-inbox/after-bell-light.jpg" width="240" alt="Proposal: a bell with a dot beside the streak"> |
| No inbox on main. | <img src="img/128-inbox/after-inbox-light.jpg" width="240" alt="Proposal: the inbox list"> |
| Main’s header has no level (top row). | <img src="img/128-inbox/after-level-light.jpg" width="240" alt="Proposal: Level 7 in the header"> |

**Before and after, dark**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/128-inbox/before-today-header-dark.jpg" width="240" alt="Main: Today header, dark"> | <img src="img/128-inbox/after-bell-dark.jpg" width="240" alt="Proposal: a bell with a dot, dark"> |
| No inbox on main. | <img src="img/128-inbox/after-inbox-dark.jpg" width="240" alt="Proposal: the inbox list, dark"> |
| Main’s header has no level (top row). | <img src="img/128-inbox/after-level-dark.jpg" width="240" alt="Proposal: Level 7 in the header, dark"> |

Not like for like: “before” is an iPhone 17 with a made-up member on main; “after” is an iPhone SE preview with
made-up rows. The header with the level shows the full greeting because it is scrolled to the top.

**Recommendation:** Approve the inbox; Drop the level in the header. The UX reviewer recommends shipping the inbox, described honestly as Squad and league news, and both reviewers recommend leaving the level off and keeping it on Profile ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#128-notifications-inbox-and-the-level-in-the-header)). Decide first: the bell at the end as built, or at the start beside the coach.

**Not seen yet:** a real push tap, a live VoiceOver read, a first-time-member run at the current head; on Android at the largest font the bell squeezes Today’s title.

**Your call:** - [ ] Approve  - [ ] Change: ______  - [ ] Drop

## 6. Diet setting (#131)

**What it does:** a Diet screen (Omnivore, Pescatarian, Vegetarian, Vegan, Halal) from Nutrition settings and from a quiet line under the ideas in Log food, so meal ideas follow it.

**Why:** meal ideas already follow a diet, but no screen lets a member set one, so every member gets meat and fish ideas today ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#131-diet-setting)).

**Before and after, light**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/131-diet/before-nutrition-light.jpg" width="240" alt="Main: Nutrition settings"> | <img src="img/131-diet/after-nutrition-row-light.jpg" width="240" alt="Proposal: the Diet row and the Log food line"> |
| No diet screen on main. | <img src="img/131-diet/after-picker-light.jpg" width="240" alt="Proposal: the Diet picker, Halal chosen"> |
| No line under the ideas on main. | <img src="img/131-diet/after-log-food-line-light.jpg" width="240" alt="Proposal: These ideas include meat and fish. Set your diet"> |

**Before and after, dark**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/131-diet/before-nutrition-dark.jpg" width="240" alt="Main: Nutrition settings, dark"> | <img src="img/131-diet/after-nutrition-row-dark.jpg" width="240" alt="Proposal: the Diet row, dark"> |
| No diet screen on main. | <img src="img/131-diet/after-picker-dark.jpg" width="240" alt="Proposal: the Diet picker, dark"> |
| No line under the ideas on main. | <img src="img/131-diet/after-log-food-line-dark.jpg" width="240" alt="Proposal: the Log food line, dark"> |

Not like for like: “before” is main’s Nutrition settings on 13 December, at the top of the screen; “after” is the
development preview, which draws the new row and line on their own with made-up values.

**Recommendation:** Approve. The UX reviewer’s final recommendation is to turn the flag on, keep “Not set”, and take option b for halal and vegetarian ideas: leave the Pret bowl, Pret egg pot, Pret porridge and Huel out of both, and the cottage cheese out of halal ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#131-diet-setting)). Option b is not built: decide it first. Also: rename Omnivore to “Everything”, and send the diet to the AI coach in a separate PR.

**Not seen yet:** the real Log food, Nutrition settings and sheet with the flag on, Android, VoiceOver running, and the first-time-member test it still owes.

**Your call:** - [ ] Approve  - [ ] Change: ______  - [ ] Drop

## 7. Collections in Fuel and Train (#140)

**What it does:** a member who does not know what to eat or which moves to do gets a few small named lists from the coach, one tap from Fuel or Train, including ready sessions that can be started.

**Why:** a first-time member does not know what to eat before training or which moves to do at home ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#140-collections-in-fuel-and-train-new-23-december)). The first first-time-member test found problems ([comment](https://github.com/yusuf4core/core-drive-pal/pull/140#issuecomment-8001156853)), and the re-check after five fix rounds came back CHANGES NEEDED ([comment](https://github.com/yusuf4core/core-drive-pal/pull/140#issuecomment-8009855217)).

**Before and after, light**

| Before (main) | After (this proposal) |
|---|---|
| No ideas strip on main. | <img src="img/140-collections/after-strip-light.jpg" width="240" alt="Proposal: Ideas from your coach"> |
| No collections on main. | <img src="img/140-collections/after-snacks-light.jpg" width="240" alt="Proposal: High-protein snacks"> |
| No collections on main. | <img src="img/140-collections/after-dumbbells-light.jpg" width="240" alt="Proposal: Home dumbbells with a ready session"> |
| No ready sessions on main. | <img src="img/140-collections/after-session-light.jpg" width="240" alt="Proposal: Stretch and move session"> |

**Before and after, dark**

| Before (main) | After (this proposal) |
|---|---|
| No ideas strip on main. | <img src="img/140-collections/after-strip-dark.jpg" width="240" alt="Proposal: Ideas from your coach, dark"> |
| No collections on main. | <img src="img/140-collections/after-snacks-dark.jpg" width="240" alt="Proposal: High-protein snacks, dark"> |
| No collections on main. | <img src="img/140-collections/after-dumbbells-dark.jpg" width="240" alt="Proposal: Home dumbbells, dark"> |
| No ready sessions on main. | <img src="img/140-collections/after-session-dark.jpg" width="240" alt="Proposal: Stretch and move session, dark"> |

No picture shows the strip in its place on the real Fuel or Train screen; the first row is the strip as the preview
draws it.

**Recommendation:** Change. The re-check says two things should be fixed before it ships: no how-to during a session (on main’s screens, being fixed on main), and “Ideas from your coach” not explained, since the lists are not the AI coach’s. The lead has not started another round and asks whether you want one ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#140-collections-in-fuel-and-train-new-23-december)). Decide first: (1) where the strips live (the first-time member said nobody would find Train’s strip; the UX reviewer suggests under today’s card on Train); (2) the heading’s words; (3) supplements for under 18s and another brand’s sports drink in “Before training”.

**Not seen yet:** VoiceOver, the hint’s fade under Reduce Motion, the largest text in the first-time-member run, a training day, Android.

**Your call:** - [ ] Approve  - [ ] Change: ______  - [ ] Drop

## 8. Plan editor extras (#142)

**What it does:** under each session in the plan editor, “Copy to another day”; under the sessions, a “Sets a week” card with one bar per muscle group that changes as the member edits.

**Why:** the list records it as a new proposal for the plan editor; its first-time-member re-check passed, with all three verdicts at the same head ([comment](https://github.com/yusuf4core/core-drive-pal/pull/142#issuecomment-8017142034), [list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#142-plan-editor-extras-copy-a-session-to-another-day-and-sets-a-week-new-23-december)).

**Before and after, light**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/142-plan-editor/before-session-light.jpg" width="240" alt="Main: plan editor session, no Copy"> | <img src="img/142-plan-editor/after-session-light.jpg" width="240" alt="Proposal: Copy to another day, and the copied toast"> |
| No copy sheet on main. | <img src="img/142-plan-editor/after-copy-sheet-light.jpg" width="240" alt="Proposal: Copy Monday’s session sheet"> |
| <img src="img/142-plan-editor/before-end-light.jpg" width="240" alt="Main: end of the plan editor, no bars"> | <img src="img/142-plan-editor/after-bars-light.jpg" width="240" alt="Proposal: Sets a week card"> |

**Before and after, dark**

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/142-plan-editor/before-session-dark.jpg" width="240" alt="Main: plan editor session, no Copy, dark"> | <img src="img/142-plan-editor/after-session-dark.jpg" width="240" alt="Proposal: a copied session and its toast, dark"> |
| No copy sheet on main. | <img src="img/142-plan-editor/after-copy-sheet-dark.jpg" width="240" alt="Proposal: copy sheet, dark"> |
| <img src="img/142-plan-editor/before-end-dark.jpg" width="240" alt="Main: end of the plan editor, no bars, dark"> | <img src="img/142-plan-editor/after-bars-dark.jpg" width="240" alt="Proposal: Sets a week card, dark"> |

The light “before” pictures are the branch with its flag off, which the PR shows as main’s editor; the dark “before”
pictures are main today, with a made-up adult member’s plan opened with Edit as your own plan. The dark “after”
pictures are a different member and plan from the light ones.

**Recommendation:** Approve: code, UX and first-time-member checks all passed at the same head, and the list marks it ready for you ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#142-plan-editor-extras-copy-a-session-to-another-day-and-sets-a-week-new-23-december)). Decide first: (1) a this-week-only swap, which the tester reached for (Copy then Save changes every week; a one-off move would be a new feature); (2) where the bars sit, since the card is out of view while sets change. The UX reviewer also leaves whether a full bar reads as “too much”.

**Not seen yet:** VoiceOver, larger text and Reduce Motion in the first-time-member run, Android.

**Your call:** - [ ] Approve  - [ ] Change: ______  - [ ] Drop

## 9. 4Core Plus (#118)

**What it does:** everything behind `FEATURES.plus`: the paywall (£4.99 a month, £37.99 a year), Plus in Profile > Subscription, and the coach’s limit of 40 AI uses a day for Plus.

**Why:** monetisation was approved on 22 December; the paywall and Plus screens are a big design change and money, so they are yours ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#118-4core-plus-stage-1-entitlement-paywall-and-the-coachs-40-a-day-limit)).

**The screens are being changed today**, by the owner’s instruction of 24 December. New screenshots, and 2 or 3
options for the Plus mark, will follow in `docs/screenshots/plus-brand/` on the Plus branch. The pictures below are
the branch as it is before that change.

| Main today | The branch, before today’s change |
|---|---|
| <img src="img/118-plus/main-subscription-light.jpg" width="240" alt="Main: Subscription, Plus coming soon"> | <img src="img/118-plus/branch-subscription-light.jpg" width="240" alt="Branch: Subscription for a free member"> |
| No paywall on main. | <img src="img/118-plus/branch-paywall-light.jpg" width="240" alt="Branch: the paywall"> |
| <img src="img/118-plus/main-subscription-dark.jpg" width="240" alt="Main: Subscription, dark"> | <img src="img/118-plus/branch-subscription-dark.jpg" width="240" alt="Branch: Subscription, dark"> |
| No paywall on main. | <img src="img/118-plus/branch-paywall-dark.jpg" width="240" alt="Branch: the paywall, dark"> |

Main’s picture is from 13 December; the branch’s are its preview route with made-up data.

**Recommendation:** Wait for the changed screens before deciding on them. Already open in the list: approve the paywall and Subscription screens or not; build the four emails next on the Plus branch (recommended); the small design calls in the list entry.

**Not seen yet:** a real or test purchase, the real webhook, restore on a second phone, any Android phone, iPhone purchases, VoiceOver live on the paywall.

**Your call:** - [ ] Approve  - [ ] Change: ______  - [ ] Drop

## 10. Sign-in screens (#116)

**What it does:** Sign in with Apple built fully and switched off (`FEATURES.appleSignIn`), Google sign-in ready for Android, and every auth email code only.

**Why:** every feature in the spec gets built, Sign in with Apple included, while the Apple developer account is in review; sign-in changes wait for the owner ([list entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#116-sign-in-with-apple-behind-its-flag-google-sign-in-ready-for-android-every-auth-email-code-only)).

| Before (main) | After (this proposal) |
|---|---|
| <img src="img/116-sign-in/before-sign-in-light.jpg" width="240" alt="Main: Sign in with Google and email"> | <img src="img/116-sign-in/after-buttons-light.jpg" width="240" alt="Proposal: the sign-in buttons preview"> |
| Main’s delete warning has no Apple line; not pictured. | <img src="img/116-sign-in/after-delete-light.jpg" width="240" alt="Proposal: delete account, Apple asks to confirm"> |
| <img src="img/116-sign-in/before-sign-in-dark.jpg" width="240" alt="Main: Sign in, dark"> | <img src="img/116-sign-in/after-buttons-dark.jpg" width="240" alt="Proposal: the sign-in buttons preview, dark"> |
| Main’s delete warning has no Apple line; not pictured. | <img src="img/116-sign-in/after-delete-dark.jpg" width="240" alt="Proposal: delete account, dark"> |

Not like for like: “before” is main’s Sign in screen on 15 December; “after” is the buttons preview, which draws every
combination (Apple and Google, each alone, neither). With the Apple flag off, Sign in shows Google and no Apple button,
as on main ([comment](https://github.com/yusuf4core/core-drive-pal/pull/116#issuecomment-7992016677)).

**Recommendation:** Yours by rule. Code and on-screen checks passed. Decide first: (1) Secure email change on or off (on is recommended); (2) how Android comes back from Apple; (3) when to switch Apple on; (4) whether the email-change email shows the current address to the new inbox.

**Not seen yet:** a live VoiceOver read, Apple’s native button (it needs a build with Apple on), a real Apple sheet and token, any Android phone.

**Your call:** - [ ] Approve  - [ ] Change: ______  - [ ] Drop

## 11. Not built: three big changes the first-time-member run points to

From the list ([entry](https://github.com/yusuf4core/core-drive-pal/blob/main/WAITING_FOR_YUSUF.md#three-big-changes-the-first-time-member-run-points-to)). Words only: nothing is built for the last two.

- **Onboarding words and questions.** Built as #121 (section 1).
- **Changing the goal.** A beginner looked for the goal under Train > “Edit or switch plan”; it is in Profile > Training > Plan answers, with “Rebuild my plan” two screens below. Proposal: a Goal row on Train’s plan card and the rebuild button pinned. (Train’s layout: big.)
- **A beginner’s first workout.** “New to it” got a “Hard session” of 10 exercises and 15 sets that opens with a machine hack squat. Proposal: a shorter first week for beginners and one plain line per exercise. (Changes the plans members get.)

**Your call (goal row):** - [ ] Build it  - [ ] Change: ______  - [ ] Drop

**Your call (beginner’s first week):** - [ ] Build it  - [ ] Change: ______  - [ ] Drop
