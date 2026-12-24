# Store submission pack

Drafts of what goes into App Store Connect and Google Play Console, for Yusuf to copy across. Nothing here has been
submitted, no account was opened and no terms were accepted.

Each answer names the code that proves it. “Unverified” means it could not be checked in the repo, so check it before
filing. Store questionnaires change often: check every answer against the wording of the live form on the day you
file. No question numbers are given on purpose.

Checked against `main` at `c7d3fac` (21 December 2026), plus pull request #84 (Health Connect, not merged) where
marked. Rechecked after review against `main` at `7e2398f` (after #89 and #90).

## Contents

1. Apple App Privacy labels
2. Google Play Data safety form
3. Play declarations
4. Age rating
5. App Review notes
6. Screenshot list
7. Listing text gaps
8. Open questions for Yusuf

## Facts this pack rests on

| Fact | Where it is proved |
| --- | --- |
| No ads, no tracking, no ad SDK, no IDFA | No ad SDK in `apps/mobile/package.json`. PostHog runs with `personProfiles: "never"`, `disableGeoip`, memory persistence, no lifecycle events (`apps/mobile/src/lib/analytics.ts`) |
| Nothing is sold | `apps/mobile/src/lib/purchases.ts` (`restorePurchases` returns “nothing”), terms “Nothing is sold in the app” |
| 16+ only | `profiles_minimum_age` check and the sign-up trigger in `supabase/migrations/20261203110000_row_level_security.sql` |
| Account deletion in the app | Profile > Account > Delete account (`apps/mobile/src/app/settings/account.tsx`), the `delete-account` edge function |
| Data export in the app | Profile > Account > Export my data, the `export-data` edge function |
| Web deletion path | https://app.4corefuel.com/delete-account (`apps/site/pages/delete-account.html`) |
| Everything in transit is HTTPS | Supabase client, `https://eu.i.posthog.com`, Open Food Facts `https://world.openfoodfacts.org`, Sentry DSN (Unverified: the DSN is an EAS variable, not read here) |
| Crash reports carry no personal data | `apps/mobile/src/lib/monitoring.ts`: `sendDefaultPii: false`, no screenshots, no view hierarchy, no traces, only navigation breadcrumbs named by route template (no params, URLs or taps; the Android native SDK's own tap breadcrumbs are off with `io.sentry.breadcrumbs.user-interaction` set to false in the manifest, `apps/mobile/plugins/with-native-fixes.js`), error messages with emails, quoted values, URLs and ids taken out, `event.user`, `event.request` and `event.extra` deleted (`packages/core/src/crash-report.ts`). Unverified: whether Sentry stores the sender’s IP on its side (section 8 item 12) |
| Analytics only for adults who turn it on | `apps/mobile/src/lib/analytics.ts`, `analyticsSends` in core, only the 17 names in `ANALYTICS_EVENTS` (`packages/core/src/account.ts`), The app adds no properties except a permission prompt’s name and answer (`analyticsProperties` in `account.ts`). Since #97 the PostHog SDK’s device details are off: the client is set up only by `analyticsClientOptions` in `account.ts` (`customAppProperties` is the app version alone) and `analyticsBeforeSend` keeps only `$app_version`, `$geoip_disable` and the prompt’s two words, so an event carries its name, the random ID, its own UUID and time, and the app version. No device model, OS, locale, time zone, screen size or session. The requests still reach PostHog from the phone’s IP address, and the SDK makes one remote config request at start (IP and User-Agent only). Unverified: whether PostHog keeps the IP and runs GeoIP despite `$geoip_disable`; that is a PostHog project setting for Yusuf (section 8 item 12) |

### What other members and outside services can see

Several answers below depend on this. Each line is what the code does today.

| What | Who sees or gets it | Only when |
| --- | --- | --- |
| First name, username, photo, streak, level, league and weekly XP, and the workouts the member posts | Friends | Always, once they are friends (`public_profiles` view; the app’s own line, `screens.json` `friendsSeeYourFirstName`) |
| First name and photo; group mates also see username, level, streak and weekly XP; Train together members also see the live activity, exercise, sets, time and distance (weights only with Show my weights on, `show_weights` in `20261231120000_together.sql`) | Group mates, and anyone the member is in a chat, challenge or Train together session with | While they share the group, chat, challenge or session (`group_detail` in `20261219100000_groups.sql`; first name and photo in the chats, challenges and `together` migrations) |
| First name, username and photo | Anyone who searches the exact username or a prefix of it | Only members with Squad on, not blocked, and findable or already connected; under 18s only on an exact username (`search_members` in `20261228090000_who_can_find_me.sql`) |
| Username and weekly XP | Others in the same league | With Hide me in leagues on, they see “Member” instead of the username |
| Steps from Google Health or Health Connect (#84), as the 1v1 score (the week’s step total, each day capped) | The one opponent | In a steps 1v1 that both friends agreed to, and that needs both to have a health app connected (`one-on-one.ts`; `_shared/game-sync.ts` reads `daily_health.steps` only while a steps 1v1 is live) |
| A Google Health or Health Connect workout, with its time, distance and pace (or speed or split) | The members of that Train together session (friends or group mates) | Only a workout the member chooses to link with Add from watch or app, never a Strava one (`importChoices`, `summaryLines` in `together.ts`). The server also returns the source name (for example “Google Health”) to the other members’ phones, though no screen shows it; Strava is blanked for everyone but its owner (`20261231130000_together_strava_private.sql`) |
| The question itself and recent chat turns; age group, goal, experience, equipment, training days, targets and the plan; food and water totals, sleep hours, workout titles and minutes; on food questions weight, weight trend, body fat, skeletal muscle, waist, target weight and date, and the week’s check-in. Imported readings included. For AI logging, the meal description or photo | OpenAI, through the `coach` function | Only after the member agrees to the AI coach (`consents` kind `ai_coach`), and only for what a question needs (`coach/index.ts` `loadBody`, `loadDays`; `coachBodyLines` in `coach-prompt.ts` decides what body figures go: only the weight trend’s direction with Hide numbers on, and for under 18s the direction and skeletal muscle only). Never Strava data (see section 8 item 1) |
| Posts (title, caption, and the workout and exercise names on them), comments, messages, group names and descriptions, bios, post photos and profile photos | OpenAI’s moderation model (`omni-moderation-latest`) | Everything a member posts, sends or puts on their profile, for every member: bios and profile photos even with Squad off. Not optional, and not tied to the AI coach agreement (`squad/common.ts` `checkWords`; `squad/index.ts` `addPost`, `createGroup`, `setBio`, and `checkImageWithAi` in `addPost` and `setAvatar`) |

In the app, food, body measurements, weight and sleep are not shown to other members. Steps and linked workouts can be, as above. A share card goes only where the member sends it.

## 1. Apple App Privacy labels

App Store Connect > App Privacy. Answer “Yes, we collect data from this app”.

Tracking: **No** for every type. 4Core has no ads, no data broker and no third-party advertising SDK, and does not
link its data with other companies’ data. No App Tracking Transparency prompt is needed.

Apple counts data as collected when it leaves the phone and is kept longer than needed to answer the request in real
time. Data handled only on the phone, or answered in real time and not kept, is not collected.

### Collected

| Apple data type | Linked to the member | Tracking | Purposes | Proof in the repo |
| --- | --- | --- | --- | --- |
| Contact info: Name | Yes | No | App Functionality | `profiles.first_name` (`20261203100000_identity.sql`); Google sign-in passes a name |
| Contact info: Email address | Yes | No | App Functionality; Developer’s Advertising or Marketing (only with the offers tick, `notification_settings.offers`, and the 4Core Fuel waitlist, which reads the account email) | Supabase Auth; `fuel_waitlist` keeps no email (`packages/core/src/fuel-waitlist.ts`) |
| Health and fitness: Health | Yes | No | App Functionality; Product Personalisation (plans and targets are worked out from it) | `profiles` (sex, height, weight), `weigh_ins`, `body_measurements` (body fat, muscle, waist), `sleep_logs`, `daily_health` (resting heart rate, HRV), `progress_photos`, `plan_checkins`; Google Health imports through the `connections` edge function, with the link kept in `health_connections` and its tokens in `health_tokens` |
| Health and fitness: Fitness | Yes | No | App Functionality; Product Personalisation | `workouts`, `workout_sets`, `cardio_sessions`, `personal_records`, `session_feedback`, `food_logs`, `water_logs`, `daily_health` (steps, active energy); Strava and Google Health imports (`supabase/functions/connections`) |
| Location: Precise location | Yes | No | App Functionality | GPS route points saved in `cardio_sessions.route` (`20261203100200_training.sql`), recorded by `src/lib/gps-recorder.ts` only during a session |
| User content: Photos or videos | Yes | No | App Functionality | Buckets `avatars`, `progress-photos`, `post-photos`, `bug-screenshots`; post photos and profile photos go to OpenAI moderation before anyone sees them; meal photos sent through the `coach` function to OpenAI (not stored by 4Core, but OpenAI may keep them, so declare them; the privacy page says up to 30 days, which is OpenAI’s policy and Unverified here: check the data processing agreement) |
| User content: Emails or text messages | Yes | No | App Functionality | In-app chats (`messages`, `chats`, through the `squad` function, which sends every message to OpenAI moderation). Apple’s wording is about email and SMS; declaring in-app chat here is the cautious choice |
| User content: Customer support | Yes | No | App Functionality | `bug_reports` and `feedback`, emailed to support by the `bug-report` function |
| User content: Other user content | Yes | No | App Functionality | `posts`, `post_comments`, profile `bio`, `coach_messages`, `custom_exercises`, `groups` names and descriptions, `reports`. Posts (with the workout and exercise names on them), comments, group names and descriptions, and bios go to OpenAI moderation |
| Identifiers: User ID | Yes | No | App Functionality | Supabase user ID, `profiles.username` |
| Identifiers: Device ID | Yes | No | App Functionality | Push token in `devices.push_token` (saved on launch whenever the phone has allowed notifications, whichever prompt allowed them; removed on sign-out; `registerThisPhone` in `src/lib/push.ts`) |
| Identifiers: Device ID | No | No | Analytics | PostHog’s random ID (`4core.analytics.id`), made only after an adult turns Usage analytics on, deleted when turned off (`src/lib/analytics.ts`, `ID_KEY`) |
| Usage data: Product interaction | No | No | Analytics | PostHog, the 17 event names in `ANALYTICS_EVENTS`, adults with consent only |
| Usage data: Product interaction | No | No | App Functionality | Sentry navigation breadcrumbs (which screens, by route template), attached only to a crash report |
| Diagnostics: Crash data | No | No | App Functionality | Sentry (`src/lib/monitoring.ts`), user and request removed in `beforeSend`. Sentry’s automatic session tracking is on by default and not turned off in `monitoring.ts`, so it also sends a session ping on each launch, even with no crash. Unverified: exactly what the ping carries |
| Diagnostics: Other diagnostic data | Yes | No | App Functionality | `bug_reports.app_version`, `build`, `device`, `os`, `screen`; `devices.app_version`, `platform`. PostHog events also carry the app version (since #97 nothing else about the device). Unverified for Yusuf: whether Apple counts an app version alone as diagnostic data for Analytics; if it does, add an Analytics, not linked, row here |
| Other data | Yes | No | App Functionality | `profiles.date_of_birth` (age rules), onboarding answers (goal, experience, equipment, training days), `music_preferences` (the music app and playlist chosen for each session type) |

When Apple asks whether each type is “used to track you”: No, for all.

### Not collected

| Apple data type | Why not |
| --- | --- |
| Contact info: Phone number, Physical address, Other contact info | No column for them in any migration |
| Health records (clinical) | Not read. Apple Health (HealthKit) is not built (`FEATURES`, TODO in `CLAUDE.md`) |
| Financial info, Purchases | Nothing is sold (`src/lib/purchases.ts`). The Fuel waitlist takes no money |
| Sensitive info | Nothing about race, religion, politics, sexual orientation, union membership or biometrics is asked |
| Contacts | No contacts permission or package. Contact matching (plan item G3) is not built. Change this answer when it ships |
| User content: Audio data | Speak uses the phone’s speech recognition (`src/lib/speech.ts`, expo-speech-recognition). 4Core never receives the audio: only the words, and only when the member sends them. On-device recognition is not forced, so Apple’s or Google’s speech service may process the audio on its own servers. Unverified: what each platform does with it. Not collected by 4Core either way |
| User content: Gameplay content | XP, levels and leagues are worked out from logs by `game-sync`; no saved game content is uploaded |
| Browsing history | No web views that record browsing |
| Search history | Open Food Facts searches go from the phone to Open Food Facts and are answered in real time. 4Core does not keep search words in its database (`packages/api/src/off.ts`). Unverified: whether Open Food Facts logs them, and searches of 4Core’s own food table reach Supabase as request URLs, which Supabase’s API logs keep for a few days (section 8 item 12) |
| Usage data: Advertising data | No ads |
| Diagnostics: Performance data | Sentry `tracesSampleRate: 0`; no performance traces |

### Notes for the Apple form

- Sentry and PostHog are “not linked”: no user ID is set (`delete event.user`), and PostHog uses its own random ID
  with `personProfiles: "never"`. Sentry’s SDK does add its own install ID: the native layer’s user, a random ID
  that `devicecontext.js` merges into each event. `scrubCrashEvent` removes it from JavaScript events, but not from
  crashes the native layer catches itself (native crashes, ANRs, app hangs), which also keep the native exception
  message and contexts as they are. It is not linked to the account. Unverified: whether PostHog and Sentry keep the IP address on their side (section 8 item 12).
- Under 18s never send analytics (`analyticsOffered` in `packages/core/src/account.ts` is true only for `18+`), so PostHog
  data only ever comes from adults who opt in.
- Once Health Connect (#84) and Apple Health (L5) ship, the Health and Fitness rows already cover them. Recheck the
  label when contact matching (G3) or public share links (G2) ship.

## 2. Google Play Data safety form

Play Console > App content > Data safety.

### Overview answers

| Question | Answer | Proof |
| --- | --- | --- |
| Does the app collect or share any of the required user data types? | Yes | Section 1 |
| Is all user data encrypted in transit? | Yes | HTTPS everywhere listed in “Facts” above (Sentry DSN Unverified) |
| Do you provide a way for users to request that their data is deleted? | Yes | In-app Profile > Account > Delete account; web https://app.4corefuel.com/delete-account; email privacy@4corenutrition.com |
| Account creation | Username and password, plus Google sign-in (OAuth) | `src/app/(auth)/sign-in.tsx`, `src/lib/social-sign-in.ts` |
| Delete account URL | https://app.4corefuel.com/delete-account | `apps/site/pages/delete-account.html` |
| Can users ask for some data to be deleted without deleting the account? | Yes: delete single logs, progress photos, posts and comments, clear coach chats, disconnect a connected app (which deletes what it brought in) | Privacy page, `connections` function |
| Shared with third parties? | No, for every type | Play does not count service providers acting for 4Core (Supabase, Sentry, PostHog, Expo, Firebase, OpenAI for the coach and for moderation, Resend) or transfers the member starts (sharing a card to Instagram, posting to friends, a steps 1v1, linking a workout to Train together) as sharing. Section 8 asks whether Health Connect’s policy reads the last two the same way |

### Data types

“Ephemeral” means processed in memory only and not kept.

| Play category: type | Collected | Shared | Ephemeral | Required or optional | Purposes | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| Personal info: Name | Yes | No | No | Optional (first name can be left empty) | App functionality, Account management | `profiles.first_name` |
| Personal info: Email address | Yes | No | No | Required | App functionality, Account management, Developer communications, Advertising or marketing (only with the offers tick) | Supabase Auth, `notification_settings.offers` |
| Personal info: User IDs | Yes | No | No | Required | App functionality, Account management | Supabase user ID, `profiles.username` |
| Personal info: Other info | Yes | No | No | Required (date of birth); optional (sex) | App functionality, Fraud prevention, security and compliance (age rules) | `profiles.date_of_birth`, `profiles.sex` |
| Health and fitness: Health info | Yes | No | No | Optional | App functionality, Personalisation | `weigh_ins`, `body_measurements`, `sleep_logs`, `daily_health`, `progress_photos`; Health Connect reads in #84 |
| Health and fitness: Fitness info | Yes | No | No | Optional | App functionality, Personalisation | `workouts`, `workout_sets`, `cardio_sessions`, `food_logs`, `water_logs`, `daily_health` (steps, active energy); Strava, Google Health, Health Connect (#84) |
| Messages: Other in-app messages | Yes | No | No | Optional | App functionality, Fraud prevention, security and compliance (moderation) | `messages`; every message goes through the `squad` function to OpenAI moderation |
| Photos and videos: Photos | Yes | No | Meal photos for AI logging: yes. Others: no | Optional | App functionality, Fraud prevention, security and compliance (every post photo and profile photo goes to OpenAI moderation) | Buckets `avatars`, `progress-photos`, `post-photos`, `bug-screenshots` |
| App activity: App interactions | Yes | No | No | Optional | Analytics | PostHog event names, adults who opt in |
| App activity: Other actions | Yes | No | No | Optional | App functionality, Personalisation | `music_preferences` (the music app and playlist chosen for each session type). Trivial; check where the live form wants app settings |
| App activity: Other user-generated content | Yes | No | No | Optional | App functionality, Fraud prevention, security and compliance (posts with their workout and exercise names, comments, group names and descriptions, and bios go to OpenAI moderation) | `posts`, `post_comments`, `groups` names and descriptions, `bio`, `coach_messages`, `bug_reports`, `feedback` |
| App info and performance: Crash logs | Yes | No | No | Required (no switch in the app) | Analytics | Sentry, `src/lib/monitoring.ts`, including a session ping on each launch (automatic session tracking is on by default) |
| App info and performance: Diagnostics | Yes | No | No | Optional (bug reports) | App functionality | `bug_reports` device, OS, version, screen. PostHog events carry only the app version since #97 (Facts table), so Analytics is not declared here |
| Device or other IDs | Yes | No | No | Optional | App functionality (push token), Analytics (PostHog random ID) | `devices.push_token`, `src/lib/analytics.ts` |
| Location: Precise location | Yes | No | No | Optional (only to record a run, walk or ride) | App functionality | `cardio_sessions.route`, `src/lib/gps-recorder.ts` |

Not collected: Financial info, Contacts, Calendar, Audio (speech is turned into words by Apple’s or Google’s speech
service, and the audio is never sent to 4Core; Unverified what that service keeps), Files and docs,
Web browsing, In-app search history (Unverified: search words reach Open Food Facts and, briefly, Supabase’s API logs; see section 8
item 12), Installed apps (the app asks the phone which music apps (Spotify, Apple Music, YouTube Music, Amazon Music,
Audible) and whether Instagram are installed, and sends nothing; `AUDIO_APPS` in `packages/core/src/music-player.ts`), Location: Approximate (only precise route points are kept), SMS, Emails, Race and ethnicity,
Political or religious beliefs, Sexual orientation, Address, Phone number.

### SDKs to account for

Play asks you to include what third-party SDKs collect. In the app today:

- Sentry (`@sentry/react-native`): crash logs, as above.
- PostHog (`posthog-react-native`): app interactions, its random ID and the app version, as above. No device details
  since #97.
- Google Sign-In (`@react-native-google-signin/google-signin`): name and email, as above.
- Firebase Cloud Messaging (through `expo-notifications`): the push token, as above.
- Google Maps SDK (`react-native-maps` on Android, only with `EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY`): Unverified what
  the Maps SDK collects. Check Google’s Data safety guidance for the Maps SDK before filing.
- Expo Updates (`expo-updates`): Unverified whether update checks send an install ID. Check Expo’s Data safety guidance.

## 3. Play declarations

Play Console > App content. Paste the text, then record the demo video on an Android preview build.

### 3.1 Health apps declaration

Answer: 4Core is a health and fitness app. Suggested features to tick (check the live list): Activity and fitness;
Nutrition and weight management; Sleep management. Not a medical device. No clinical, diagnosis or treatment features.

Text to paste (needs legal sign-off before filing: section 8 items 25 and 26):

> 4Core is a fitness and nutrition companion. Members log food, water, workouts, runs, walks and rides, follow a
> training plan made from their answers, and see four daily rings for Energy, Performance, Hydration and Recovery. It
> gives general fitness and nutrition guidance. It is not a medical device and does not diagnose or treat any
> condition. Health data is used for the member’s own plan, targets and progress. Food, weight, body measurements and
> sleep are never shown to other members. Two things are shown only when the member chooses: their step total for a
> challenge week, to the one friend in a steps challenge they both agreed to, and a workout they link to a group
> training session, to that group. If the member turns on the AI coach, the readings a question needs are sent to our AI provider to answer
> it. Health data is never sold and never used for advertising.

### 3.2 Health Connect permissions (only once #84 is merged)

On `main`, `FEATURES.healthConnect` is off and no Health Connect permission is in the manifest. Pull request #84 adds
the reader and 10 read permissions, and never a write permission (`apps/mobile/plugins/with-health-connect.js` in
#84). The reasons below are the ones #84 puts in `WAITING_FOR_YUSUF.md` item 5. Every Health Connect statement in this
section describes #84’s code, not `main`: recheck it against #84 as merged.

Text to paste, one per permission:

| Permission | Reason |
| --- | --- |
| `READ_EXERCISE` | To bring in the member’s runs, walks, hikes and rides, so they count towards their training plan and Performance score. |
| `READ_DISTANCE` | To show the distance of each imported run, walk, hike or ride, and its pace. |
| `READ_TOTAL_CALORIES_BURNED` | To show the calories burned in each imported workout, alongside the member’s food log. |
| `READ_HEART_RATE` | To show the average and highest heart rate of each imported workout, so the member can see how hard it was. |
| `READ_STEPS` | To count the member’s daily steps towards their Performance score. |
| `READ_SLEEP` | To use how long the member slept for their Recovery score. |
| `READ_RESTING_HEART_RATE` | To estimate how recovered the member is, compared only with their own usual resting heart rate. |
| `READ_HEART_RATE_VARIABILITY` | To estimate how recovered the member is, compared only with their own usual HRV. |
| `READ_WEIGHT` | To bring smart scale weigh-ins into the member’s Body metrics and weekly nutrition check-in. |
| `READ_BODY_FAT` | To bring smart scale body fat readings into the member’s Body metrics, for adults only, so protein targets can use lean mass. Never read for members under 18. |

The `READ_STEPS` and `READ_EXERCISE` reasons from #84 name only the member’s own use. Steps can also become a 1v1
score the opponent sees, and an exercise session can be linked to Train together. Whether the reasons must say so is
part of section 8 item 26. If they must, add to `READ_STEPS`: “and, if the member agrees to a steps challenge with a
friend, to show that friend their step total for the week.” and to `READ_EXERCISE`: “and, if the member links one to
a group training session, to show that group its time, distance and pace.”

General description to paste (needs legal sign-off before filing: section 8 items 25 and 26):

> 4Core reads, and never writes, Health Connect data. It asks only from Profile > Connected apps > Health Connect,
> after a screen that says what is read and why. Members choose which types to allow on Android’s own sheet. Body fat
> is never asked for under 18. Readings are used for the member’s own 4 Cores, plan and Body metrics. Weight, body
> fat, sleep and heart readings are never shown to other members. Two things are shown only when the member chooses:
> their step total for a challenge week, to the one friend in a steps challenge they both agreed to, and a workout
> they link to a group training session, with its time, distance and pace, to that group. If the member turns on the
> AI coach, the readings a question needs are sent to our AI provider to answer it. Nothing is used for advertising. Disconnecting deletes
> everything brought in from Health Connect. Our privacy policy link opens from Health Connect’s permission screen on
> every Android version.

Demo video must show: Profile > Connected apps > Health Connect, the primer screen, Continue, Android’s permission
sheet with read-only types, data appearing in Body metrics and Train history, and Android settings > Health Connect >
App permissions > 4Core opening https://app.4corefuel.com/privacy.

Before filing: the privacy policy must describe Health Connect (see section 8).

### 3.3 Foreground service types

Declared service: `android.permission.FOREGROUND_SERVICE_LOCATION`, from expo-location’s `LocationTaskService`
(`foregroundServiceType="location"`). It is on because `isAndroidForegroundServiceEnabled: true` in
`apps/mobile/app.config.ts`. No other foreground service type is added by 4Core’s config: expo-audio adds media
playback and microphone services only with background playback or recording, and both are off. Unverified until a
prebuilt manifest is checked: run `bunx expo prebuild --platform android` in a scratch copy and read the merged
manifest before filing.

Task type to choose: Location (user-initiated workout tracking).

Text to paste:

> 4Core uses a location foreground service only while the member is recording a run, walk or ride that they started
> by tapping Start. It measures distance, pace and the route while the screen is off or another app is open. A
> notification shows the whole time it runs (“4Core is recording”). It stops as soon as the member finishes or
> discards the session. It is never started in the background or without the member starting a session.

Demo video must show: Train > start a run, the location permission (While using the app), the session recording, the
screen locked with the ongoing notification, unlocking, Finish, and the notification gone.

### 3.4 Location permissions

Permissions: `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` only. `ACCESS_BACKGROUND_LOCATION` is not requested
(`isAndroidBackgroundLocationEnabled: false`), and the app asks only for foreground access
(`Location.requestForegroundPermissionsAsync` in `src/lib/gps-recorder.ts`). So Play’s background location
declaration should not be needed. If Play asks anyway, paste:

> 4Core does not request background location. Location is asked for only when the member starts their first run,
> walk or ride, with the “While using the app” option. During a session it keeps recording through a visible
> foreground service with an ongoing notification. Routes are private to the member. Anything shared hides the first
> and last 200 metres.

On iOS, background location runs under the When In Use permission with the blue location indicator
(`showsBackgroundLocationIndicator: true`); `isIosBackgroundLocationEnabled: true` adds the `location` background
mode. See App Review notes.

### 3.5 Notification permission

`POST_NOTIFICATIONS` is a runtime permission with no Play declaration form. What to know if asked:

> 4Core asks for notification permission at three moments: when a member turns a notification on, when they accept
> a friend request, and the first time a rest timer starts in a workout, so the phone can tell them when rest is over.
> Most come after a one-line explanation. Members under 18 get no social or messaging notifications until they turn
> one on, and never offers. There is a daily cap of 10 and optional quiet hours for pushes (warnings skip both).

Proof: `src/lib/push.ts` `askForPush` (Settings > Notifications, and accepting a friend request in `data/squad.ts`),
`app/settings/progress.tsx` (turning on the monthly progress photo reminder, which asks straight away with no primer),
and `src/lib/rest-timer.ts` `askForRestAlerts`, called from `components/LiveWorkoutSync.tsx` after an alert the first
time a rest timer starts, once only. Rules in `packages/core/src/push.ts`. The cap and quiet hours apply to pushes from 4Core; the rest
timer and the monthly photo reminder are local notifications on the phone and skip both (`rest-timer.ts`,
`PhotoReminderSync.tsx`). `CLAUDE.md` states the narrower rule: see
section 8 item 27.

### 3.6 Contacts (only once built)

Not in the app today. Contact matching is plan item G3. When it ships, Play treats contacts as personal and sensitive
data needing a prominent disclosure in the app, and the Data safety form changes (Contacts: collected, ephemeral).
Draft text, describing the plan rather than code: check every sentence against the build when G3 ships.

> 4Core asks for contacts only when a member taps Find friends from contacts, after a screen that explains what
> happens. Email addresses are turned into one-way codes on the phone and matched on our servers. Nothing readable is
> uploaded and nothing is kept after matching. It is never used for advertising and never sent to anyone else.

Demo video: the primer, Android’s contacts sheet, the matched friends list, and that declining still lets the member
add friends by username.

### 3.7 Notification access

Android media controls (`modules/media-controls`) use a `NotificationListenerService` bound with
`BIND_NOTIFICATION_LISTENER_SERVICE`, which Play reviews closely. It overrides nothing that reads a notification: it is
only what Android asks for before `MediaSessionManager.getActiveSessions`.

> 4Core asks for notification access only when a member turns on music controls, after a one-line message that
> explains why. It reads only the chosen music app's active media session (title, artist, album, artwork, whether it
> is playing, and which of play, pause, next and previous the app allows) so the member can play, pause and skip
> during a workout. The artwork is kept only in the app's cache while it is shown. It never reads, stores or sends the content of other notifications, and
> never reads listening history.

Demo video: the primer, Android’s Notification access screen, music controls in a workout, and turning it off.

### 3.8 Photo and video permissions (fix before filing)

expo-media-library adds `READ_MEDIA_IMAGES` (because of `granularPermissions: ["photo"]` in `app.config.ts`) and its
own manifest adds `READ_MEDIA_VISUAL_USER_SELECTED`. 4Core only saves share cards and picks photos with the system
picker, so it does not need to read the library. Play’s photo and video permissions policy only allows these for apps
whose core purpose needs broad access, and asks for a declaration otherwise. See section 8: blocking these permissions
in the config is likely simpler than declaring them.

### 3.9 Other App content answers

| Section | Answer |
| --- | --- |
| Ads | No, the app has no ads |
| App access | All features need sign-in: give the demo account (section 5) |
| Target audience | 16 to 17, and 18 and over (not under 13, so the Families policy does not apply) |
| Financial features | None |
| Government app | No |
| News app | No |

## 4. Age rating

The app is 16+ by its own rules (date of birth at sign-up, enforced by the database). A store rating does not stop a
younger person downloading it, so the in-app age check stays the real gate.

### Apple age rating questionnaire

Apple’s questionnaire was rebuilt in 2025 (ratings 4+, 9+, 13+, 16+, 18+). Check the live wording; suggested answers:

| Topic | Answer | Why |
| --- | --- | --- |
| Violence (cartoon, realistic, graphic) | None | Boxing fight camp plans are generic strength and conditioning, no technique coaching (`goal-plans.ts`) |
| Sexual content or nudity | None | The word filter and OpenAI moderation hold sexual content (`squad` function) |
| Profanity or crude humour | None | No such app content; member posts are filtered |
| Alcohol, tobacco or drug use or references | None | Caffeine is tracked as a drink. Steroid selling is blocked, not shown (`safety-words.ts`) |
| Mature or suggestive themes | None |  |
| Horror or fear themes | None |  |
| Gambling (simulated or real), contests, loot boxes | None | Leagues and challenges are free, with no prizes or money |
| Medical or treatment information | None, or Infrequent if the form counts general guidance | Not a medical device; the coach refuses medical advice (`coach.ts`, `coach-prompt.ts`) |
| Health or wellness topics | Yes | Fitness, nutrition, sleep, body metrics; eating disorder signposts (Beat, Samaritans) |
| User-generated content | Yes | Posts, comments, photos, group names, with report, block and moderation |
| Messaging and chat | Yes | Private chats between friends and in groups |
| Unrestricted web access | No | No web view or address bar. Only fixed links open, in a browser sheet or another app: help, privacy, terms, the delete-account page, licences, Strava and Google Health sign-in, Google Health setup, the evidence links in Why this plan and How it’s worked out, support lines (Beat, Samaritans, Shout), playlist links, the store pages (Spotify, rating, manage subscriptions) and the support email |
| Advertising | No |  |
| Parental controls | No |  |
| Age assurance | Self-declared date of birth, 16+ enforced | `profiles_minimum_age` |

Likely result: the answers alone probably give 13+, because of user-generated content and messaging with health
topics. Unverified: whether App Store Connect lets you choose a higher rating than the one worked out. If it does, pick
16+ to match the launch rule. If not, 13+ is what Apple will show, and the app still refuses anyone under 16.

### Google Play IARC questionnaire

Category: “All other app types” (check the live list; it is not a game, news or social-only app).

| Topic | Answer |
| --- | --- |
| Violence, blood, fear, sexuality, nudity, language | No |
| Controlled substances (drugs, alcohol, tobacco) | No |
| Gambling, simulated gambling | No |
| Crude humour | No |
| Do users interact or exchange content? | Yes (posts, comments, photos, chats) |
| Does the app share the user’s current location with other users? | No (routes are private; shared cards hide the first and last 200 m and are not live) |
| Digital purchases | No |
| Unrestricted internet access | No |
| Promotes or sells age-restricted products | No (the 4Core Fuel waitlist is for a sports drink in development, 18+ only, no sale) |

Likely result: the lowest band in each region (for example PEGI 3, ESRB Everyone, IARC 3+) with the “Users Interact”
note, because there is no violence, sex, language, drugs or gambling. Unverified until the questionnaire is run. Set
Target audience to 16+ separately (section 3.9).

## 5. App Review notes

Paste into App Store Connect > App Review Information > Notes, and Play Console > App access. Fill the brackets.

### Demo account

`bun run db:seed` makes the demo member Jake: a profile (adult, born 1994), the active Upper/Lower plan, and two weeks
of food, water, sleep, 4 Cores and workouts, dated from the day it runs (`packages/api/scripts/seed.ts`,
`seed-member.ts`). It is not marked as test data, so the coach and moderation run for real.

How Yusuf makes it (from an up-to-date `main`, against the live back end):

1. In the shell only, set `SEED_EMAIL` to a mailbox you control (the default `jake.demo@example.com` cannot receive a
   reset code) and `SEED_PASSWORD` to a new password. Without `SEED_PASSWORD` the script prints a random one.
2. Run `bun run db:seed`. Re-running replaces only the account the script made.
3. Type the email and password into App Store Connect and Play Console yourself. Never write them in the repo, a pull
   request or a doc.
4. Re-run it the day before each submission, so the last two weeks are full.

The seed makes no friends, posts, runs or body readings. For Squad, the reviewer can add friends by username from a
second account you make by hand, or you send a friend request to the demo account first (see section 8).

### Notes text

> Sign in with the demo account above (email and password on the Sign in screen). The account is an adult with two
> weeks of logs and an active training plan.
>
> Account deletion: Profile picture > Account > Delete account. It deletes the account and its data and signs out on
> every device. Profile picture > Account > Export my data gives a copy first. Web: https://app.4corefuel.com/delete-account
>
> User-generated content: posts, comments, photos, chats, group names and descriptions, and profile bios and photos
> go through a word filter and automated moderation (OpenAI’s moderation model, for every member, as our privacy policy and terms describe) before anyone sees
> them, and flagged items are held, never posted. Members can report a post, comment, message, group or member from
> its menu or the member’s profile, and block a member from their profile. Blocked members are listed in Profile
> picture > Privacy and safety. Reports are reviewed by our team. All members agree to our terms at sign-up.
> Support: support@4corenutrition.com
>
> Age: 4Core is for people aged 16 and over. The date of birth is checked at sign-up and by our server.
>
> Health data: entered by the member, or read from Google Health and Strava if they connect them. It is used for their
> own plan, targets and progress. Food, weight, body measurements and sleep are never shown to other members. Only
> when the member chooses: their step total in a steps challenge both friends agreed to is shown to that friend, and a
> workout they link to a group training session is shown to that group. Strava data is never shown to anyone else
> (in a group session, a Strava workout shows only as “Logged”). Health data is never sold and never used for
> advertising. 4Core does not use HealthKit in this version.
>
> Friends see a member’s first name, username, photo, streak, level, league and weekly XP, and the workouts they post.
>
> AI coach and AI logging: off until the member agrees on a screen that names OpenAI and lists what is sent. With it
> on, the coach gets only what a question needs from the member’s own records, which can include weight, body
> measurements and sleep. To try it: Profile picture > Privacy and safety > AI coach and AI logging, agree, then tap the coach
> button at the top of a tab, or + Log > Ask your coach. Up to 10 uses a day. It gives general guidance, not medical
> advice. Calories and macros come from our food database, not the AI.
>
> Location: asked only when the first run, walk or ride starts, While Using only. Recording continues with the screen
> locked (background location mode, with the blue indicator) and spoken splits play over audio (audio background
> mode). Routes are private.
>
> Notifications: asked when the member turns one on, accepts a friend request, or starts their first rest timer in a
> workout (after a short explanation, once). Logging a workout on the demo account shows this prompt.
>
> No in-app purchases. Profile picture > Subscription shows 4Core Plus as Coming soon and a Restore purchases button,
> which finds nothing.

### Guideline points the reviewer will check

| Guideline | Where it stands | Proof |
| --- | --- | --- |
| 5.1.1(v) account deletion | In the app, Profile > Account > Delete account | `settings/account.tsx`, `delete-account` function |
| 1.2 user-generated content | Filter, automated moderation, report, block, published contact, terms agreed at sign-up | `squad` function, `moderation.ts`, `safety-words.ts`, `reportItem` and `blockMember` in `packages/api/src/squad.ts`, `consents` kind `terms` |
| 4.8 login services | Sign in with Apple is built but off (`FEATURES.appleSignIn`, `APPLE_SIGN_IN=1`), waiting for the Apple account. Google sign-in shows on iOS only when `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` is set (`googleAvailable` in `src/lib/social-sign-in.ts`). If Google shows on iOS, Apple requires an equivalent option such as Sign in with Apple | `app.config.ts`, `src/lib/social-sign-in.ts`. Decision in section 8 |
| Third-party AI and personal data (check the current number in 5.1.2) | The AI coach and AI logging need the member’s agreement first, recorded with a date, and it can be withdrawn. Safety moderation is separate: everything a member posts, sends or puts on their profile (posts (title, caption, and the workout and exercise names on them), comments, messages, group names and descriptions, bios, post photos and profile photos) goes to OpenAI’s moderation model, for every member, bios and profile photos even with Squad off. It is not optional. The privacy page’s OpenAI row and the terms (“How we moderate”) describe it, but name only messages and photo posts (section 8 item 29). The AI consent screen does not yet list body measurements (section 8 item 30). Whether that meets 5.1.2 is section 8 item 28 | `consents` kind `ai_coach`, `coach` function, `packages/core/src/coach.ts`; `squad/common.ts` `checkWords`, `squad/index.ts` `addPost`, `createGroup`, `setBio`, `setAvatar`, `_shared/ai-moderation.ts` |
| Health data | Not used for advertising, not sold; no HealthKit in this build. Steps can be shown to the opponent in a steps 1v1, and linked workouts to the members of a Train together session (friends or group mates) (see “What other members and outside services can see”) | Privacy page, section 1 |

### What the reviewer will not see (behind flags or outside approvals)

- Sign in with Apple (`FEATURES.appleSignIn`, off).
- Apple Music controls (`FEATURES.appleMusicKit`, off).
- Apple Health (not built).
- Health Connect (Android, `FEATURES.healthConnect`, off on `main`; on in #84).
- The 4Core playlist list (`FEATURES.musicPlaylists`, off).
- Share to Instagram Stories (only with `EXPO_PUBLIC_META_APP_ID` and Instagram installed).
- Music controls on Android need notification access, which the reviewer gives in Android settings when the music card
  asks. On iPhone the card opens the music app.
- Strava: the athlete limit is 1 until Strava raises it, so the reviewer cannot connect (Unverified: a Strava dashboard
  setting, not in the repo).
- Google Health: capped at 90 listed test users until Google verification (Unverified: a Google Cloud setting, not in
  the repo).
- 4Core Plus: shown as Coming soon, nothing to buy.
- The 4Core Fuel card shows only to adults (`FUEL_WAITLIST_MIN_AGE` in `packages/core/src/fuel-waitlist.ts`): a waitlist for a sports drink in development, no sale.
- Profile > Developer and every `fourcore://dev/...` route exist only in development builds (each `app/dev/*.tsx` checks
  `__DEV__`).

## 6. Screenshot list

Do not take them from `fourcore://dev/...` routes for the store: those exist only in development builds. Use real
screens on a seeded account.

### Sizes (check the live requirements)

- App Store: iPhone 6.9-inch (1320 x 2868 portrait) is the required set; smaller iPhone sizes can scale from it.
  No iPad set, because `supportsTablet: false`. Up to 10.
- Google Play: 2 to 8 phone screenshots, 9:16, at least 1080 x 1920. Feature graphic 1024 x 500 (required). App icon
  512 x 512. No tablet set unless the app is offered for tablets.

### Accounts

- **Jake** from `bun run db:seed`: Today, Fuel, scanner, Train, logger, coach, badges (two weeks of data).
- **Jake, Sam and Alex** from `bun run test:sim-user -- --three` (all friends): Squad, league, chat, 1v1, Train
  together. These are test data accounts, so the coach uses a fake OpenAI: take coach shots on the `db:seed` Jake.
- The run screen in the simulator with Features > Location > City Run, on either account.

### Order and captions

| # | Screen | Caption | Account |
| --- | --- | --- | --- |
| 1 | Today, all 4 Cores near full | Close your four rings every day. | Jake (seed) |
| 2 | Fuel tab with the day’s food and water | Food and water in one place. | Jake (seed) |
| 3 | Barcode scanner over a food pack | Scan a barcode to log it. | Jake (seed) |
| 4 | Train tab, this week’s plan | A plan built from your answers. | Jake (seed) |
| 5 | Workout logger mid-session, a set being logged | Log every set as you lift. | Jake (seed) |
| 6 | GPS run in progress, map and splits | Runs, walks and rides, mapped. | Either, City Run |
| 7 | Squad league table for the week | Weekly leagues with your friends. | Jake, Sam, Alex |
| 8 | A 1v1 challenge card | Challenge a friend for a week. | Jake, Sam, Alex |
| 9 | Coach answering a training question | Ask your coach about training and food. | Jake (seed), AI agreed |
| 10 | Badges screen | See every badge you’ve earned. | Jake (seed) |

Caption 1 alternative: “Energy, Performance, Hydration, Recovery. Every day.” If shot 8 is a steps 1v1, it shows a
friend’s step total: use a cores or workouts 1v1 instead.

For Play, use 1 to 8. No caption names Apple Health, Garmin or anything behind a flag. Shot 9 must not show a reply
that reads like medical advice.

## 7. Listing text gaps

`docs/store-listing.md` has only the Free for everyone list. Everything below is missing and drafted here. Proposed
text only: `docs/store-listing.md` is unchanged.

| Field | Store | Limit | Status |
| --- | --- | --- | --- |
| App name | Both | 30 | Missing, drafted |
| Subtitle | Apple | 30 | Missing, drafted |
| Short description | Play | 80 | Missing, drafted |
| Promotional text | Apple | 170 | Missing, drafted |
| Description | Both | 4,000 | Missing, drafted |
| Keywords | Apple | 100 | Missing, drafted |
| Support URL | Apple (Play: contact email) | | Missing: https://app.4corefuel.com/help, support@4corenutrition.com |
| Marketing URL | Apple (optional), Play website | | Missing: https://app.4corefuel.com |
| Privacy policy URL | Both | | Missing: https://app.4corefuel.com/privacy (awaiting legal sign-off, section 8) |
| Category | Both | | Missing: Health and Fitness; Apple secondary Food and Drink |
| Copyright | Apple | | Missing: 2026 4Core Nutrition Ltd |
| Free for everyone | Both | | Present, unchanged |

### App name

`4Core` (5 characters). If Apple says the name is taken: `4Core: Train and Fuel` (21).

### Subtitle (Apple)

`Train, fuel, hydrate, recover` (29)

### Short description (Play)

`Log food, water and workouts, follow your plan and train with friends.` (70)

### Promotional text (Apple)

`Four rings for every day: Energy, Performance, Hydration and Recovery. Log your day, close the rings and watch your week add up.` (128)

### Keywords (Apple)

`workout,gym,log,calorie,macro,food,water,plan,strength,running,league,friends,fitness,tracker` (93). Do not repeat
words already in the name or subtitle.

### Description (both stores)

```
4Core turns your day into four rings: Energy, Performance, Hydration and Recovery. Close all four and you’ve had a complete day.

Train
- A training plan made from your answers: your goal, your days, your kit.
- A workout logger that keeps every set, rep and weight.
- Runs, walks and rides with distance, pace and your route.
- Log a class or a club run and it counts for the day.

Fuel
- Scan a barcode or search to log food.
- Track water and caffeine.
- Daily targets for training and rest days.

Recover
- Log your sleep, or bring it in from a connected app.
- Your Recovery ring fills from last night’s sleep.

Together
- Add friends, join groups and climb weekly leagues.
- Challenge a friend to a week, or train together in the same session.
- Friends see your first name, username, photo, streak, level, league, weekly XP and the workouts you post. Never your food or body data.

Coach
- Ask your coach about training and food.
- Off until you agree. Your plan changes only when you tap Apply.

Free for everyone
- Barcode scanning
- All logging: food, water, workouts and runs
- Generated and custom plans
- The workout logger
- Friends, groups and leagues

These are never behind a paywall.

4Core is for people aged 16 and over. It gives general fitness and nutrition guidance and is not a medical device.
```

Checks on this text: British English, no em dashes, no emoji, typographic apostrophes, “4 Cores” not used as the
brand, no health claims, nothing about what 4Core Fuel contains or does, and the Free for everyone block is word for
word the list in `packages/core/languages/en-GB/plan.json` (`freeForever`), which `packages/core/src/free-forever.ts`
shows in onboarding.

## 8. Open questions for Yusuf

### Mismatches between the privacy pages and the code (do not edit `apps/site` here; plan item L2)

1. **Strava data can reach the coach on the live back end until `coach` is redeployed.** The deployed `coach`
   function compares `imported_from` with `"strava"`, but workouts store `"Strava"`, so Strava workout titles and
   minutes can reach OpenAI. #90 fixed this on `main` (`coachMaySee` in `packages/core/src/coach.ts` ignores case;
   `packages/core/tests/coach-strava.test.mjs`). It is live only after `bun run functions:deploy` from `main`. The
   privacy page and the coach consent screen say nothing from Strava is sent to AI, so deploy before filing.
2. **Open Food Facts gets more than the barcode.** The privacy page says “The barcode only”, but food searches send the
   search words too, straight from the phone (`offSearchUrl` in `packages/core/src/open-food-facts.ts`), so Open Food
   Facts also sees the phone’s IP address.
3. **Health Connect is not in the privacy page.** Google requires it before #84 ships (also noted in #84).
4. **Body measurements are missing.** “Body and goals” lists sex, height and bodyweight, but not body fat, skeletal
   muscle or waist (`body_measurements`).
5. **Bug reports are missing.** Reports, their screenshots (`bug-screenshots` bucket), device, OS and screen go to
   `bug_reports` and are emailed to support through Resend with a 7-day screenshot link. Resend’s row says only
   “sign-up codes and account emails”.
6. **The 4Core Fuel waitlist is missing.** The rows proposed in `docs/legal-review.md` are not on the page yet.
7. **Delete-account page names purchase records.** “Purchase and payment records kept for 6 years”, but nothing is sold.
8. **Sign in with Apple** is named as a way in (“Apple or Google if you sign in with them”) but is off.
9. **PostHog row overstates.** It says “which screens and features are used”; the code sends 17 event names and no
   screens, and since #97 only the app version besides the name and random ID (Facts table). The app’s own wording is
   now “Which features you use and how you answer permission requests, with a random ID and the app version. Never your
   health data.” Sentry, not PostHog, keeps navigation breadcrumbs (screens only, no taps), and only with a crash.
10. **Google Maps on Android** is not named as a provider. Unverified what the Maps SDK sends.
11. **Locations named.** The page says “run or ride”; the app records runs, walks and rides (and #84 adds hikes).
12. **Unverified vendor settings:** check in each dashboard before filing.
    - Sentry in the EU, and 90-day retention for Sentry and PostHog.
    - PostHog’s “Discard client IP data” setting. `disableGeoip` stops the lookup, but PostHog may still store the IP
      address unless that setting is on.
    - Sentry’s IP handling. `sendDefaultPii: false` and deleting `event.user` stop the SDK sending it, but Sentry can
      still record the sender’s IP on its servers unless “Prevent storing of IP addresses” is on.
    - Supabase API logs keep request URLs for a few days. Searches of 4Core’s own food table go as query parameters
      (`packages/api/src/logs.ts`), so the words are in those logs briefly. That bears on “Search history: not
      collected” (section 1) and “In-app search history” (section 2): if the form counts short-lived server logs, change the answer to collected, not linked.

### Before filing

13. **Play photo permissions.** Block `READ_MEDIA_IMAGES`, `READ_MEDIA_VISUAL_USER_SELECTED` and
    `READ_EXTERNAL_STORAGE` (android `blockedPermissions` in `app.config.ts`) and check that saving share cards still
    works on Android 13 and later, or file the photo and video declaration. Native config change, so a new build.
14. **`ACTIVITY_RECOGNITION`.** expo-sensors’ manifest adds it, but the app uses only the accelerometer (shake to
    report; `src/lib/shake.tsx` is the only importer). Block it too, unless something needs it.
15. **Sign in with Apple (4.8).** Ship iOS with Google sign-in hidden (leave `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` unset on
    the production profile) until the Apple account is approved, or wait for Sign in with Apple?
16. **Apple Health wording.** Fixed on `main` by #89: member copy names only Strava, Google Health and Health Connect
    (`packages/core/tests/unbuilt-integrations.test.mjs`), and the seed labels Jake’s sleep `google_health`
    (`packages/api/scripts/seed-member.ts`). Make the review build from a `main` that includes #89.
17. **Spotify for the reviewer.** Not needed any more: there is no Spotify sign-in.
18. **Friends for the demo account.** The seed makes none. Make a second account by hand and friend Jake, so Squad
    has something to show?
19. **4Core Plus “Coming soon” and Restore purchases.** Keep them for review, or hide until something is sold?
20. **Encryption export compliance.** The app’s own code uses only HTTPS and system encryption (Unverified for every
    SDK). Add `ITSAppUsesNonExemptEncryption: false` to the iOS
    Info.plist (native config) so each build skips the question?
21. **iOS privacy manifest.** `app.config.ts` has no `ios.privacyManifests`. Check that the build’s
    `PrivacyInfo.xcprivacy` lists the required-reason APIs (UserDefaults, file timestamps and so on) before upload.
    Unverified.
22. **Apple age rating.** Choose 16+ if App Store Connect allows a higher rating than the questionnaire gives?
23. **Privacy and terms sign-off.** Both pages await legal sign-off (`CLAUDE.md`, `docs/legal-review.md`); both stores
    need the privacy URL live and final before review.
24. **Listing names.** Keep the name as plain “4Core”, and should the listing name Strava and Google Health (Strava has
    brand rules for “Compatible with Strava”)?

### Health data sharing and AI (need an answer before the Health apps and Health Connect texts are filed)

25. **Health Connect data and the AI coach (from #84’s `docs/legal-review.md`).** When the member has turned the AI
    coach on (`consents` kind `ai_coach`) and asks a question, readings imported from Health Connect can be sent to
    OpenAI the same way as readings entered by hand: weight and body fat and their trends on nutrition questions
    (adults only for body fat; under 18s send the direction and muscle only, with no weight figures; nothing but the
    direction when Hide numbers is on), and on training questions, workouts (title and minutes) and hours of sleep.
    Never anything from Strava. Confirm this is allowed under Google’s Health Connect permissions policy and the Play
    User Data policy, and that the coach consent screen covers it. If it is not allowed, the coach must leave out
    anything with source `health_connect` (and the same question applies to Google Health imports).
26. **Showing Health Connect data to other members.** Is it “user-initiated sharing” under Google’s Health Connect
    and Play health data policies when (a) a member’s Health Connect step counts become their 1v1 score, which the one
    opponent sees, in a steps 1v1 both friends agreed to (`_shared/game-sync.ts`, `one-on-one.ts`), and (b) a Health
    Connect workout the member links with Add from watch or app is shown, with its time, distance and pace, to everyone in
    that Train together session (`importChoices` in `together.ts`)? If not, steps 1v1s and Add from watch or app must
    leave out `health_connect` data, and the texts in sections 3.1 and 3.2 change. The privacy page must also describe
    both, whatever the answer.
27. **Notification permission: is `CLAUDE.md` or the app right?** `CLAUDE.md` says permission is asked “only when a
    member turns a notification on or accepts a friend request”. The app also asks the first time a rest timer starts
    in a workout (`LiveWorkoutSync.tsx`, `rest-timer.ts`), after its own alert. Turning on the monthly progress photo
    reminder (`settings/progress.tsx`) also asks at once, with no primer. Which is meant: update `CLAUDE.md` to name
    these, or change the app to match the rule? Section 3.5 and the App Review notes describe the app as it is.
28. **Moderation and Apple 5.1.2.** Every member’s posts (title, caption, and the workout and exercise names on
    them), comments, messages, group names and descriptions, bios, post photos and profile photos go to OpenAI’s
    moderation model, for every member (bios and profile photos even with Squad off), with no separate agreement, as a safety measure. Does that meet Apple’s rule on sharing
    personal data with third-party AI (5.1.2(i) at the time of writing), or does moderation need its own disclosure
    in the app, for example a line on the Squad welcome or before the first post?
29. **Moderation in the privacy page and terms.** The privacy page’s OpenAI row (“Checking messages and photo posts”)
    and the terms (“How we moderate”: “messages and photo posts”) leave out post text, comments, group names and
    descriptions, bios, profile photos, and the workout and exercise names on a post, which the `squad` function also
    sends to OpenAI moderation (`checkWords` in `squad/common.ts`; `addPost`, `createGroup`, `setBio`, `setAvatar` in
    `squad/index.ts`). Add them (plan item L2).
30. **The AI consent screen and privacy page leave out body metrics.** On food questions the coach sends weight, the
    weight trend, body fat, skeletal muscle, waist, a target weight and date, and the week’s check-in
    (`coachBodyLines` in `coach-prompt.ts`, `loadBody` in `coach/index.ts`). On `main` at `7e2398f`, the consent
    screen (`coach.json` `consent.shared*`) and the privacy page’s AI section list only food, water, sleep and workout
    totals, the plan, targets, goal and age group, and what the member types, says or photographs. They also leave
    out experience, equipment and training days (training questions) and recent chat turns, which the coach sends
    (`coach-prompt.ts`, `coach/index.ts`); these are arguably covered by “Your training plan” and “What you type”, but
    list them too. PR #97 is changing the consent list: this item describes `main` as it is today. Before filing, both
    must list it, with a line such as “Your weight and body measurements, for food questions”. A separate pull request
    is adding the line to the screen: check it has merged and shipped (it can go as an update). The privacy page is
    plan item L2. File the App Review note on the AI coach only once both are true.
