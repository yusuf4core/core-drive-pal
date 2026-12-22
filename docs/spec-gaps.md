# Spec v2 against main (`099f93a`), open PRs and the plan: 22 December 2026

Status key: **Built** (on main) · **Flag off** · **PR #n** · **Planned (id)** · **Partly** · **Gap** (not built, not planned) · **Dropped** (decision recorded) · **Diff** (built differently; the newer record named).
Paths are relative to the repo root. `m/` = `apps/mobile/src/`, `c/` = `packages/core/src/`.

## Accounts, sign-in, invites, profile

| # | Spec item | Status | Evidence / what is missing |
|---|---|---|---|
| 1 | Email sign-up and reset with 6-digit code, no SMS | Built | `EmailCodeForm`, `c/email-code.ts`, `auth-config.ts` |
| 2 | Google sign-in, iPhone and Android, ID token to `signInWithIdToken` | Built (config gaps) | `m/lib/social-sign-in.ts`, `m/components/SocialSignIn.tsx`, `c/social-sign-in.ts`, `packages/api/tests/social-sign-in.ts`. Gaps: no Android client listed for the EAS upload keystore SHA-1 (preview APKs are signed with it; `GOOGLE_SIGN_IN.md` lists debug and Play app-signing only); consent screen still in Testing (WAITING item 6); on-phone checks not done; iOS client has no Team ID / App Store ID yet |
| 3 | Sign in with Apple on iOS | Flag off | `FEATURES.appleSignIn=false`, `APPLE_SIGN_IN=1` in `app.config.ts`, button and `appleToken()` with nonce built. Missing: see Gaps 1 |
| 4 | Apple token revocation when the account is deleted (Apple 5.1.1(v)) | Gap | No `authorizationCode` kept, no Apple client secret, nothing in `supabase/functions/delete-account` |
| 5 | Sign in with Apple on Android / web | Gap (spec requires iOS only) | Would need Supabase web OAuth with redirect URLs, which `CLAUDE.md` forbids. Owner decision |
| 6 | Profile edits (name, birthday, goal, days, time, height, weight, units, split, experience, equipment, injuries) | Built / Diff | `settings/profile.tsx`, `plan-answers.tsx`, `training.tsx`, `units.tsx`. Birthday becomes support-only in PR #102 |
| 7 | Export my data (JSON) | Built | `export-data` function |
| 8 | Delete my account in app | Built | `settings/account.tsx`, `delete-account` |
| 9 | Sessions persist across devices | Built | Supabase session, `secure-storage.ts` |
| 10 | Invite link and friend code | Built | `invite/[code].tsx`, `squad/add.tsx` |
| 11 | Share cards carry the sharer's invite code | Partly | Only the #95 public page carries it; share images do not |
| 12 | Universal links / App Links | Partly | `apps/site` AASA and assetlinks built; `appleTeamId`/`appStoreId` null in `site.config.json` (Apple account) |
| 13 | Username: suggestion, live check, blocked words | Built | `username-check` function, `c/username.ts` |
| 14 | Username change at most once every 30 days | Gap | `username_changed_at` is stamped, nothing enforces it |
| 15 | Username required | Diff | Skippable (`CLAUDE.md`, newer) |
| 16 | Profile photo with moderation before others see it | Built | `squad` function `setAvatar`, `avatar_status` |
| 17 | Bio, moderated, friends can read | Partly | Set and checked (`squad` `setBio`); nothing lets another member read it (progress file 1g(d)) |

## Onboarding

| # | Spec item | Status | Evidence |
|---|---|---|---|
| 18 | Welcome, “Free to use. No card needed.” | Built | `(auth)/index.tsx`, `c/free-forever.ts` |
| 19 | `?can=CODE` “+10 points waiting” | Gap (spec: once points launch) | `canCode` field always null |
| 20 | Friend's link “Sam invited you” | Built | `WelcomeStep` with `inviteByCode` |
| 21 | Birthday, 16+ gate | Built | `signup.ts`, `DateOfBirthField` |
| 22 | Goal, body response (i), training days/time/split, Your week | Built | `c/onboarding-flow.ts` `ONBOARDING_STEPS` |
| 23 | Best lifts optional, with alternatives | Built | `c/lift-estimates.ts` |
| 24 | Injury question in onboarding | Diff | Moved to Getting started (`CLAUDE.md`, newer) |
| 25 | First log water screen | Dropped | Spec itself and `CLAUDE.md`: Getting started item |
| 26 | Save: Apple, Google, email; health tick with timestamp and version; marketing tick | Built (Apple flag off) | `steps.tsx`, `consents` |
| 27 | Join the group (invite only) | Built | `(onboarding)/join.tsx` |
| 28 | Getting started card | Built / Diff | `c/getting-started.ts`; items follow `CLAUDE.md` (water, username, skipped answers, injuries, session length), not the spec's (health app, reminders, friends, coach) |
| 29 | “Step n of 6” | Diff | 7 question screens (`CLAUDE.md`) |
| 30 | Language picker on Get started and in Settings | Built, hidden | Shows once a second language exists (`docs/languages.md`) |

## Today

| # | Spec item | Status | Evidence |
|---|---|---|---|
| 31 | Header: 4 mark, title, streak, level, notifications bell with unread dot, avatar | Partly | `TabStack.tsx`: streak and avatar. No level, no bell, no notifications list |
| 32 | 4 Cores card, detail sheets, “2 of 4 closed” | Built | `CoreRings`, `core/[id].tsx` |
| 33 | One smart suggestion at a time | Gap | `c/shortcuts.ts` (from the retired web demo) is not used by the app |
| 34 | Next up or rest-day card, never both | Built | `NextUpCard`, `c/next-up.ts` |
| 35 | Resume card if a workout is in progress | Partly | On Train (`train/index.tsx`), not on Today |
| 36 | Group row, “Sam closed Performance”, Train together prompt | Gap | Nothing on Today |
| 37 | Getting started | Built | `GettingStartedCard` |
| 38 | Streak-at-risk nudge in the evening | Planned (P3) | Setting exists; no push or Today card |
| 39 | Greeting by local time | Built | `c/greeting.ts` |
| 40 | Metrics row on Today | Built | `MetricsRow` (#91) |

## Fuel and + Log

| # | Spec item | Status | Evidence |
|---|---|---|---|
| 41 | Calories and macros against targets, meal slots incl. Before/After training | Built | `(tabs)/fuel/index.tsx`, `c/fuel.ts` |
| 42 | Day selector (view other days) | Gap | Fuel shows today only (`fuelDay(log, today)`) |
| 43 | Search: Open Food Facts plus curated UK list | Built | `api/src/off.ts`, `c/foods.ts` |
| 44 | Barcode scan | Built | `log/scan.tsx` |
| 45 | Saved meals, recents, copy yesterday or any meal, quick add | Built | `log/save-meal.tsx`, `log/copy.tsx`, `log/food.tsx` |
| 46 | Editable before saving | Built | `c/portion.ts`, `log/confirm.tsx` |
| 47 | Describe a meal / photo via coach, confirm before save | Built | `log/describe.tsx`, `coach` function |
| 48 | Water 250/500/custom, cans 330 ml, caffeine 16+ | Built | `log/water.tsx` |
| 49 | Collections (High-protein snacks, Before/After training, Under 400 kcal, Halal, Vegetarian) | Gap | Defined in `c/discovery.ts`, no screen uses them |
| 50 | “Was this right?” after a photo or barcode log | Gap | Nothing in app |
| 51 | Diet options (Omnivore…Halal) | Partly | `profiles.diet` and meal ideas use it; no screen sets it |
| 52 | Allergies to avoid in suggestions | Gap | Nothing |
| 53 | Hide numbers | Built | `settings/nutrition.tsx` |
| 54 | + Log: one search for foods, exercises, cardio, quick actions | Partly | Foods, saved meals, exercises; quick actions are tiles |
| 55 | Quick actions incl. Log rest day | Partly | No Log rest day tile (rest day XP exists) |
| 56 | Sheet title “Keep your streak” when at risk | Gap | Title fixed |
| 57 | Every log undoable from a 5-second toast | Partly | Food logs (`data/fuel.ts`); `c/log-undo.ts` unused |
| 58 | 4Core Fuel card and waitlist, 18+ | Built | `c/fuel-waitlist.ts`, `FuelCard` |

## Train, logger, cardio, library, plans, progress

| # | Spec item | Status | Evidence |
|---|---|---|---|
| 59 | Plan: today card, this week, deload marker, Start cardio, Why this plan | Built | `(tabs)/train/index.tsx`, `why-plan.tsx` |
| 60 | Focus collections (No equipment, 20-minute…) with grid/list | Gap | `c/discovery.ts` only |
| 61 | History with share and delete | Built | Train > History |
| 62 | Progress: volume per muscle vs band, PRs, weight trend | Built / Diff | In Profile > Progress (`progress/index.tsx`), not a Train tab |
| 63 | Logger focus view and list view, notes, warm-ups, +15 s, Skip, Discard | Built | `logger/index.tsx` |
| 64 | Start set timing, set saved on tick, reopen after crash, auto-finish 30 min | Built | `c/workout-session.ts`, `live-saves.ts` |
| 65 | Start and end position graphic in focus view | PR #74, #65 | Exercise stills; held on owner answers |
| 66 | Rest timer on the lock screen | PR #86 | Live Activity and Android ongoing notification |
| 67 | Swap, delete set or exercise with Undo, load display rules, safe defaults | Built | `logger/swap.tsx`, `set-row-labels.ts` |
| 68 | Finish summary, How did that feel, share | Built | `c/session-feedback.ts` |
| 69 | Custom exercises, templates | Built | `library/new.tsx`, `templates/*` |
| 70 | Cardio types incl. Swim, HIIT, Skipping, Sport | Partly | Tracker: Run, Walk, Cycle, Row, Intervals, Other; the rest via Log activity |
| 71 | Timer accurate when locked; GPS route | Built | `run/index.tsx`, `gps-recorder.ts` |
| 72 | Live heart rate, steps, calories from watch during cardio | Gap | Nothing |
| 73 | Intervals: work, rest, rounds countdown with sound | Gap | Rules in `c/tracking.ts`; no screen |
| 74 | Cardio finish: HR and zones, splits, PRs | Partly | Splits and PRs; no heart rate |
| 75 | Manual entry for past sessions | Built | `log/activity.tsx` |
| 76 | Exercise detail tabs: Summary chart (metric picker, 1M/3M/1Y/All), body maps, History, How to, Leaderboard | Partly | `library/[id].tsx`: muscles, history list, how-to. No chart, no range, no leaderboard |
| 77 | Library search, muscle chips, filters | Built | `LibraryList.tsx` |
| 78 | Custom plans: edit, build from scratch, from a split | Built | `plan/index.tsx`, `plan/edit.tsx`, `c/plan-editor.ts` |
| 79 | Supersets, duplicate session, live weekly-sets bars, share plan with friends or group | Gap | Not in `plan-editor.ts` |
| 80 | Soft warnings, Back to recommended | Built | `planWarnings`, `recommendedPlan` |
| 81 | Progress photos | Built | `progress/photos/*` |
| 82 | Muscle map, levels, game link | Built | `c/muscle-map.ts`, `strength-standards.ts`, `muscle_level_up` |
| 83 | 4Core percentiles | Gap (spec: once enough users) | |
| 84 | Goal plans and events, own sport sessions | Built | `c/goal-plans.ts`, `plan-engine.ts`, `own-sessions.ts` |
| 85 | Advanced mode, (i) explanations | Built | `TermInfo.tsx`, `c/glossary.ts` |
| 86 | Week starts on | Built | `c/week-start.ts` |
| 87 | Body metrics and wellbeing rules | Built | `c/body-metrics.ts`, `body/*` |
| 88 | Adaptive nutrition | Built / Diff | `c/nutrition-checkin.ts`: 2 weeks of 5 days, 2 weigh-ins, ≤150 kcal (`CLAUDE.md`); the spec's Targets section says 14 days, 6 weigh-ins, ≤5 % |
| 89 | Adaptive training, explains itself | Built | `c/adaptive-training.ts` |

## Music

| # | Spec item | Status | Evidence |
|---|---|---|---|
| 90 | Music card in logger and run screen | Built | `components/music` |
| 91 | Apple Music controls | Flag off | `appleMusicKit`; `modules/apple-music`, `lib/music/apple-music.ts`. Waits MusicKit (Apple account) |
| 92 | Spotify controls | Built (allowlist) / PR #115 removes | Owner decision (progress file 1a) |
| 93 | Android controls for any app | PR #115 | |
| 94 | 4Core playlists | Flag off | `musicPlaylists`; real links from the owner |
| 95 | Remember playlist per session type | Built | `c/music.ts`, `music_preferences` |

## Coach

| # | Spec item | Status | Evidence |
|---|---|---|---|
| 96 | Coach, 10 a day, consent, guardrails, history, clear | Built | `coach/index.tsx`, `coach` function, `c/coach.ts` |
| 97 | Today's briefing (2 to 3 lines) and 4 questions that change with the day | Partly | Starter questions only; no briefing |
| 98 | Photo button in the coach | Partly | Photo is on + Log (Describe), not in the coach |
| 99 | “Guidance, not medical advice” | Built | `coach.json` `notAdvice` |
| 100 | Log by talking | Built | `lib/speech.ts` |
| 101 | Coach sees metrics, explains plan changes | Built | `coach-prompt.ts`, Apply |

## Squad

| # | Spec item | Status | Evidence |
|---|---|---|---|
| 102 | Feed, up to 4 photos, likes, comments, visibility, report/hide | Built | `squad/*`, `squad` function |
| 103 | League, tiers, Monday reset | Built | `c/league-week.ts` |
| 104 | Friends by link and code | Built | `squad/add.tsx` |
| 105 | Friends from contacts (hashed) | Planned (G3) | |
| 106 | Groups, leader, chat | Built | `c/groups.ts`, `group_leader_awards` |
| 107 | Chats: reactions, quick actions, receipts, mute, unread | Built | `c/messages.ts`, `squad/chat/[id].tsx` |
| 108 | Challenges, 1v1 | Built | `c/challenges.ts`, `one-on-one.ts` |
| 109 | Training together | Built | `c/together.ts`, `together/*` |
| 110 | Play fair pledge | Built | `c/play-fair.ts` |

## Profile and settings

| # | Spec item | Status | Evidence |
|---|---|---|---|
| 111 | You: badges with counts, Wrapped, weekly recap | Built | `badges.tsx`, `recap/`, `wrapped/` (#92) |
| 112 | Connected apps: Apple Health or Health Connect, Garmin, Strava | Partly | Strava, Google Health built; HC in PR #84; Apple Health and Garmin not |
| 113 | Notification settings incl. quiet hours | Built | `settings/notifications.tsx` |
| 114 | Morning digest, session reminders, streak at risk actually sent | Planned (P3) | Settings only |
| 115 | Theme Light/Dark/Match, Simple/Advanced, sound, haptics | Built | `settings/appearance.tsx` |
| 116 | Rewards and offers row, “coming soon” | Gap | `c/offers.ts` unused (the Fuel card covers the waitlist) |
| 117 | Support: feedback, site, privacy, terms | Built / PR #100 | Pages on main; #100 makes them match |
| 118 | Gym name on profile (adults) | Gap | Nothing |
| 119 | Subscription, Manage subscription | Partly | Placeholder with Restore (`settings/subscription.tsx`) |

## Sharing, celebrations, game

| # | Spec item | Status | Evidence |
|---|---|---|---|
| 120 | Share cards: summary, muscle map, route, perspective, 4 Cores; two ratios | Built | `c/share-cards.ts`, `share/scene.ts` |
| 121 | Brand, Light or Transparent backgrounds | Partly | Dark, Light and sticker |
| 122 | Share row: Instagram, WhatsApp, Messages, X, More, Copy link, Copy text | Partly | Instagram plus the system sheet; Copy link in #95; no Copy text |
| 123 | Public links with Open Graph, delete a link | PR #95 | Off by flag and server switch; 5 owner decisions |
| 124 | Celebrations | Built | `c/celebrations.ts` |
| 125 | Recap and Wrapped pushes | PR #107 | |
| 126 | XP values per action | Diff | `c/game.ts` `XP_RULES` (meal 10, PR 10, water target 10…) vs spec (5, 20, 2); scoring is versioned forward-only |
| 127 | Streak freeze: earn per 7 days | Built | `game-replay.ts` |
| 128 | Buy a freeze for 200 XP | Gap | `FREEZE_COST_XP` in `c/game.ts`, unreachable |
| 129 | Streak repair (2 cores within 24 h) | Partly | Offer in `c/game.ts` `reconcileStreak`; not shown in the app |
| 130 | Daily and weekly quests | Planned (P4) | Types in `c/game.ts` only |
| 131 | Badges incl. repeatable with counts | Built | `c/badge-list.ts` |

## Integrations and wearables

| # | Spec item | Status | Evidence |
|---|---|---|---|
| 132 | Apple Health read | Planned (L5), blocked | Apple account |
| 133 | Write workouts, water, weight to Apple Health / Health Connect | Gap | `plan-2027.md`: “#84 is read only by design: say if you want it” |
| 134 | Health Connect read | PR #84 | Waits owner's phone test |
| 135 | Google Health (Fitbit, Pixel Watch) | Built | `connections/google-health.ts`, capped at 90 |
| 136 | Strava | Built | `connections/strava.ts`; athlete limit 1 |
| 137 | Garmin | Planned (G9), blocked | Garmin approval |
| 138 | Whoop, Oura | Gap | `plan-2027.md` defers (needs developer accounts) |
| 139 | Apple Watch app | Gap (scoped) | `docs/apple-watch-scope.md` (#87): 7 owner decisions |
| 140 | Preferred source per metric | Gap | No `metric_source_preferences` |
| 141 | Metrics screen | Built | `metrics/*` (#91) |
| 142 | Active calories back into target (18+, off) | Built | `burn_back` |
| 143 | Push on phones | Built, keys missing | `push-send` live; Firebase and APNs (owner) |
| 144 | Home-screen widget | PR #113 | UX changes needed |

## Payments (proposal only: list, do not build)

| # | Spec item | Status |
|---|---|---|
| 145 | 4Core Plus via RevenueCat, 7-day trial, blurred previews, trial reminder | Gap (owner decision, `docs/monetisation-proposal.md`) |
| 146 | Founders Package and cans via Stripe, `entitlements`, orders | Gap (same) |
| 147 | Coach programmes, teams, sponsored challenges | Gap (same) |
| 148 | Can scanning and points | Gap (spec: later) |

## Safety, admin, non-functional

| # | Spec item | Status | Evidence |
|---|---|---|---|
| 149 | Word filter, AI text and image moderation, held items, EXIF strip | Built | `c/moderation.ts`, `safety-words.ts`, `squad` |
| 150 | Contact details blocked under 18, 60 messages an hour | Built | `c/chat.ts`, `squad/messages.ts` |
| 151 | Self-harm note with Samaritans, Shout, Childline | Built | `c/moderation.ts` |
| 152 | Report, block, admin queue (dismiss, delete, suspend) | Built | `settings/moderation.tsx` |
| 153 | Known-image hash matching | Dropped for now | `CLAUDE.md` TODO (revisit before public posts: #95 decision 1) |
| 154 | Under-18 rules enforced in the database | PR #102 | |
| 155 | `/admin`: user counts, issue reports with status and replies, error logs, feature flags | Gap | Only the moderation queue |
| 156 | Offline logging, sync later | Partly | Persisted query cache, replayed food writes, live workout saves; no general write queue verified |
| 157 | Accessibility (WCAG AA, Dynamic Type, labels) | Built, 2 PRs to come | #99, #104, #108, #110 merged; parts 4 and 5 wait for #95 |
| 158 | Languages | Built | `docs/languages.md` |
| 159 | Tablet and foldable layout | Planned (P6) | |
| 160 | Sentry, PostHog | Built, off until keys | `SENTRY_AUTH_TOKEN` left |
| 161 | Analytics events | Built | `ANALYTICS_EVENTS` in `c/account.ts` |
| 162 | Leaderboard integrity | Planned (P5) | |
| 163 | CSV export | Built | #96 |
| 164 | Maestro flows | PR #85 | Needs EAS paid plan |
| 165 | Component tests | Planned (P2) | |
| 166 | Web app (TanStack), Playwright, web “Coming soon” states | Dropped | `CLAUDE.md`: `apps/web` retired |
