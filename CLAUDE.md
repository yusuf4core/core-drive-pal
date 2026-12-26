# 4Core

4Core is a performance companion for 4Core members: scan cans for points, track food, water and
caffeine, follow a tailored training plan, log workouts and cardio, and compete with friends. Tested
with `bun test`.

It is a monorepo:

- `apps/site`: app.4corefuel.com, a static site (see Site below). The old web demo (`apps/web`) was
  retired in December 2026 and is in git history only. Nothing may import from it.
- `apps/mobile`: the native app (Expo SDK 58, Expo Router, TanStack Query). Reads and writes through
  `packages/api` and renders results from `packages/core`.
- `packages/core`: every pure calculation and rule, with its tests.
- `packages/api`: the typed Supabase client (supabase-js, no React), its scripts and back end tests.
- `supabase`: config, migrations and edge functions for the 4Core back end.

See `AGENTS.md` for module-level ownership rules. Never rewrite pushed history.

Every session reads docs/REQUESTS.md first. It is the single list of everything the owner has asked for: read it at the
start of every session, after any usage-limit pause and at each hourly check; put every new instruction in it before
work starts; check work against it before calling anything finished. Its own first section says how it is kept.

## Commands

```bash
bun install
```

```bash
bun test
```

```bash
bun run build
```

## Mobile

Run these from `apps/mobile`. Copy `.env.example` to `.env` first, with the URL and publishable key
from the root `.env` (never the secret key).

Build and run in the iOS simulator (CocoaPods needs a UTF-8 locale):

```bash
LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 bunx expo run:ios
```

Start Metro for an installed development build:

```bash
bunx expo start --dev-client
```

Typecheck:

```bash
bunx tsc --noEmit
```

Add a package at the version that matches the SDK (if the 24h install guard blocks the newest
patch, pin the previous patch instead of adding an exclusion):

```bash
bunx expo install <package>
```

- Before every store build, work through `docs/RELEASE_CHECKLIST.md` (the app starts and runs with no warnings).
- `ios/` and `android/` are generated from `app.config.ts` and git-ignored. Never edit them by hand.
- Design tokens and base components live in `apps/mobile/src/ui`. Screens use them, not raw colours.
- Keyboard: one behaviour everywhere, from `src/ui/keyboard.tsx` (react-native-keyboard-controller, a native module).
  Scroll with `KeyboardScroll` (`Screen`, `StepFrame` and `SheetScreen` already do): the focused field sits clear above
  the keyboard, and pinned buttons join the form while it is up. Return moves through fields with `useFieldChain`, number
  pads included: from iOS 26 their only key is the floating one `returnKeyType` gives, and before that `NumberPadToolbar`
  adds one (`numberPad` on `StepFrame` and `SheetScreen`). Never a plain ScrollView or React Native's KeyboardAvoidingView
  around a field.
- Sign-up and password reset use a 6-digit email code (`EmailCodeForm`). The emails show only the code,
  with nothing to click, and no auth redirect URLs are allowed. `bun run auth:config` applies the code
  length, branded templates (`packages/api/src/email-templates.ts`) and redirect settings.
- `apps/mobile/tests/copy.test.ts` fails on em dashes or emoji in the mobile source.
- Languages (`docs/languages.md`): every member-facing word is in `packages/core/languages/en-GB/<namespace>.json`, read
  with `t("namespace:key")` (`@/lib/i18n` in the app, `i18n.ts` in core), whole sentences with `{{slots}}` and
  `_one`/`_other` plurals. `tests/hard-coded-text.test.ts` fails on new hard-coded text. Dates and numbers through
  `formatDate`, `formatNumber`, `weekdayName` or `locale()`, never `"en-GB"` written in. Layouts use start and end;
  pointing icons come from `@/ui`. The picker hides while English (UK) is the only language. Profile > Developer >
  Language tools has the pseudo-language and Force right to left in development builds.
- Updates over the air: EAS Update (`docs/updates.md`). Channels `development`, `preview`, `production`, one per build
  profile; runtime version is the native `fingerprint`. Text, language files and JavaScript ship as an update (preview
  first); native changes need a build. Never publish to production without the go-ahead.
- Crash reports: Sentry, only from `src/lib/monitoring.ts`, off without `EXPO_PUBLIC_SENTRY_DSN`. No personal data,
  screenshots, or network and console breadcrumbs. Source maps upload from EAS only with `SENTRY_AUTH_TOKEN` (secret),
  `SENTRY_ORG` and `SENTRY_PROJECT`. Test crash: Profile > Developer in development builds.
- Usage analytics: PostHog, only from `src/lib/analytics.ts` (`tests/analytics-gate.test.ts`), off without
  `EXPO_PUBLIC_POSTHOG_KEY`. Sends only for adults with Usage analytics on (`analyticsSends` in core), only the events in
  `ANALYTICS_EVENTS`, by name, never values.
- Push notifications: rules in `packages/core/src/push.ts` (switches, under 18s, blocks, quiet hours, daily cap of 10,
  where a tap goes), words in `push-text.ts`, sending in the `push-send` edge function, which pg_cron runs every minute
  to drain `notification_queue` through Expo (`bun run push:cron` connects it). The phone side is `src/lib/push.ts`:
  permission is asked, after a one-line primer, only when a member turns a notification on, accepts a friend request
  or taps Turn on notifications in Profile > Notifications, and once per phone, whatever the answer, at the first rest
  timer or (Android only) the first GPS session (`asksForOutsideAlerts` in core, `src/lib/outside-alerts.ts`). An
  iPhone run never asks. Allowing it changes no switch, but an adult's switches that are already on then deliver.
  The token is saved in `devices` and removed on sign-out. Message and photo pushes name only the sender.
  Under 18s get no social or messaging pushes until they turn one on, and never offers. Test: Profile > Developer >
  Send me a test push, or `bun run push:test -- --email <account>`. Android needs `GOOGLE_SERVICES_JSON` and the FCM V1
  key on EAS; iOS needs the APNs key.
- Licences of code the app ships under its own terms (the body diagram) are in `apps/mobile/THIRD_PARTY_NOTICES.md`.
- Google sign-in is native (`@react-native-google-signin/google-signin`), ID token to `signInWithIdToken`
  (`src/lib/social-sign-in.ts`, rules in `packages/core/src/social-sign-in.ts`). A new Google account has no profile
  until `start_profile` makes it from the onboarding answers. From Sign in it is kept, signed in, and the root layout's
  `profile` step sends it through onboarding to finish; it is deleted only if they are under 16 or stop onboarding.
  Same-email password accounts are linked by Supabase. Setup: `apps/mobile/GOOGLE_SIGN_IN.md`. The button shows once
  `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (and on iOS `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`) are set. Apple is behind
  `FEATURES.appleSignIn` and `APPLE_SIGN_IN=1`.
- GPS runs, walks and rides: maths in `packages/core/src/gps-run.ts`, recording in `src/lib/gps-recorder.ts` (a
  background location task, saved on the phone after every change), screens in `src/app/run`. Location is asked for
  only when the first session starts, while-using only. Routes are private; anything shared hides the first and last
  200 m (`trimRouteEnds`). In the simulator use Features > Location > City Run or Freeway Drive. Android maps need
  `EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY`; without it the route is drawn as an outline.
- New users go through onboarding in `src/app/(auth)/index.tsx` before any account. Answers live in
  AsyncStorage until sign-up, then `useSaveOnboarding` saves them through `packages/api`.
- Onboarding asks 7 question screens ("Step n of 7", `stepLabel` in core). Session length is not asked: it comes from
  the goal (`defaultSessionMinutes`, never over 60 under 18). Only the birthday (16+) and the account with its health-data
  tick are required: every other question has Skip (`canSkip`, `skipStep` in core), and so does the username after
  sign-up. A skipped goal or training days gives the Starter plan (More energy, 3 days, under-18 rules), labelled
  `STARTER_LINE`. There is no water screen in onboarding.
- Getting started on Today (`packages/core/src/getting-started.ts`, `components/today/GettingStartedCard.tsx`): the first
  glass of water (+10 XP and the first-day streak), a skipped username, each skipped question, injuries and session
  length. Plan items rebuild the plan (`answerSkippedStep`, `fineTunePlan` in api). Dismissals and a skipped username are
  saved on the account (`settings.getting_started`). The card goes when everything is done or dismissed; plan items stay
  in Train settings (`plan/fine-tune.tsx`). Session length shows what the plan does (`sessionLengthLabel`).
- After sign-in, the root layout sends the member to the first unfinished step on every launch
  (`nextSignedInStep` in core): new password, plan, username (unless skipped), invite, then Today. A missing plan is
  saved from the answers on the phone, or rebuilt from the profile (`regeneratePlanFromProfile`).
- Tabs use Expo Router Native Tabs. + Log is a floating glass button in `src/app/(tabs)/_layout.tsx`.
- Share cards: the words are `packages/core/src/share-cards.ts`, the drawing is `src/components/share/scene.ts`
  (snapshot-tested), and `lib/share-image.ts` saves the SVG at exactly 1080 x 1920 or 1080 x 1350. After changing a
  card on purpose: `bun test tests/share-cards.test.ts -u`. Instagram shows once `EXPO_PUBLIC_META_APP_ID` is set
  and Instagram is on the phone, and always gets the Story size. Never use or store the Meta app secret.
- Music: each app that can be controlled is a `MusicPlayer` (`src/lib/music/types.ts`). On Android, every audio app
  through its media session (`modules/media-controls`, `src/lib/music/media-session.ts`), once the member gives
  notification access after a one-line primer; the listener service reads no notifications. Apple Music on iPhone
  needs `FEATURES.appleMusicKit`. In the simulator, start Metro with `EXPO_PUBLIC_FAKE_MUSIC=1` (or `no-device`).
- No Spotify Web API (Spotify grants it only from 250k monthly users): no sign-in and no client ID, which a test
  checks. Spotify keeps OPEN SPOTIFY and GET SPOTIFY FREE, and on Android is controlled like any other app.
- Squad: rules in `packages/core/src/squad.ts`, `league-week.ts` and `moderation.ts`, calls in `packages/api/src/squad.ts`,
  screens in `src/app/squad` and `src/components/squad`. Posts and comments only go through the `squad` edge function,
  which runs the word filter and strips photo metadata. Food, body and health data never appear in Squad.
- Squad part 2: groups (`groups.ts`), chats (`messages.ts`) and challenges (`challenges.ts`) in core; calls in
  `packages/api/src/groups.ts`, `chats.ts`, `challenges.ts` and `moderation.ts`. Posts, comments, messages and group names
  go through the `squad` edge function: the word filter, then OpenAI `omni-moderation-latest` (secret `OPENAI_API_KEY`).
  The word filter also holds pro-eating-disorder content, extreme weight-cut methods and selling or promoting steroids
  (`safety-words.ts`); eating flags show Beat and Samaritans. Flagged items are held in `held_items`, never posted. Suspected child abuse material is never sent to OpenAI or shown;
  it alerts the team by email (`RESEND_API_KEY`, `MODERATION_ALERT_EMAIL`). Chats are live through Supabase Realtime.
  Challenge progress is written by game-sync. Admins (`bun run admin -- --add <email>`) see Profile > Privacy and safety > Moderation.
- 1v1 challenges: rules in `packages/core/src/one-on-one.ts`, calls in `packages/api/src/one-on-ones.ts`, cards in
  `components/squad/OneOnOneCard.tsx` (all states at `fourcore://dev/one-on-one` in a development build). A friend is
  challenged from their card or Squad > Challenges > New > 1v1: cores closed (4 a day), workouts, perfect days, or steps
  when both have a health app. 7 days from the UK date it is accepted; invites expire after 48 hours. 3 on at a time
  (invites sent count), one per friend, under 18s only with accepted friends once Squad is on, and a block cancels it.
  Only the pair can read it, and only the counts are shared. game-sync writes the scores; the hourly `run_one_on_ones`
  expires invites, queues the halfway push and settles 36 hours after the last day. Both get `challenge_finish`
  (20 XP), the winner also `challenge_win` (30, scoring version 5); a score of 0 earns nothing and losing takes nothing.
- Training together: rules in `packages/core/src/together.ts`, calls in `packages/api/src/together.ts`, screens in
  `src/app/together` and `components/together` (every view at `fourcore://dev/together?view=start`, `strip`, `ride`,
  `pool`, `mixed` or `share`). Train > Train together starts a session with a QR code and a 6-character code; friends
  join by scanning (expo-camera, as the can scanner) or typing it, or from an invite (a friend's card, or "Train
  together?" in a chat, which carries the code). Joining by code is the proof of being together: no location is used.
  Up to 8, friends or group mates only, under 18s only with accepted friends of everyone in it and Squad on, and a
  block takes someone out. Each member logs on their own phone and picks their own activity: strength, GPS (run, walk,
  hike, ride, open-water swim), indoor (pool lengths, row, spin, treadmill) or anything in Log activity. The live strip
  (Supabase Realtime) shows exercise and sets, or time and distance; weights only with Show my weights on, never
  stored otherwise. Swims and rows always show metres. A linked workout of 20 minutes or more earns `train_together`
  (20 XP, once a day, scoring version 6, not in leagues). The share card names only the member. Pushes are queued as
  `nudge` with a `together_invite` or `together_joined` type. The strip uses theme colours (the GPS
  screen excepted); your row comes first and is never cut. A Strava workout shows as "Logged" to others, and only you
  see "Tracked on Strava" (Strava's API Agreement). "Add from watch or app" on your row links a Google Health or Health
  Connect workout, never a Strava one (`importChoices`).
- Play fair pledge: the rule is `packages/core/src/play-fair.ts`, calls in `packages/api/src/play-fair.ts`, the sheet is
  `components/PlayFair.tsx` (preview at `fourcore://dev/play-fair`). One full-screen sheet with one button, once per
  account: on Today from the second day of use after 2 logged sessions, and before a first 1v1 or group (create, join
  or accept), which then carries on. Never while logging, in a workout or GPS session, in onboarding or training
  together. `profiles.play_fair_at` is dated by the server and cannot be unset. It changes no XP, levels or badges.
- Leagues close every Monday at 00:00 UK time: pg_cron calls `run_league_week` hourly, which acts only once a week has ended.
  It must agree with `rankLeague` in core (`test:squad` checks).
- League badges are drawn in `apps/mobile/src/components/league/art.ts` (metals, gemstones, medals, confetti colours).
  The badge on screen and on the share card is the same drawing. The league on show comes from `leagueNow` in core.
- Celebrations: what counts, the order and where they may show are `packages/core/src/celebrations.ts`. `lib/celebrations.ts`
  keeps the queue on the phone and `components/celebrate` shows it, one at a time, never in a live workout. Anything
  animated has a still version for Reduce Motion (`useReduceMotion`). Sound is off until turned on in Display and sound.
- Celebrations never show on the logger route, its finish screen included (`mayCelebrate`): they wait until the member
  is back on a tab or Profile.
- Failed water and food saves take back what they showed: each row goes back to the latest write on it still standing,
  or to what the server has (`rowAfterFailure`, `packages/core/src/optimistic.ts`; wiring in `data/fuel-optimistic.ts`).
- Workout saves never give up while the server cannot answer: rules in `packages/core/src/workout-outbox.ts`, the outbox
  in `src/lib/workout-outbox.ts`, the held list in `src/lib/held-workouts.ts`. A finish is held on the phone until
  `finishWorkout` returns, and sent again on launch, return to the app and reconnect (only for the member signed in).
  Meanwhile Today and History count it, and the finish summary says “Saving”. Only `isRefusalCode` refusals are
  reported (“Not saved”), after 3 refused tries counted apart from the waits. Sign-out clears the held list with the
  saved cache (`clearQueryCache`).
- Event plans (Hybrid race, Functional fitness, Boxing fight camp): phases and missed weeks are
  `packages/core/src/goal-phases.ts`, the plans are `goal-plans.ts`. `useGoalPlanSync` rebuilds the week through the
  `apply_goal_week` database function. Generic names only, no technique coaching and no weight-cut advice.
- Week starts on (Units and formats): `packages/core/src/week-start.ts`. A Sunday start runs the Train week, plan days and
  weekly totals Sunday to Saturday; sessions keep their weekdays, and `planWeek` and leagues stay Monday-based. The day
  it last changed is kept with the units (`weekStartSince`), so a switch mid-week counts the boundary Sunday once.
- AI coach and AI logging: rules in `packages/core/src/coach.ts` (cap, consent, safety, plan changes) and `ai-logging.ts`
  (matching to the food database), the model's instructions in `coach-prompt.ts`, calls in `packages/api/src/coach.ts`,
  screens `src/app/coach` and `src/app/log/describe.tsx`. Only the `coach` edge function talks to OpenAI (secret
  `OPENAI_COACH_API_KEY`, its own key apart from moderation's `OPENAI_API_KEY`, model `OPENAI_COACH_MODEL`, default
  gpt-4.1-mini). 10 uses a day per member across coach, describe and photo (UK date, `claim_ai_use`; 40 with 4Core
  Plus, from `ai_daily_cap` on the server), 4 a minute. At the limit the coach's line is the same for everyone; a free
  adult may see a small 4Core Plus card under it (the owner's rule of 24 December 2026, app UI only: the coach's own
  words, `coach-prompt.ts` and `replyBreaks` never mention Plus, a price or upgrading). Off until the member agrees (`consents` kind `ai_coach`, Profile > Privacy and safety). Sends only what the question needs: never Strava, other members, names
  or photos of them. Every reply passes `replyBreaks` and moderation before it shows; under 18s get no cutting advice,
  max lifts or sessions over 60 minutes. Calories and macros always come from the database. Plan changes only on Apply.
  Test accounts get a fake OpenAI (`supabase/functions/coach/openai.ts`). Speak is `src/lib/speech.ts`
  (expo-speech-recognition, a native module). Wording for legal review: `docs/legal-review.md`.
- 4Core Plus (behind `FEATURES.plus`, off): tiers, prices, paywall and Subscription words in `packages/core/src/plus.ts`;
  where and when it is offered in `plus-offers.ts` (`plusOfferDecision`, the one gate every offer asks, through
  `usePlusOffer` in `src/lib/plus-offers.ts`). Offers: the coach limit card, Profile card, last card of the weekly recap
  and Wrapped, streak freeze line, a Plus feature's preview; `tests/plus-offers.test.ts` fails on any other file that
  shows the mark, opens the paywall or uses offer words. The paywall route (`app/plus.tsx`) and Subscription do not ask
  the gate: each checks the flag and the age itself, and the paywall goes back while a workout, GPS or training together
  session is on (`plusBusy`) and exists only after onboarding. Adults only: under 18s never see Plus anywhere. Offers are
  hidden for Plus members and while it is not yet known (the server row and the store must both have answered, with
  Plus or with none, `plusKnown`; a store that cannot be asked, or is not set up in the build, offers nothing),
  and never during a workout or GPS session, onboarding, logging or training together, in a push or an email. At most one
  unrequested prompt a day (UK date at the moment of deciding; `decideAndRecord` decides and records in one step), the
  streak line at most once in 7 days, Not now as easy as See Plus and closes it for the day; the history (entry names
  and dates only) is kept on the phone and removed on sign-out. An entry tied to a Plus feature shows only once that
  feature is built (`PLUS_BENEFITS`). The paywall shows the free versus Plus list (`PLUS_COMPARISON`) and the exact yearly
  saving; the flag cannot go on while a row is unbuilt or a promise unbacked (`tests/plus-promises.test.ts`). A row
  planned for later (Whoop and Oura) sits below the list under “Coming later” and has no entry point. Training-day
  targets stay free (tests). The mark is `components/plus/mark.ts` (`PLUS_MARK_OPTION`). Previews
  `fourcore://dev/plus?view=…` (add `&age=16` or `&plus=1`). The store only in `src/lib/purchases.ts`.
- 4Core Fuel card (Fuel tab, 18+ only): rule and words `packages/core/src/fuel-waitlist.ts`, calls `packages/api/src/fuel-waitlist.ts`,
  table `fuel_waitlist` (no email kept: read from the account), preview `fourcore://dev/fuel-card`. Described only as a
  ready-to-drink sports drink in development: no health claims and nothing about ingredients (the tests check). No money.
- Free for everyone list: `packages/core/src/free-forever.ts`, on the onboarding plan screen and in `docs/store-listing.md`
  (the tests keep them identical). The welcome line stays “Free to use. No card needed.” Never “forever” in
  member-facing copy (the test checks every language file and the listing).
- Home-screen widget (`packages/core/src/home-widget.ts`, `src/widgets/TodayCores.tsx` for iPhone small and medium,
  `TodayCoresAndroid.tsx` for Android 4 x 2 and 2 x 2, glue `src/lib/home-widget.ts`, `components/HomeWidgetSync.tsx`):
  today's 4 Cores and the streak, never weight, body metrics, food or messages. A tap opens Today. Redrawn when the
  Cores or streak change (so after every log); the iPhone timeline clears the Cores at midnight; sign-out leaves no
  numbers. Props never hold null (App Group storage cannot keep it). Android says “Today” too: each drawing shows the
  Cores at 0 on a later day than the figures' (`homeWidgetForDay`), and `modules/widget-refresh` redraws it without the
  app at midnight (an inexact alarm, within 10 minutes), on a time, time zone or language change, after a restart, and
  on a light or dark switch while 4Core runs. Not running, a switch shows at the next of those or when 4Core opens:
  no periodic update, which would wake the phone all day. `plugins/with-native-fixes.js` adds the picker previews.
- Spoken splits on GPS sessions: words in `packages/core/src/run-cues.ts`, voice and switch in `src/lib/run-cues.ts`
  (expo-speech, a native module), spoken from the background location task. iOS needs the `audio` background mode
  (`app.config.ts`). The switch is on the run screen and in Appearance, kept on the phone, on by default.
- Badges list: `packages/core/src/badge-list.ts`, screen `src/app/badges.tsx` (Profile > Progress > Badges).
- Rest timer and GPS sessions outside the app: words in `packages/core/src/outside-app.ts`, glue in `src/lib/outside-app.ts`.
  iPhone: Live Activities with expo-widgets (`src/widgets/RestActivity.tsx`, `RunActivity.tsx`; `'widget'` functions get
  everything through props, colours included), lock screen and Dynamic Island. Android: `modules/session-notification`
  (Kotlin), an ongoing notification whose chronometer counts by itself; a run takes over the location service's
  notification while recording, and is posted again after every start, pause and resume (`refreshRun`). A run posts at
  once on pause or resume, otherwise at most every 20 s (`runOutsideChanged`). The run notification has Pause (done in
  place by the recorder) or Resume, and Finish; Resume and Finish open the run screen, Finish with its question
  (`runActions`). A run link acts only with this launch's token (`runLinkAction`): any other `fourcore://run?action=`
  only opens the screen. Pause is done in place only on the location service's notification while the app listens,
  else it opens the screen. Rest over on Android: rests up to 2 minutes 45 seconds run as a short foreground service
  (`RestTimerService`, `shortService`: no permission or Play declaration), a fresh one per rest that would not fit the
  running one's window (`restServiceStep`). It posts Rest over at zero with the app away and takes that rest's own
  scheduled alert away (`rest-end-<endsAt>` on Android, `restAlertId`); longer rests, or a service Android stopped,
  get the scheduled alert, which may be late (`restOverDelivery`). Both go when the rest or the session ends. On any sign-out (`src/lib/session-sign-out.ts`, from the auth SIGNED_OUT event) nothing shows outside the app,
  location stops and a run is kept on the phone, paused; deleting the account throws it away. Never weights, routes or food.
- A class or club run is logged from Log a session (`packages/core/src/own-sessions.ts`) and counts for the plan's day.
- Body metrics (`packages/core/src/body-metrics.ts`, screens `src/app/body`, preview `fourcore://dev/body?view=body`,
  `today`, `target`, `add` or `train`, `&age=16` for under 18): weight, body fat, skeletal muscle and waist, one
  reading a day in `body_measurements` (manual beats imported). BMI is worked out, never asked. Under 18s get no body
  fat, waist, BMI or weight-loss target. The database refuses them too: `body_measurements_youth` for readings, and
  `profiles_youth_body` for a profile target below the newest weigh-in (the profile weight when there are none) or with
  a lose goal, checked only when a target is saved or the goal turns to lose, and for profile body fat
  (as `checkTarget` and `metricsFor`). The target sheet shows that refusal as `youthTargetRefusal()` (`YouthTargetError`
  from api). Nothing is ever called ideal. Targets
  below BMI 18.5, 40 kg or faster than 1% a week are refused with the `EATING_HELP` lines. Body fat feeds lean-mass
  targets from scoring version 7.
- Health Connect (Android, read only): `src/lib/health-connect.ts` reads with `react-native-health-connect` (5.x until the
  SDK has React Native 0.89), `plugins/with-health-connect.js` does all the native setup (the package's own plugin is left out): the read
  permissions, the permission delegate, and Health Connect's privacy policy link (`HealthPermissionsRationaleActivity`
  opens `PRIVACY_URL` on every Android version; `tests/health-connect-config.test.ts`). What is read is `HEALTH_CONNECT_READS` in core, never body fat under 18. Settings >
  Connected apps > Health Connect says what is read and why before Android's sheet (preview `fourcore://dev/health-connect`,
  `&age=16`, `&status=needs_install`). A day keeps one reading, best source first (`BODY_SOURCE_RANK`: by hand, Google Health,
  Health Connect); the same session from two apps is one (`collapseSameSessions`). Test: `bun run local:test -- health-connect`.
- Weekly check-in (`nutrition-checkin.ts`): weight trend against logged calories, only with 2 weeks of 5 logged days
  and 2 weigh-ins each. At most 150 kcal a week, never below the safe floor. Apply or Keep, saved in `plan_checkins`;
  calories never change on their own. Adaptive training (`adaptive-training.ts`): lighter sessions after hard weeks,
  low recovery or a break, load held or cut after misses, and fewer days only on the member's tap.
- Our own native code is in `apps/mobile/modules` (Instagram Stories, MusicKit, media controls): a change there needs a new build.
- `react-native-purchases` (the Plus store SDK) stays on version 11 while the app builds iOS with CocoaPods: version 12
  installs on iOS through Swift Package Manager only, and its pod was never published (`tests/purchases-pin.test.ts`).
- Profile (`src/app/profile.tsx`, opened from the profile picture) is also the settings screen: header, Progress, the settings
  groups, Help, Subscription, About and Sign out. There is no separate Settings screen; `/settings` redirects to it.
- Each tab is its own native stack (`TabStack`) with a large title that collapses into a glass bar.
  Tab screens use `<Screen nativeHeader>` and set their title or header items with `Stack.Screen`.

## Site

`apps/site` is app.4corefuel.com: plain HTML in Saira and Geist, light and dark, no framework. Cloudflare
Pages builds it from GitHub on every merge to main (root `apps/site`, command `node build.mjs`, output `dist`).

- `pages/*.html` are the pages, wrapped in the layout in `build.mjs`. `privacy`, `terms` and `delete-account`
  are placeholders for the legal text.
- `/invite/*`, `/group/*` and `/post/*` all show `pages/open.html` (a 200 rewrite in `public/_redirects`, noindex).
  It shows nothing from the link: posts and groups are private.
- `/.well-known/apple-app-site-association` and `assetlinks.json` are written from `site.config.json` (Apple
  Team ID, Android signing fingerprints, store IDs) and served as JSON by `public/_headers`. The link paths
  must match the Android intent filters in `apps/mobile/app.config.ts` (`apps/site/tests` checks).
- The email logo (`/icon-192.png`) is served from here.

Build and preview locally:

```bash
bun run build
```

## Back end

Supabase project, linked with `supabase link`. Credentials live in `.env` (see `.env.example`), never in git.

### Local stack

A branch's migrations and edge functions are tested on this machine, in Docker, never on the live project. Needs
Docker Desktop running (its command line is in `~/.docker/bin`; the scripts add it to `PATH`). The rules are in
`packages/api/scripts/local-guard.ts` (`local-guard.test.ts`):

- Settings go to `.env.local-stack` (git-ignored), written from `supabase status`. Every run is refused unless it
  points at `127.0.0.1` and shares no value with the live `.env`.
- Tests run with `bun --env-file=.env.local-stack`, so Bun never loads `.env`, and every live name is taken out of
  the environment they inherit.
- The Supabase command line reads the root `.env` by itself (an `OPENAI_API_KEY` there would reach the local Studio),
  so it is started with every live name set and empty. Always go through these scripts, not `bunx supabase start`.

Start the stack and apply this branch's migrations to an empty database (also run it after adding a migration):

```bash
bun run local:start
```

Serve this branch's edge functions against it (leave it running in its own terminal):

```bash
bun run functions:local-stack
```

Run any back end test against it (`rls`, `functions`, `squad`, `fuel`, `workouts`, `onboarding`, `game-sync`,
`delete-account`); `functions` needs `functions:local-stack` running, and skips the checks that need live secrets:

```bash
bun run local:test -- rls
```

```bash
bun run local:test -- functions
```

Stop it (the data is kept until the next `local:start`, which resets it):

```bash
bun run local:stop
```

The stack's edge functions gateway serves the folder of the worktree that last ran `supabase start`. After switching
worktrees, run `bun run local:stop` then `bun run local:start`, or `db.functions.invoke` reaches another worktree's code.

Studio for the local stack is at http://127.0.0.1:54323 and caught auth emails at http://127.0.0.1:54324.

### Live project

Apply new migrations (direct Postgres connection):

```bash
bunx supabase db push --remote
```

Apply new migrations over HTTPS, where Postgres is unreachable (records history the same way):

```bash
bun run db:push
```

Regenerate database types after a schema change:

```bash
bun run db:types
```

Deploy the edge functions:

```bash
bun run functions:deploy
```

Apply auth settings and seed the demo member:

```bash
bun run auth:config
```

```bash
bun run db:seed
```

Send auth emails through Resend (only once app.4corefuel.com is verified in Resend; needs `RESEND_API_KEY`):

```bash
bun run auth:smtp -- --domain-verified
```

### Test project

Hosted tests run on the test project `4core-test`, never on live. Its settings are in `.env.test` (git-ignored). Every
`test:*` script below goes through `packages/api/scripts/test-project.ts`, which refuses to start unless the settings
name a project called `4core-test` and share no value with the live `.env` (the account’s access token aside). Each
suite also stops by itself if it is started with live settings (`scripts/not-live.ts`). The rules are in
`packages/api/scripts/test-project-guard.ts` (`test-project-guard.test.ts`).

It was made after the platform stopped granting the API roles on new tables, so it is given live’s privileges:
`bootstrap` sets live’s default privileges (run it before the first `db-push` on a new project), `match-grants` sets
them on tables that already exist, and `compare-grants` proves the two match (live is only read, for privileges).

Bring the test project up to main, from an up-to-date main (`db-push`, `functions-deploy`, `auth-config`, `push-cron` or
`seed`; a generated seed password goes to `apps/mobile/.env.seed-user`, never to the screen):

```bash
bun run test-project -- db-push
```

Prove row level security on every table (creates and deletes two test users):

```bash
bun run test:rls
```

Check the deployed edge functions:

```bash
bun run test:functions
```

Check that game-sync matches `packages/core` for a freshly seeded member (the test seeds and deletes its own):

```bash
bun run test:game-sync
```

Check that saving onboarding answers writes the profile, settings, consents, plan and first drink (seeds and deletes its own member):

```bash
bun run test:onboarding
```

Check Fuel logging through packages/api: batched and replayed food writes, copies, own versions of shared foods,
saved meals and water (seeds and deletes its own member):

```bash
bun run test:fuel
```

Check the workout logger through packages/api: live saves set by set, replays, finish, auto-finish, feedback and
that only finished workouts count in game-sync (seeds and deletes its own member):

```bash
bun run test:workouts
```

Check Squad through packages/api: friends, blocks, posts, comments, reports and a league reset for a test week (seeds
and deletes its own members):

```bash
bun run test:squad
```

Check Google sign-in on the back end: a Google account starts with no profile and `start_profile` makes one (16+
only); with `GOOGLE_ID_TOKEN` set, also that Google links to a password account with the same email (makes and
deletes its own users):

```bash
bun run test:social-sign-in
```

Check the push sender against a fake Expo on this machine (also part of `test:functions`; it drains only the queue rows it marks `local_test`):

```bash
bun run test:push
```

Make a throwaway seeded member on the test project for a simulator run (sign-in details go to
`apps/mobile/.env.sim-user-test`, git-ignored; `-- --two` makes two, Jake and Sam, for Squad; `-- --three` adds Alex,
all friends; `-- --delete` removes them, and the plan engine members `bun run test:sim-engine` makes):

```bash
bun run test:sim-user
```

## Rules

- While more than one session is running, migrations and edge function deploys go to the live back end only from
  main, after a merge (`bun run db:push`, then `bun run functions:deploy`, from an up-to-date main). Never from a
  branch: a deploy from one branch overwrites what another put live. Branches test against the local stack
  (`bun run local:start`, `bun run functions:local-stack`, `bun run local:test -- rls`; see Local stack under Back end),
  never with the live `.env`.
- The test project `4core-test` is shared too, and follows main. Its migrations and functions
  (`bun run test-project -- db-push`, then `functions-deploy`) go only from an up-to-date main after a merge, one
  session at a time, as for live. Never from a branch: branches still test on the local stack.
- All calculations live in `packages/core`. That covers 4 Cores, nutrition targets, training plans
  and sessions, XP, streaks, social rules, tracking maths and share copy. UI code only renders
  results and dispatches events.
- Code in `packages/core` must stay pure: no React, no `window`, `document`, `localStorage` or other
  browser APIs, and no imports from the app. Anything that needs the browser stays in the app.
- Every change to `packages/core` comes with tests.
- The date of birth is set once (sign-up or `start_profile`). A member cannot change, clear or delete it
  (`profiles_a_date_of_birth_lock`, no profile delete policy); `updateProfile` throws `DateOfBirthLockedError`. Support
  corrects it with the service role.
- Every schema change is a new migration in `supabase/migrations`. Never edit the database by hand,
  in the dashboard or with ad hoc SQL. Never edit a migration that has been applied: add a new one.
- Every new table has row level security, own-row policies, and a case in `packages/api/tests/rls.ts`.
  After a schema change, regenerate types; `packages/api/tests/types-agree.ts` must still compile.
- The secret key and access token are for scripts and edge functions only. Apps use the publishable key.
- Game rows (`game_state`, `xp_events`, `user_badges`, `league_members`) are read-only for members.
  Only the `game-sync` edge function writes them, by replaying the member's logs through
  `packages/core/src/game-replay.ts`. Food, water and workout writes in `packages/api` call it.
- Scoring changes are forward-only. A new rule or strength standard is a new version in `packages/core/src/scoring.ts`
  (`scoring.test.mjs` fails otherwise). game-sync passes saved XP events and badges back into the replay, which keeps
  them. League XP is consistency and personal bests, never weight lifted.
- Files that edge functions import from `packages/core` use explicit `.ts` import paths, so Deno can
  bundle them.

## Style

- British English: colour, programme, favourite, metres, organise.
- Short copy. One idea per line, plain words.
- No em dashes. Use a full stop, comma or colon instead.
- Typographic apostrophes and quotes in copy: ’ “ ”, never ' or ". `packages/api/tests/typographic-quotes.test.ts`
  checks the mobile app, core, api and the web confirm page.
- No emoji, in copy or in code.
- "4 Cores" is the feature (Energy, Performance, Hydration, Recovery). "4Core" is the brand.
- Fonts: Saira for display and headings, Geist for body text.

## TODO

- Music on the run screen: the button is on the planned cardio session until the run tracker is built.
- Share: add Copy link once public share links exist.
- Split recap, notifications and group-share into pure core logic and app code. (Workout-session rules now
  live in `packages/core/src/workout-session.ts`.)
- Moderation: hash-matching for known child abuse images (IWF or PhotoDNA) before any photo is stored. Rated low risk
  in the Online Safety Act risk assessment (photos go only to friends and groups). Revisit before public posts, or at
  10,000 members, whichever comes first.
- Mobile onboarding: switch on Sign in with Apple once the Apple account is approved, and join groups from invites.
- Once the Apple developer account is approved and Apple Health is built: restore the Apple Health wording in Nutrition
  (`settings/nutrition.tsx`), Privacy and safety (`settings/privacy.tsx`) and the steps challenge (`squad/challenge/new.tsx`).
