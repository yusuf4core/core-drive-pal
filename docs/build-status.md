# Build status: first release

Audit of 18 December 2026, against the spec v2 and the Expo build plan (both 2 December 2026), `CLAUDE.md` and
`WAITING_FOR_YUSUF.md`. Every line was checked in the code at `e23f9d6` (main): screens in `apps/mobile/src/app`, rules
in `packages/core`, calls in `packages/api`, migrations and edge functions in `supabase`. `bun test`: 3,026 pass, 0 fail.
Back end suites (`test:rls`, `test:functions` and the rest) were not run for this audit; their last results are in
`WAITING_FOR_YUSUF.md`.

Status: **Built**, **Partly**, **Not built**, **Blocked** (waiting on a third party).
Needs: **You** (account, key, approval, content or decision) or **Build** (build time only).

## Onboarding and accounts

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Onboarding, 7 steps, Skip, Starter plan | Built | `(auth)/index.tsx`, `onboarding-flow.ts`, `test:onboarding` | | |
| 16+ birthday gate | Built | `signup.ts`, `DateOfBirthField`, `signup.test.mjs` | | |
| Email sign-up and reset with 6-digit code | Built | `EmailCodeForm`, `email-code.ts`, `auth-config.ts` | Resend SMTP only once the domain is verified (`auth:smtp`) | You: verify domain in Resend |
| Username (skippable) | Built | `(onboarding)/username.tsx`, `username-check` function | | |
| Google sign-in | Built | `social-sign-in.ts`, `test:social-sign-in` | iOS client ID not on EAS, so EAS iOS builds leave it out; simulator check pending | You: say go to copy env vars to EAS |
| Sign in with Apple | Blocked | `FEATURES.appleSignIn = false`, `expo-apple-authentication` installed | Apple developer account; Apple requires it once Google is offered | You: Apple account |
| Invites and deep links | Built | `invite/[code].tsx`, `+native-intent.tsx`, `apps/site` `_redirects`, `deep-links.test.mjs` | `appleTeamId` and `appStoreId` are `null` in `site.config.json`, so iOS universal links do not verify | You: Apple Team ID |
| Getting started card, Play fair pledge | Built | `getting-started.ts`, `PlayFair.tsx`, migrations | | |

## Today

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| 4 Cores rings, core detail | Built | `(today)/index.tsx`, `CoreRings`, `core/[id].tsx`, `cores.test.mjs` | | |
| Streaks, freeze, milestones | Built | `streak.tsx`, `game.ts`, `streak-protection.test.mjs` | | |
| Next up, greeting | Built | `NextUpCard`, `next-up.ts`, `greeting.ts` | | |
| “How this is worked out” sheets | Built | `how/[topic].tsx`, `how-worked-out.ts` | | |
| Home-screen widget | Built (branch `claude/home-widgets`) | `home-widget.ts`, `widgets/TodayCores.tsx`, `TodayCoresAndroid.tsx` | Small and medium, light and dark | You: Android check on your phone; iPhone device build waits for the Apple account |

## Fuel and + Log

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Food search (Open Food Facts + own foods) | Built | `log/food.tsx`, `packages/api/src/off.ts` (user agent set), `test:fuel` | | |
| Barcode scanning | Built | `log/scan.tsx` (expo-camera) | | |
| Saved meals, copy yesterday or a past meal | Built | `log/save-meal.tsx`, `log/copy.tsx`, `test:fuel` | | |
| Quick add calories and macros | Built | `log/index.tsx`, `log/food.tsx` | | |
| Portion and macros editable before saving | Built | `portion.ts`, `log/confirm.tsx` | | |
| Water, one tap | Built | `log/water.tsx`, Today | | |
| Weight, sleep, activity, own sessions | Built | `log/weight.tsx`, `log/sleep.tsx`, `log/activity.tsx`, `log/session.tsx` | | |
| Describe a meal | Built | `log/describe.tsx`, `coach` edge function (`describe`, `photo`), matching in `packages/core/src/ai-logging.ts`; macros from the database only; Describe a workout and meal photos too | Legal review of the privacy wording (`docs/legal-review.md`) | Release in the next native build (Speak needs expo-speech-recognition) |
| Reserve your can card, waitlist | Built (branch) | `fuel-waitlist.ts`, `FuelCard.tsx`, `fuel_waitlist` table | Migration live after merge; Founders Package (paid) not built | You: claims check and terms (`docs/legal-review.md`) |

## Train

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Generated plans (plan engine) | Built | `plan-engine.ts`, `plan/*`, `why-plan.tsx`, `plan-engine.test.mjs` | | |
| Goal plans: Hybrid race, Functional fitness, Boxing camp | Built | `goal-plans.ts`, `goal-phases.ts`, `plan/event.tsx`, `apply_goal_week` | | |
| Run goal plans: 5K, 10K, half, marathon | Built | `plan-engine.ts` run family, `onboarding-flow.ts` | | |
| Custom plans (edit) | Built | `plan/edit.tsx`, `plan-editor.ts` | | |
| Workout logger: set saved on tick, reopen, Start set, auto-finish after 30 min | Built | `logger/index.tsx`, `workout-session.ts` (`AUTO_FINISH_AFTER_MS`), `live-saves.ts`, `test:workouts` | | |
| Swap, finish summary, “How did that feel?” | Built | `logger/swap.tsx`, `session-feedback.ts` | | |
| Rest timer in the app, with an alert when it ends | Built | `lib/rest-timer.ts` (local notification) | | |
| Rest timer on the lock screen (Live Activity) | Built | `src/widgets/RestActivity.tsx` (expo-widgets), Android `modules/session-notification` (countdown and next set), words `outside-app.ts` in core | Simulator only until the Apple account; App Group on the App ID | You: Apple account for a device build |
| Custom exercises | Built | `library/new.tsx`, `custom-exercises.ts`, migration | | |
| Templates | Built | `templates/*`, `workout-templates.ts` | | |
| Exercise library and detail | Built | `library/*`, `exercise-library.ts` | | |
| Train together | Built | `together/*`, `together.ts`, `test:squad` | Push for invites waits on push | |

## Cardio and GPS

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Manual cardio | Built | `log/activity.tsx`, `cardio-entry.ts` | | |
| GPS run, walk, ride with background location | Built | `run/index.tsx`, `gps-recorder.ts`, `gps-run.ts` (auto-pause, splits), background modes in `app.config.ts` | Locked-phone 3 km walk on real phones not yet done | You: device test |
| Audio cues every km | Built (branch) | `run-cues.ts`, `lib/run-cues.ts`, `expo-speech` | Locked-phone test on real phones | You: device test, new build |
| Live Activity for runs | Built | `src/widgets/RunActivity.tsx`; Android takes over the location notification with time, distance and pace | | Device check |
| Route suggestions | Not built | | Post-launch | |

## Health and wearables

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Apple Health | Blocked | No HealthKit package or entitlement; wording swapped to Google Health (TODO in `CLAUDE.md`) | Whole reader, entitlement, usage strings | You: Apple account, then Build |
| Health Connect | Partly | `lib/health-connect.ts`: mapping and writes done, reader stub; `FEATURES.healthConnect = false` | Install `react-native-health-connect`, plugin, reader, Android build, Play declaration with video | Build, then You: Play declaration |
| Google Health (Fitbit, Pixel Watch) | Built | `connections/google-health.ts`, `test:functions` | Testing mode: listed test users only, 7-day tokens; verification before 100 members (capped at 90) | You: add testers; verification later |
| Strava | Built | `connections/strava.ts`, webhook 397930, Powered by Strava | Your end-to-end connect; athlete limit is 1 | You: connect, then apply for a higher limit |
| Garmin | Not built | No code. Help page and terms already name Garmin | OAuth, webhooks, import | You: Garmin approval, then Build |

## Squad

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Feed and photo posts (up to 4, metadata stripped) | Built | `squad/new-post.tsx`, `squad` function, `post-photos` bucket | | |
| League (weekly, Monday reset) | Built | `league-week.ts`, `run_league_week` cron, `test:squad` | | |
| Friends (link, code) | Built | `squad/add.tsx`, `social.ts` | | |
| Find friends from contacts | Not built | No `expo-contacts`, no hashed matching | Post-launch in the plan | Build |
| Groups, chats (Realtime), challenges | Built | `groups.ts`, `messages.ts`, `challenges.ts`, `squad/*`, `test:squad` | | |
| 1v1 challenges | Built | `one-on-one.ts`, `run_one_on_ones` cron | | |
| Training together | Built | See Train | | |

## Moderation and safety

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Word filter, OpenAI text and image moderation, held items | Built | `moderation.ts`, `safety-words.ts`, `_shared/ai-moderation.ts` | | |
| Report and block on posts, comments, chats, profiles | Built | `squad/report.tsx`, `packages/api/src/moderation.ts` | | |
| Review queue for admins | Built | `settings/moderation.tsx`, `bun run admin` | | |
| Known-image hash matching | Not built | TODO in `CLAUDE.md` | Rated low risk until public posts or 10,000 members | |

## Sharing and celebrations

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Share cards, both sizes, Instagram Stories | Built | `share-cards.ts`, `share/scene.ts`, `share-image.ts`, snapshot tests | Instagram shows only with `EXPO_PUBLIC_META_APP_ID` on EAS | You: EAS env vars |
| Public share links, Copy link, Open Graph | Not built | TODO in `CLAUDE.md`; `/post/*` shows a private “open in app” page | Public page, link table, delete link | Build |
| Celebrations (cores, streaks, PRs, group leader) | Built | `celebrations.ts`, `components/celebrate` | | |
| Badges list in Profile | Built (branch) | `badge-list.ts`, `app/badges.tsx` | | |
| Weekly recap | Not built | No screen | Post-launch in the plan | Build |
| Wrapped | Partly | `wrapped.ts` and tests in core | No screens | Build (post-launch in the plan) |

## Progress

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Muscle map, levels, muscle detail, best lifts | Built | `progress/*`, `muscle-map.ts`, `strength-standards.ts` | Bespoke body art (open-source diagram for now) | You: illustrator quote (post-launch) |
| Progress photos: poses, compare, private, reminders | Built | `progress/photos/*`, `PhotoReminderSync`, migration | | |

## Music

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Music card, open your own app | Built | `music/*`, `music.ts` | | |
| 4Core playlists | Blocked | `FEATURES.musicPlaylists = false`; `PLACEHOLDER` links | Real playlist links | You: make playlists |
| Spotify Web API | Removed | Spotify only grants it from 250k monthly users | OPEN SPOTIFY kept; Android controls it through media sessions | |
| Apple Music controls | Blocked | `modules/apple-music`, `FEATURES.appleMusicKit = false` | MusicKit on the App ID | You: Apple account |
| Android controls for any app (media sessions) | Built (branch `claude/media-controls`) | `modules/media-controls`, `lib/music/media-session.ts` | After notification access | You: check on your phone |

## AI coach

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Coach screen, edge function, daily cap, guardrails | Built | `coach/index.tsx`, `coach/consent.tsx`, `supabase/functions/coach`, `ai_uses` and `coach_messages`, rules in `packages/core/src/coach.ts`. 10 uses a day (UK date), 4 a minute, consent, under-18 rules, replies moderated before they show | Legal review (`docs/legal-review.md`) | Release in the next native build |

## Notifications

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Local notifications (rest end, photo reminder) | Built | `rest-timer.ts`, `PhotoReminderSync` | | |
| Notification settings, quiet hours | Built | `settings/notifications.tsx` | | |
| Push | Not built | `devices` table exists but nothing saves a token; `notification_queue` is filled but no `push-send` function or cron | Token save, sender, quiet hours and age rules on the server, deep link on tap | Build, then You: APNs key (Apple account) and Firebase credentials in EAS |

## Payments

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| 4Core Plus (RevenueCat) | Not built | `lib/purchases.ts` returns `"nothing"`; Subscription screen is a placeholder with Restore | SDK, products, `revenuecat-webhook`, entitlements table, paywall, trial reminder | You: store products and RevenueCat account; plan launches free |
| Founders Package (Stripe) | Not built | Only in `offers.ts` copy and privacy text | `create-checkout`, `stripe-webhook`, order record | You: Stripe account, refund terms |
| Reserve your can waitlist | Not built | See Fuel | | |

## Profile, settings, data

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Profile and all settings groups | Built | `profile.tsx`, `settings/*` | | |
| Export my data | Built | `export-data` function, `lib/export-data.ts` | | |
| Delete account in the app | Built | `settings/account.tsx` calls `delete-account`; `apps/site/pages/delete-account.html` | | |
| Report an issue (shake, screenshot) | Built in code | `shake.tsx`, `bug-report` function | Needs the next native build (`expo-sensors`, `view-shot`) | Build |
| Languages, right to left | Built | `docs/languages.md`, `i18n.test.mjs` | | |

## Monitoring, testing, releases

| Feature | Status | Evidence | Missing | Needs |
| --- | --- | --- | --- | --- |
| Sentry | Not built | Not installed | `@sentry/react-native`, source maps from EAS | Build, You: Sentry project and DSN |
| PostHog | Partly | Consent gate in `lib/analytics.ts`, `analytics` consent kind, `analytics-gate.test.ts` | SDK not installed, `track()` sends nothing | Build, You: PostHog project key |
| Unit tests in CI | Built | `.github/workflows/test.yml` (tests, site build, typechecks) | | |
| Component tests | Not built | No React Native Testing Library | | Build |
| Maestro end-to-end | Not built | No flows, no EAS workflow | Onboarding, log water, finish workout, add friend, share | Build |
| EAS builds | Partly | `eas.json` three profiles; dev builds made 15 December | iOS device and store builds need the Apple account; public env vars not on EAS for preview and production | You |
| EAS Update | Built | `runtimeVersion: fingerprint`, update URL, channels per profile, `docs/updates.md` | | |

## Store submission

| Item | Status | Missing | Needs |
| --- | --- | --- | --- |
| Apple developer account, App Store Connect record | Blocked | Approval | You |
| Play Console organisation account | Not checked in code | `playStoreLive: false` | You |
| Privacy, terms, delete-account, help pages | Built | Text is written; `privacy` and `terms` name Garmin, Stripe, RevenueCat, PostHog and Sentry, and help names Apple Health and Garmin, which are not in the app yet. Trim or hold until built | You: legal sign-off |
| App Privacy labels, Data safety form | Not started | | You |
| Health Connect, foreground service, background location declarations with videos | Not started | Needs the Android build with Health Connect | You |
| Screenshots, listing copy, Free for everyone list | Partly | Free for everyone list in onboarding and `docs/store-listing.md` | Rest of the listing, screenshots | You (listing) |
| Review notes and demo account | Not started | `db:seed` makes a demo member | You |

## What blocks a friends beta

1. **EAS env vars for preview and production** (Supabase URL and publishable key, Google client IDs, Meta). A preview build cannot reach the back end without them. You: say go.
2. **Apple developer account** for an iPhone build (TestFlight). Android testers can start on a preview APK now.
3. **Push notifications**: friend requests, chats, 1v1 and train together invites all queue but never arrive. Build.
4. **Sentry**: no crash reports from testers, and gate 3 is “no crash above 0.5%”. Build, plus a DSN from you.
5. **A fresh native build** so shake to report, Rate 4Core and the new splash are in.
6. **Device check of GPS with the phone locked**, on both platforms. You.

## What blocks store submission

1. **Sign in with Apple** (required while Google sign-in is offered) and the Apple Team ID in `site.config.json`.
2. **Apple Health** on iOS and **Health Connect** on Android, both in the first-release scope, with the Play Health Connect declaration.
3. **Lock-screen rest timer** (Live Activity), first-release scope.
4. **AI coach** and **Describe a meal**, first-release scope.
5. **Reserve your can** card and waitlist (Founders Package can follow, but the plan has it in the first release).
6. **Store paperwork**: privacy labels, Data safety, location and foreground service declarations, screenshots, review notes, age rating.
7. **Legal pages that match the app**: privacy, terms and help name services that are not built yet.
8. **Garmin** is in the plan’s scope list but gated on Garmin approval; the plan allows launching without it. Remove it from the help page until it ships.

## Suggested build order for what’s left

1. EAS env vars and a fresh preview build (hours; your go-ahead).
2. Sentry, then PostHog behind the existing consent gate (1 day).
3. Push: save tokens, `push-send` from `notification_queue` with quiet hours and age rules on the server, open the right screen on tap (2 to 3 days).
4. Maestro flows for onboarding, water, workout, friend and share, run on EAS Workflows (1 to 2 days). Start the friends beta on Android here.
5. Health Connect reader and Android build (1 to 2 days), then the Play declaration.
6. AI coach back end with the daily cap (decided: 10 uses a day), then Describe a meal on the same function, then the Coach screen (4 to 6 days).
7. Reserve your can card and waitlist (1 day), Free for everyone list in onboarding (half a day).
8. Once Apple approves: Sign in with Apple, Apple Health, APNs, Team ID, TestFlight (3 to 4 days).
9. Live Activity for the rest timer, Android ongoing timer notification (2 to 3 days).
10. Audio cues on runs, badges list in Profile (1 day).
11. Store paperwork and a legal pass on privacy, terms and help.
12. After launch: RevenueCat and Stripe (build during beta, switch on around month 3), public share links, Wrapped and weekly recap screens, contacts, Garmin once approved.
