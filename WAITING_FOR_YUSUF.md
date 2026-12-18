# Waiting for Yusuf

Things only you can do. Everything else is built around them, behind a flag or placeholder.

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

## Crash reports and usage analytics (branch `claude/monitoring-eas-env`)

Both are built and off until their keys are set. The app runs normally without them.

1. **Sentry.** Make a React Native project in Sentry, in the **EU** data region (the privacy policy says EU). Then on
   EAS, for preview and production (and development if you want the test crash to report):
   - `EXPO_PUBLIC_SENTRY_DSN`: the project’s DSN (public, plain text).
   - `SENTRY_ORG` and `SENTRY_PROJECT`: the organisation and project slugs (plain text).
   - `SENTRY_AUTH_TOKEN`: an organisation auth token, visibility **secret**. Never `EXPO_PUBLIC_`.
   Until all three of the last ones are set, builds succeed and upload no source maps. Check: in a development build,
   Profile > Developer > Test crash, then the error appears in Sentry (with a readable stack once a preview build
   uploads source maps).

2. **PostHog.** Make a project in PostHog’s **EU** cloud and put its project API key on EAS as
   `EXPO_PUBLIC_POSTHOG_KEY` (public). Nothing is sent until an adult member turns on Privacy and safety > Usage
   analytics; under 18s never send and don’t see the switch.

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
