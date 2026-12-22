# History views: what free members see, what Plus adds (M3a, for the owner)

Read-only survey of main at `7cf6a97`. Nothing changed in the repository.

## Decision in one minute

**Recommended rule (member-facing, one sentence):**
“Everything you log stays yours, with every entry, record, photo and export free, and Plus adds 90-day and 1-year trends to Metrics, exercise progress and Fuel, where free shows the last 30 days.”

What it means in practice:

- **Records are never limited** (group C): the workout list, each workout and run, personal bests, benchmarks, progress photos, badges, the export, Squad. Free and Plus are the same.
- **Trend charts** show 30 days free. Plus adds 90 days and 1 year. That covers Metrics, which already shows 30 days, and the charts that don’t exist yet: exercise progress, calorie and macro trends, a 4 Cores calendar.
- **The one chart that shows more than 30 days today is Body metrics**, with up to 1 year of readings. It stays as it is for everyone. It is also the only place a member can see a past body reading: there is no list of readings.
- **Plus changes no calculation.** Muscle levels, the weekly check-in, adaptive training, XP, streaks and the coach read the full history for everyone.

**Alternatives the owner might prefer:**

| Option | What a free member loses compared with today | Free for everyone | Plus unlocks views, not data |
| --- | --- | --- | --- |
| **Recommended**: records unlimited, trend charts 30 days free with Plus at 90 days and 1 year, body chart kept at 1 year | Nothing | True | True |
| **A. Strict 30 days everywhere** (every chart and every list) | Workouts and runs older than 30 days (finding, opening, deleting them), PR marks on them, benchmark results, progress photos older than 30 days, 11 months of the body chart, best set and sessions on each exercise | **Breaks it.** Logging and the workout logger lose the past entries they made. | **Breaks it in effect.** In-app access to your own entries becomes the paid part. Correcting or deleting an old entry would need Plus. |
| **B. 30 days for every trend chart, body chart included**; records unlimited | 11 months of the body chart (weight, muscle, plus body fat and waist for adults). With weekly weigh-ins, 30 days is about 4 dots. Past body readings could then be seen nowhere except the export, unless a free readings list is added. | True | True, if a free readings list is added. Without one, old body readings are only in the export. |
| **C. Nothing existing changes, and only new long-range views are Plus** (no new free 30-day charts) | Nothing today. Free members get no exercise or Fuel trend charts at all. | True | True. Free members just get less of what is built next. |

**When this can still change at no cost:** the app has not launched. Only testers have seen the 1-year body chart, so Option B costs real members nothing if it is decided **before launch**. After launch it becomes taking something away.

## Every view

Key to the groups:

- **A:** 30 days or less today, or no longer range exists yet. Nothing is lost.
- **B:** shows more than 30 days today.
- **C:** a record. Never limited.
- **New:** not built in the app yet.

“Free” in the table means every free member, under 18s included.

| # | View | Screen / file | Today for a free member | Range decided in | Group | Proposed free | Proposed Plus | Under 18s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Metrics (Sleep, Recovery, Activity, Heart) | `app/metrics/index.tsx`, `app/metrics/[area].tsx`, `components/metrics/DayChart.tsx` | Today, a 7-day and 30-day average, a trend against your own 30 days, and a 30-day chart. No range picker. | `WINDOW_DAYS = 30`, `READ_DAYS = 31` in `packages/core/src/metrics.ts`. The query is in `data/metrics.ts` (`listMetricDays` from-to). | A | As today | 90-day and 1-year charts and averages, compare two periods | Yes, without active calories (`metricsFor`) |
| 2 | Body metrics chart (weight, muscle; body fat and waist for adults) | `app/body/index.tsx`, `components/body/TrendChart.tsx` | Every reading in the **last 365 days** as dots, plus a smoothed line. The change a week is over the last 28 days. No picker. | `LOOK_BACK_DAYS = 365` in `apps/mobile/src/data/body.ts` (screen code, not core). `trendChange(..., 28)` is in core. | **B** | Keep 1 year (recommended). Option B: 30 days, plus a free readings list. | Nothing more under the recommended rule. Under Option B: 90 days and 1 year. | Yes, weight and muscle only. No body fat, waist or BMI. |
| 3 | Weight card on Today | `components/today/BodyCards.tsx` | The last **30 readings** (not days), so up to a year back. Off with Show on Today. | `points.slice(-30)` on the screen | B (minor) | As today | Nothing | Yes |
| 4 | Weekly nutrition check-in | `BodyCards.tsx` `CheckInCard`, `app/body/index.tsx`, `packages/core/src/nutrition-checkin.ts` | Uses 15 days of intake and the body readings. Answers kept for 120 days. | `data/body.ts` (`dailyIntake` 15 days, `listCheckIns` 120) | C (safety) | Unchanged | Unchanged | Yes, with the under-18 rules |
| 5 | Workout history list (strength, cardio, GPS runs, walks, rides) | `app/(tabs)/train/index.tsx` History tab, `core/train.ts` `historyRows` | Every finished workout, newest first, **up to the last 200**. No date limit. | `listWorkoutHistory(db, 200)` in `packages/api/src/workouts.ts`, `useWorkoutHistory` in `data/train.ts` | C | Unlimited | Same | Yes |
| 6 | One workout or run (sets, volume, PRs, route, splits, comparison with last time) | `app/workout/[id].tsx` | Any workout in the 200 above | Same | C | Unlimited | Same | Yes. Lift PRs are not recorded under 18 (`canRecordLiftPr`). |
| 7 | Exercise “Your history” (best set, estimated 1RM, sessions, last done) | `app/library/[id].tsx`, `core/exercise-library.ts` `exerciseStats` | All time, within the 200 | Same | C (personal bests) | Unlimited | Same | Yes, **including estimated 1RM** (see under 18s) |
| 8 | Exercise progress charts (heaviest weight, estimated 1RM, set volume, total volume, reps) | **Not in the app.** `core/exercise-progress.ts` has `exerciseTrend` with `1M`, `3M`, `1Y`, `All`, unused by mobile. | Nothing | Core type `ProgressRange` | New | 30 days | 90 days and 1 year (drop or keep `All`: not approved) | Yes, but no heaviest weight or 1RM chart |
| 9 | Benchmarks (last 4 results, best, change since your first) | `app/plan/benchmarks.tsx`, `core/benchmarks.ts` | All time, within the 200 | Same | C (part of plans) | Unlimited | Same | Yes |
| 10 | Muscle map and levels | `app/progress/index.tsx` Muscles, `app/progress/muscle/[region].tsx`, `core/muscle-map.ts` | The **current** level only. It is worked out from best lifts in the last 90 days and from sets over 4 to 8 weeks. There is no levels-over-time view. | `STRENGTH_WINDOW_DAYS = 90`, `MIN_TRAINING_DAYS = 14` in core | C (a status worked out from history, not a history view) | Unchanged | Unchanged. A levels-over-time chart would be new (30 free, 90 days and 1 year Plus). | Yes (the detail shows the lift in kg, see under 18s) |
| 11 | Weekly sets per muscle | `app/progress/index.tsx` This week | This week only | `weekByRegion`, `week-start.ts` | A | As today | A sets-per-muscle-over-time chart would be new: 90 days and 1 year | Yes |
| 12 | Progress photos and Compare | `app/progress/index.tsx` Photos, `app/progress/photos/compare.tsx` | **Every photo ever**, any two days compared | `listProgressPhotos` (no limit) in `packages/api/src/progress.ts` | C (own record, deletable) | Unlimited | Same | Yes |
| 13 | Fuel diary | `app/(tabs)/fuel/index.tsx` | Today only. No past-day diary exists. | `fuelDay(log, today)` | A | A past-day diary, if built, is a record: unlimited | Same | Yes |
| 14 | Copy from a past meal, recents | `app/log/copy.tsx`, `data/fuel.ts` | The last 15 days (up to 300 entries) | `FOOD_DAYS = 15` in `data/fuel.ts` | C (a logging tool, on the Free for everyone list) | As today | Same | Yes |
| 15 | Calorie and macro trends | **None** | Nothing | | New | 30 days | 90 days and 1 year | Yes, without weight-loss framing. Hide numbers respected. |
| 16 | Water, caffeine | Fuel, `app/log/water.tsx` | Today only | `listWater(db, day)` | A | As today | A trend would be new: 90 days and 1 year | Yes. Caffeine rules for under 18s unchanged. |
| 17 | Sleep logging | `app/log/sleep.tsx` | Last night only. History is in Metrics. | | A | As today | Via Metrics | Yes |
| 18 | 4 Cores | `app/core/[id].tsx`, Today rings | Today only. No calendar. | `useTodayCores` | A | A 4 Cores and streak calendar, if built: 30 days | 90 days and 1 year | Yes |
| 19 | Streak | `app/streak.tsx` | Current streak, best ever, freezes | `game_state` | C (game) | Unchanged | Unchanged (Plus freezes are M2) | Yes |
| 20 | XP, level, league, weekly XP | `app/profile.tsx`, `components/squad/LeagueTab.tsx` | Totals, this week, last week’s result | `game_state`, `league-week.ts` | C (game, Play fair) | Unchanged | Unchanged | Yes |
| 21 | Badges | `app/badges.tsx` | Every badge earned, with counts | `listEarnedBadges` | C | Unchanged | Unchanged | Yes |
| 22 | Weekly recap | `app/recap/index.tsx`, `core/recap.ts` | Last week | `recapWeek` | A | As today | Nothing | Yes |
| 23 | Wrapped | `app/wrapped/index.tsx`, `core/wrapped.ts` | Last calendar month (28 to 31 days) | `previousMonth`, `monthRange` | A (one month, treated as 30 days) | As today | Nothing. A year in review would be new and is the owner’s call (paid reports were not approved). | Yes |
| 24 | AI coach context | `supabase/functions/coach/index.ts`, `core/coach.ts`, `coach-prompt.ts` | 14 days of logs (`CONTEXT_DAYS`), 60 days of body readings, the last 8 turns (`HISTORY_TURNS`), the last 50 messages on screen | Edge function and core | C (not a view) | Unchanged | Unchanged. Only the 40 a day changes. The coach never mentions Plus. | Yes, with the coach’s under-18 rules |
| 25 | CSV export | `app/settings/export.tsx`, `core/csv.ts` | All time, this year, or 30 days | `EXPORT_RANGES` in core | C | Unchanged | Unchanged | Yes |
| 26 | Export my data | `settings/account.tsx`, `lib/export-data.ts`, `functions/export-data` | Complete | | C (UK GDPR) | Unchanged | Unchanged | Yes |
| 27 | Squad feed, chats, 1v1s, challenges, groups | `app/squad/*`, `components/squad/*` | Paged back without limit | `listFeed` (before, limit) | C (on the Free for everyone list) | Unchanged | Unchanged | Per the Squad rules |

## Records against views

- **A record** is the member’s own entries, one by one, as the way to find, check, correct or delete them. That covers workouts and runs, photos, PRs and benchmark results, earned badges, the export, and anything that feeds safety (the check-in).
  - Limiting a record would put access to one’s own data behind Plus. That is against “Plus unlocks the longer views, not the data”.
  - Where it is a logging tool, it is also against Free for everyone.
- **A view** is an aggregate over a period: a line or bar chart, averages, a comparison of two periods. Plus may lengthen these.
- **The body chart is both today.** It draws the readings, and there is no list of them.
  - That is why it is kept free at 1 year under the recommended rule.
  - Under Option B, a free “Readings” list would have to come with the 30-day chart, so past readings stay findable.

## Things found along the way (not tier questions, worth the owner’s eye)

1. **The 200-workout cap.** `listWorkoutHistory(db, 200)` means a member who trains 5 times a week can’t reach workouts older than about 9 months in the app. That affects the list, exercise bests, benchmarks and muscle-map inputs.
   - The data is kept and is in the export.
   - This limit is already there, for everyone, and has nothing to do with Plus. Paging the list, free, keeps “records are never limited” true. It should be fixed before the paywall states that rule.
2. **Idea 10 of the monetisation proposal is about the retired web demo.** It says exercise charts with Heaviest weight, Estimated 1RM, Best set volume, Total volume and Reps are “free today”.
   - In the native app they don’t exist: `exercise-progress.ts` is not used by `apps/mobile`.
   - So they are “new” and may get the 30-day free and Plus split. If the owner holds to idea 10’s wording instead, the exercise charts should be free at every range.
3. **Max-lift numbers shown to under 18s.** The library exercise screen shows Estimated 1RM, and the muscle detail shows each lift’s estimated 1RM in kg, at every age.
   - The proposal says no max-lift views for under 18s in any tier. CLAUDE.md states the max-lift rule for the coach, and core already stops lift PRs under 18 (`canRecordLiftPr`).
   - Worth a decision before an exercise 1RM chart is built.

## Under 18s

- They get the full free app and never see Plus. No range picker beyond 30 days, no lock, no price, no locked or blurred preview. When a chart has only one range, the picker is not drawn at all.
- **Group A:** the same as adults.
- **Group B (body chart):** the same 1 year as adults under the recommended rule, for weight and muscle only.
- **Group C:** the same as adults, unlimited.
- **New views:** the 30-day version only.
- **Never shown to under 18s, whatever the tier:**
  - body fat, waist and BMI (`body-metrics.ts`, plus a database trigger)
  - a weight-loss target
  - active calories in Metrics (`metricsFor`)
  - lift PRs (not recorded)
  - in any new exercise chart: Heaviest weight and Estimated 1RM, and point 3 above for the existing screens
  - in any calorie trend: framing around eating less, as the existing nutrition rules already say

## How it would be built (M3)

1. **Core.** Add `packages/core/src/history-window.ts`, or put it in M1’s `plus.ts`:
   - `HISTORY_RANGES = [30, 90, 365]`
   - `historyWindowDays(tier): 30 | 365`
   - `chartRanges({ tier, age })` returns each range with `locked: boolean`. Under 18 it returns `[30]` only, never a locked entry.
   - Tests: free gives 30 with 90 and 365 locked. Plus gives all three. Under 18 gives one range and nothing locked.
   - `metrics.ts` takes the window as an argument instead of the fixed `WINDOW_DAYS` (7 and 30 averages stay). `exerciseTrend` moves from calendar months to these day counts.
2. **Screens that read it:**
   - `metrics/[area].tsx`
   - the new exercise chart (`library/[id].tsx`)
   - the new Fuel trends
   - a future 4 Cores calendar
   - not `body/index.tsx` under the recommended rule
   - Nothing in group C reads it. A test can grep that `historyWindowDays` is imported only by the chart screens.
3. **Queries.** No server-side limit and no RLS change.
   - The data is the member’s own, stays stored, and is in the export anyway. The window only decides how many days a chart asks for: `listMetricDays(from, to)` already takes a range.
   - Plus status comes from M1’s `plus_entitlements`.
   - The window never applies to calculation inputs: muscle map, check-in, adaptive training, game replay, PR detection, benchmarks, coach context.
4. **A locked range.** It appears where a Plus feature is tapped, and nowhere else.
   - On a chart, the picker reads “30 days | 90 days | 1 year”, with a small lock icon on the last two, for adult free members only.
   - Tapping a locked range opens the paywall sheet (price, renewal, cancel, Restore). Closing it returns to the 30-day chart with nothing else changed.
   - No banner, no blurred or sample chart, no repeat prompt, no badge on the tab. Nothing on Today’s weight card, in the coach, while logging, or in a workout or GPS session.
   - Plus is also offered from Profile > Subscription.
