# Waiting for Yusuf

Things only you can do. Everything else is built around them, behind a flag or placeholder.

## 4Core Plus (branch `claude/plus`, not merged)

Stage 1 is built behind `FEATURES.plus` (off): the paywall, Plus in Profile > Subscription, the `revenuecat` webhook
and the coach’s 40-a-day limit for Plus. RevenueCat already has the entitlement `4core_plus`, the offering `default`
with packages `$rc_monthly` and `$rc_annual`, and the Android app’s public key (in `apps/mobile/.env.example`). Never
put a secret value in chat, git or a file: only in the consoles below.

**A. Google Play Console: the subscription** (4Core Nutrition Ltd > the app > Monetise > Products > Subscriptions)

1. Create subscription. Product ID `plus`, name `4Core Plus`.
2. Add base plan `monthly`: auto-renewing, billing period 1 month, price £4.99 (let Play convert other countries, or
   set them), grace period on. Activate it.
3. Add base plan `annual`: auto-renewing, billing period 1 year, price £37.99. Activate it.
4. Add no offers: no free trial and no introductory price.
5. Activate the subscription. In RevenueCat these show as `plus:monthly` and `plus:annual`.
6. Settings > Licence testing: add the Google accounts that will test, response `RESPOND_NORMALLY`.
7. Cosmetic one-off products come in a later stage: make nothing else now.

**B. Google Play to RevenueCat** (needs A’s app to be on a testing track)

1. Google Cloud console, the project linked to Play Console: create a service account (no roles needed in Cloud), then
   Keys > Add key > JSON. Keep the file off git and delete your download once uploaded.
2. Play Console > Users and permissions > Invite the service account’s email, with View app information, View
   financial data, and Manage orders and subscriptions, for this app.
3. RevenueCat > Apps > 4Core Nutrition Ltd (Play Store) > Service account credentials: upload the JSON. RevenueCat can
   take up to 36 hours to say the credentials are valid.
4. Same page > Google developer notifications: connect them (RevenueCat makes the Pub/Sub topic; paste the topic name it
   shows into Play Console > Monetisation setup > Real-time developer notifications).
5. RevenueCat > Products: import `plus:monthly` and `plus:annual`, attach both to the entitlement `4core_plus`, and to
   `$rc_monthly` and `$rc_annual` in the offering `default`.

**C. App Store Connect** (once the Apple developer account exists)

1. The app > Subscriptions > create the group `4Core Plus`.
2. In it: `plus_monthly` (1 month, £4.99) and `plus_annual` (1 year, £37.99). No introductory offer. Add the review
   screenshot and description each needs.
3. Users and Access > Integrations > In-App Purchase > generate a key. Note its key ID and the issuer ID; download the
   `.p8` once.
4. RevenueCat > Apps > add an App Store app, bundle ID `com.fourcorenutrition.app`, and upload the `.p8` with its key ID
   and issuer ID.
5. RevenueCat > Products: add `plus_monthly` and `plus_annual`, attach them to `4core_plus` and to `$rc_monthly` /
   `$rc_annual` in `default`.
6. Give the lead the iOS public SDK key (it starts `appl_`). It goes in EAS as `EXPO_PUBLIC_REVENUECAT_IOS_KEY`. Until
   then iOS shows “Plus isn’t available on this phone yet” and nothing breaks.

**Before merging**

- PR #102 must merge first: the server’s under-18 rules for Plus (the AI limit and the purchase record) rely on the date
  of birth being locked, which #102 does.
- The data export count will conflict with #109 (and any other PR that adds a member table), whichever merges second.
  To resolve it: in `packages/api/tests/functions.ts` keep both comments and set the count to main’s count plus the
  tables each PR adds (this one adds 3: `plus_entitlements`, `plus_purchase_records`, `plus_events`; at the time of
  writing main expects 65, so 68 here, and 69 with #109’s `route_uses`); in `supabase/functions/_shared/http.ts` keep
  every row from both sides of `USER_TABLES`.
- Merging changes the native fingerprint, flag on or off (the RevenueCat SDK is new native code). The reviewer’s
  figures: main 5c5cf83… to 72d9520… at 3a24d4c. At this branch’s fix round 1 head, `@expo/fingerprint` on this machine gives 7c11916… without `apps/mobile/.env` and 53bcf00… with it; both are the same as at 3a24d4c, because the fix round changed no native input (pinning `react-native-purchases` to 12.4.0 does not move it). The reviewer’s figures came from their own environment, so compare like with like. So after this merges, a new build is needed before
  any over-the-air update reaches phones: until then, every update published from main waits for that build.

**D. After merging, from an up-to-date main**

1. `bun run db:push` (adds `plus_entitlements` and the server-side AI limit).
2. `bun run functions:deploy` (adds `revenuecat`, updates `coach` and `export-data`).
3. `bun run db:types`, and commit the regenerated types.

**E. The webhook** (after D)

1. Choose a long random value for the authorisation header (a password manager can make one). Do not paste it in chat.
2. `supabase secrets set REVENUECAT_WEBHOOK_AUTH=<the value>` (or Supabase > Edge Functions > Secrets).
3. RevenueCat > Integrations > Webhooks > Add: URL `https://<project-ref>.supabase.co/functions/v1/revenuecat`,
   authorisation header the same value, all events, both environments.
4. Optional, so the webhook double-checks each event with RevenueCat: put the RevenueCat secret key in Supabase.
   RevenueCat > API keys > a secret key (v1) and `supabase secrets set REVENUECAT_SECRET_KEY=<the key>`. Never in the app,
   chat or git.
5. Send a test event from RevenueCat: the function answers 200 and changes nothing.
6. **Store test purchases (only while testing, before launch).** The webhook ignores every test (sandbox) purchase
   unless the function setting `REVENUECAT_SANDBOX` is `allow`, so a test card can never give anyone real Plus on the
   live project. For the Android test purchases in F, turn it on:

   ```bash
   bunx supabase secrets set REVENUECAT_SANDBOX=allow
   ```

   While it is on, any licence-tester’s test purchase gives that account Plus (40 AI uses a day) on the live project,
   until the test subscription lapses (test renewals come every few minutes and stop after 6). **At launch, remove it**,
   so only real purchases count:

   ```bash
   bunx supabase secrets unset REVENUECAT_SANDBOX
   ```

   Check with `bunx supabase secrets list` (it shows the name only). With it unset, a test purchase is answered and
   ignored.

Nothing to delete in RevenueCat: there is only the one entitlement.

**F. Turn it on and test a purchase on Android** (after A, B, D and E)

1. In `apps/mobile/src/lib/features.ts` set `plus: true` on a branch, and have a preview build made (your call or the
   lead’s; a native build, as the RevenueCat SDK is new native code).
2. Install it on an Android phone signed in to a licence-test Google account.
3. Sign in as an adult test member > Profile > Subscription > See what Plus includes > choose a plan > Subscribe. The
   Play sheet says it is a test card and charges nothing; test renewals come every few minutes.
4. Check: Subscription shows the plan and renewal date; the coach allows 40 a day; Supabase > `plus_entitlements` has
   the member’s row. Cancel in Play > Subscriptions and check it says when Plus ends.
5. In the simulator, without any store: `EXPO_PUBLIC_FAKE_PLUS=1 bunx expo start --dev-client` (or `billing-issue`,
   `unavailable`), and the previews at `fourcore://dev/plus?view=paywall`.

**Before Plus is switched on** (the flag stays off until every box is ticked, because the paywall promises them)

- [ ] The renewal reminder emails are built and sending (monthly every 6 months; yearly 30 and 7 days before).
- [ ] The purchase confirmation email is built.
- [ ] The cooling-off email after a yearly renewal is built.
- [ ] The end-of-contract email (after a cancellation ends) is built.
- [ ] A 4Core price-change notice exists (at least 30 days before, with the right to cancel first).
- [ ] The 4Core Plus section of the terms is live on app.4corefuel.com/terms, and Privacy is no longer a placeholder.
- [ ] The “How to cancel 4Core Plus” page is live on app.4corefuel.com.
- [ ] The solicitor has answered (`docs/legal-review.md`, Part D), including the cooling-off and Google Play cancel
      wording marked for them.
- [ ] `REVENUECAT_SANDBOX` is unset (E6).

Or, with the solicitor, change the paywall’s words to what is true on launch day (then bump `PAYWALL_COPY_VERSION`).

**G. Before launch: the UK subscription rules** (`docs/legal-review.md`, 4Core Plus: UK subscription rules)

1. Send the section to the solicitor. Their question 1 (on each store, is 4Core the trader?) decides whether 4Core must
   send the purchase confirmation, the renewal reminders, the cooling-off email after a yearly renewal and the
   end-of-contract email itself.
2. The lead recommends building those emails as the next stage on this branch, from the RevenueCat webhook and the
   existing email sender, so Plus can launch whichever way the answer goes. Say yes or no.
3. With switching Plus on (not before: a site change goes live on merge), add a “How to cancel 4Core Plus” page on
   app.4corefuel.com, and the 4Core Plus section in the terms.
4. Google has announced a change to its Subscriptions policy for 27 January 2027: re-check the paywall against it before
   launch, with Apple’s UK terms and the gov.uk guidance.

## The AI coach’s own OpenAI key

The coach, Describe a meal or workout and meal photos now read `OPENAI_COACH_API_KEY`, not the moderation key
(`OPENAI_API_KEY`). Until it is set, the coach answers “The coach can’t answer right now” and the use is given back.

1. platform.openai.com > API keys > Create a key in the same project, named `4core-coach`, with a monthly budget limit.
2. Supabase > Edge Functions > Secrets > Add `OPENAI_COACH_API_KEY`. Never in chat or git.
3. Check: `bun run test:functions` passes “coach: its own OPENAI_COACH_API_KEY is set”.

## Install the Android preview build (21 December 2026)

**[Download the APK](https://expo.dev/artifacts/eas/YLurJBNTvfSaH1VgjgAPEekgcENm4p9uRezMRd0EUNg.apk)**, link valid until
about 4 January 2027 ([build page](https://expo.dev/accounts/fourcore-nutrition/projects/fourcore/builds/aacb65c3-c7e9-4c07-a9d7-dc420cf7b878)).
Built from main at 1c46b60: the 4Core Fuel card and waitlist, Free for everyone, spoken splits and the Badges list
(#79), on top of everything in the 19 December build. Preview channel. Open the link on the phone, allow installs from
the browser, and install over the old preview build.

To check:
- Spoken splits: start a run, lock the screen, and walk or run past 1 km (or 1 mile in miles). The switch is on the
  run's start screen and in Profile > Appearance.
- The Fuel card: at the bottom of the Fuel tab, on an 18+ account. Join, then leave.

## A separate Supabase test project (before the friends beta)

The live test suites (`test:rls`, `test:functions`, `test:push`, `test:squad` and the rest) make and delete their own
members in the live database, and the live cron can see what they queue. Before real members arrive, they should
run against a project of their own. Branches already run them against a local Docker stack (`bun run local:test`,
see Local stack in `CLAUDE.md`); this project is for the checks run from main after a merge.

1. **Make the project.** supabase.com > New project, in the same organisation, named `4core-test`, region London
   (as live). The free plan is enough. Keep its database password in your password manager.
2. **Send me, privately in `.env.test` at the repo root (git-ignored, never in chat):**
   - `SUPABASE_PROJECT_REF`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_PASSWORD`
     for the test project (Project settings > API keys, and Database).
   - `SUPABASE_ACCESS_TOKEN` can be the same personal token as live.
   I then apply every migration to it (`bun run db:push`), deploy every function, run `bun run auth:config` and
   `bun run push:cron`, and change the test scripts to read `.env.test`, refusing to run if `SUPABASE_URL` is the live
   one.
3. **Function secrets on the test project** (Edge Functions > Secrets), test values only:
   - `OPENAI_API_KEY`: a separate OpenAI key with a low monthly limit, so moderation is really checked.
   - `OPENAI_COACH_API_KEY`: likewise, for the coach and AI logging (test accounts use the fake, so it can be tiny).
   - `RESEND_API_KEY`, `MODERATION_ALERT_EMAIL`, `MODERATION_ALERT_FROM`, `SUPPORT_EMAIL`, `SUPPORT_FROM`: a Resend key
     limited to sending, and an address of yours (never the team inbox, so test alerts don’t look real).
   - Leave `STRAVA_*`, `GOOGLE_HEALTH_*` and `EXPO_ACCESS_TOKEN` unset: those suites use fakes.
   - `PUSH_SEND_SECRET` is set by `push:cron`.
4. **Auth:** nothing extra. `auth:config` sets the code emails; the tests make users with the secret key.
5. **The `GOOGLE_ID_TOKEN` check** in `test:social-sign-in` stays optional: it needs the Google client IDs added to the
   test project’s Google provider.

After that, only `bun run db:push` and `bun run functions:deploy` from main touch live, and the tests never do.

## EAS builds (branch `eas-setup`)

1. Done 15 December: the EAS project is `@fourcore-nutrition/fourcore` (owner and project ID in `app.config.ts`), and
   `apps/mobile/eas.json` has three profiles:
   - `development`: development client, iOS simulator, Android APK
   - `preview`: internal, Android APK
   - `production`: store builds, build numbers kept by EAS
   `expo-dev-client` is added, which development builds need. The Android keystore was generated and is kept by EAS.

2. Done 15 December: `EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY` is on EAS for development, preview and production
   (sensitive).

3. Done (checked 18 December): the app’s public settings are on EAS for development, preview and production, and each
   matches `apps/mobile/.env`: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (publishable, never
   the secret key), `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`,
   `EXPO_PUBLIC_SPOTIFY_CLIENT_ID`, `EXPO_PUBLIC_META_APP_ID` and `EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY`.

## Push notifications (branch `claude/push-notifications`)

Built and live on the back end: the migration is applied, `push-send` is deployed and pg_cron calls it every minute
(the shared secret is in Vault and the function’s secrets, set by `bun run push:cron`). Nothing reaches a phone until:

1. **Android: Firebase.** Checked 18 December: there is no Firebase project on your Google account, and no FCM V1 key
   on EAS (expo.dev > 4Core > Credentials > Android > `com.fourcorenutrition.app` > Service credentials is empty).
   1. https://console.firebase.google.com > **Create a project**. Pick the Google Cloud project you already use for
      Google sign-in (so it is one project), name it 4Core. Google Analytics: off.
   2. In it, **Add app** > Android. Package name `com.fourcorenutrition.app`. Register, then **Download
      google-services.json**. This file is not a secret (it names the project), but keep it out of git.
   3. On expo.dev > Environment variables > **Add variables**: name `GOOGLE_SERVICES_JSON`, type **File**, upload
      that file, environments preview and production (and development). `app.config.ts` reads it; without it Android
      builds work but get no pushes.
   4. Firebase > Project settings > **Service accounts** > **Generate new private key**. This one is a secret: don’t
      email or commit it.
   5. expo.dev > 4Core > Credentials > Android > `com.fourcorenutrition.app` > **FCM V1 service account key** > **Add
      a service account key** > upload that JSON. (Or `bunx eas-cli credentials -p android` > production > Google
      Service Account > Manage your FCM V1 key.) Then delete the file from your computer.
   6. A new Android build (native config changed): `bunx eas-cli build --platform android --profile preview`.
2. **iOS: the APNs key**, once the Apple developer account is approved: `bunx eas-cli credentials -p ios` > Push
   Notifications: Manage your Apple Push Notifications Key > let EAS make one (it signs in to Apple; only you can).
3. **Optional:** if you turn on “Enhanced security for push notifications” in expo.dev > Project settings >
   Notifications, also put the Expo access token in Supabase secrets as `EXPO_ACCESS_TOKEN`. Off now, and nothing
   needs it.

## Crash reports and usage analytics (merged in #72)

Both are built and off until their keys are set. The app runs normally without them.

1. **Sentry.** Done 18 December: organisation `4core-nutrition-ltd` (EU data region), project `fourcore-app`
   (React Native). On EAS, preview and production, plain text: `EXPO_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`
   (`4core-nutrition-ltd`) and `SENTRY_PROJECT` (`fourcore-app`). **Left for you: the auth token**, so EAS builds
   upload source maps (until then builds succeed and crash reports have unreadable stacks):
   1. In Sentry, open https://4core-nutrition-ltd.sentry.io/settings/account/api/auth-tokens/ (avatar > User Settings >
      Personal Tokens) and choose **Create New Token**. Name it `eas-source-maps` and tick only: Project **Read**
      (`project:read`), Release **Admin** (`project:releases`) and Organization **Read** (`org:read`). Create.
      (An organisation token, https://4core-nutrition-ltd.sentry.io/settings/auth-tokens/, also works: its scopes are
      fixed for CI and source maps.)
   2. Copy the token once, from that page.
   3. On expo.dev: https://expo.dev/accounts/fourcore-nutrition/projects/fourcore/environment-variables >
      **Add variables**. Name `SENTRY_AUTH_TOKEN`, paste the value, visibility **Secret**, environments **preview** and
      **production**. Save. Never `EXPO_PUBLIC_`.
   Check: in a development build, Profile > Developer > Test crash, then the error appears in Sentry.

2. **PostHog: done.** EU cloud. The empty “Default project” (ID 406874) is renamed “4Core app”, and its public
   project token is on EAS as `EXPO_PUBLIC_POSTHOG_KEY`, plain text, preview and production. Nothing is sent until an
   adult member turns on Privacy and safety > Usage analytics; under 18s never send and don’t see the switch.

3. **A new native build** for both (`@sentry/react-native` is a native module; PostHog needs the new JavaScript only,
   but ships with it).

4. **Development builds started 15 December** (both read the development environment):
   - Android: https://expo.dev/accounts/fourcore-nutrition/projects/fourcore/builds/7e8dd70a-23e9-4e2d-87ea-9c2f2176c2f9
   - iOS simulator: https://expo.dev/accounts/fourcore-nutrition/projects/fourcore/builds/a14d1d83-5ef5-4883-8c5e-88f93296546e
   When they finish, install them (`bunx eas-cli build:run -p ios --latest` puts the simulator build on a simulator;
   the Android page has a QR code for a phone) and start Metro with `bunx expo start --dev-client`. They include
   the native modules listed under “A new native build” below, and react-native-keyboard-controller (#55).

5. **iOS device and store builds** need the Apple developer account. Once it is approved, `eas build -p ios` asks for
   the Apple sign-in to make the certificates (only you can do that), and the development profile can get a device
   variant.

## Plan engine (merged in #35, follow-up branch `plan-engine-fixes`)

1. Done: `20261225090000_plan_engine.sql` applied, game-sync deployed, test:functions and test:rls passed.

2. Done: `20261226090000_advanced_mode_setting.sql` is applied (checked 15 December: in the migration history and
   `settings.advanced_mode` exists).

3. Done 15 December: game-sync redeployed with the Lose fat rule (a logged extra session adds half its energy).
   test:game-sync 15/15, test:functions 30/30, test:rls 477/477.

4. **A new native build** for the launch splash (Part 0: the splash is the background alone, `splash-blank.png`).
   `app.config.ts` changed, so the store app only shows it after the next EAS build.

5. **Screenshots of the Sport and Marathon members’ weeks in the app.** I would have to type their passwords into a
   build that talks to the live Supabase project, which I don’t do. Their saved weeks are in
   `docs/screenshots/plan-engine/members-weeks.md` (read from the database). To see them in the app: sign in on the
   simulator with the details in `apps/mobile/.env.sim-user`. Delete the test members after with
   `bun run test:sim-user -- --delete`.

## Health imports (branch `health-imports`)

1. Done 15 December: `GOOGLE_HEALTH_CLIENT_SECRET` is set in Supabase and Google Health no longer shows “Coming
   soon” (test:functions now checks it). The steps are kept below for a new secret.

   **Google Health secret (Supabase).** Google no longer shows an existing secret, so you need the one you saved when
   you made the “4Core Web (Supabase)” client, or a new one:
   - Google Cloud console, project 4Core App (signed in as yusuf@4corenutrition.com) > Google Auth Platform > Clients >
     4Core Web (Supabase). Only if you don’t have the secret: click **Add secret**, copy it. Leave the old secret
     enabled: Google sign-in still uses it.
   - Supabase dashboard > Project Settings > Edge Functions > Secrets > Add: name `GOOGLE_HEALTH_CLIENT_SECRET`,
     value the secret. Google Health shows “Coming soon” until this is set.
   - Optional: `GOOGLE_HEALTH_CAP` (default 90 members; `none` removes it). `GOOGLE_HEALTH_ENABLED=0` switches it off.

2. **Google Health test users.** The consent screen is in Testing, so only listed accounts can connect (and their
   access lasts 7 days at a time). Google Auth Platform > Audience > Test users > Add users: each tester’s Google
   email. Their Google account must also be set up in the Google Health app, or 4Core shows “Set up Google Health first”.

3. **Google Health verification (before more than 100 members).** The three Google Health scopes are restricted, so
   going to Production needs Google’s verification and a security assessment. Google Auth Platform > Verification
   centre. Until then the cap of 90 keeps us inside the 100-user limit.

4. **Strava: connect your own account in the simulator to finish the end-to-end test.** Done so far: the app and
   secrets are set, the webhook is subscribed (`bun run strava:webhook`, subscription 397930), and the official
   Connect with Strava button and Powered by Strava logo are in (screenshots in `docs/screenshots/strava/`). Only you
   can do the rest: the athlete limit is 1 and it needs your Strava sign-in. On the Mac:
   1. From `apps/mobile`, start Metro: `bunx expo start --dev-client`. If the development build isn’t on the
      simulator yet: `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 bunx expo run:ios`.
   2. In the simulator (the iPhone 17 is already signed in to your 4Core account), go to Profile > Connected apps
      and tap **Connect with Strava**.
   3. Strava’s page opens in the browser (the simulator has no Strava app). Sign in, tick “View data about your
      private activities”, then tap Authorize. You come back to Connected apps, which shows “Connected”, and your
      recent activities come in.
   4. Webhook check: on strava.com on the Mac, add an activity (+ > Add manual entry, a 10 minute walk is enough),
      or rename one from the last few days. Within a minute it should appear, or change, in 4Core under Train >
      History, with Powered by Strava under it.
   5. Tell me it’s done. I check the connection, the webhook event in the `connections` logs and the imported
      session, then mark this item done.

   Then apply for a higher athlete limit from https://www.strava.com/settings/api with the screenshots in
   `docs/screenshots/strava/`.

5. **Health Connect on Android.** Needs a native package and an Android build. EAS can now make the build (no Java
   or Android SDK needed on the Mac). Steps: `cd apps/mobile && bunx expo install react-native-health-connect expo-health-connect`, add the
   plugin to `app.config.ts`, plug the reader into `src/lib/health-connect.ts` (`setHealthConnectReader`), set
   `FEATURES.healthConnect` to true, then an EAS Android build. Google Play also asks for a Health Connect declaration
   (Play Console > App content > Health apps) before release.

## From earlier

6. **Google sign-in on the simulator.** Google’s sign-in page is open in the simulator: sign in with a test-user
    Google account. Then I check onboarding, an existing account, and run the linking test.

7. Done 15 December: **EAS env var for Maps.** `EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY` is on EAS for all three
    environments (see EAS builds above).

## Settings screen (branch `settings-screen`)

1. Done 13 December: migration `20261227090000_settings_screen.sql` applied, `squad`, `bug-report` and
   `export-data` deployed. test:rls 477/477 and test:functions 29/29 passed.

2. Done 13 December: migration `20261228090000_who_can_find_me.sql` applied (test:rls 477/477) and `game-sync`
   redeployed (test:functions 29/29, test:game-sync 15/15).

3. Done 13 December: `support@4corenutrition.com` is the real support address. Done 15 December: the support@ and
   privacy@ inboxes are set up.
   `SUPPORT_EMAIL`, `SUPPORT_FROM` and `RESEND_API_KEY` are set.

4. Done 13 December: the help page has Yusuf’s text, with menu paths and facts matched to the app.

5. **A new native build.** `expo-sensors` (shake to report), `react-native-view-shot` (the shake report attaches the
   screen) and `expo-store-review` (Rate 4Core) are new native modules, and the photo library permission is gone
   from Info.plist. Until the next EAS build, shaking does nothing and Rate 4Core opens the App Store page.

6. Done 15 December: **Week starts on** Sunday runs the Train week, plan days and weekly totals Sunday to Saturday.
   Sessions stay on their weekdays. Leagues still close on Monday.

7. **4Core Plus.** Subscription shows a placeholder and Restore purchases (Apple requires it). It does the work once
   RevenueCat is added (`apps/mobile/src/lib/purchases.ts`).

8. **After Apple approval.** Restore the Apple Health wording in Nutrition, Privacy and safety and the steps
   challenge (they say Google Health and Health Connect until Apple Health is built). Listed under TODO in CLAUDE.md.

9. Done: `20261229090000_analytics_consent.sql` is applied (checked 15 December: in the migration history and
   `analytics` is in `consent_kind`). PostHog can be added, started only from `src/lib/analytics.ts`.

## Spotify Business resubmission (branch `claude/spotify-business-resubmission-34647c`)

1. **Tick the same two scopes on the Spotify application:** `user-read-playback-state` and
   `user-modify-playback-state`. Nothing else. Redirect URI `fourcore://spotify-callback`, iOS bundle ID and Android
   package `com.fourcorenutrition.app`. Everything for the form is in `docs/spotify-review/README.md`.

2. **Real links for the 4Core playlists.** Every playlist in `packages/core/src/music-playlists.ts` still has a
   `PLACEHOLDER` link, so the playlist list (Show list on the music card) is off behind `FEATURES.musicPlaylists` in
   `apps/mobile/src/lib/features.ts`. Make the playlists on Spotify and Apple Music, paste each link in, then set the
   flag to true. Until then the card offers only the member’s own music. When it goes on, add the playlists back to the
   privacy page (`apps/site/pages/privacy.html`): the Music row in the table, and “start a 4Core playlist” in the Spotify
   section.
