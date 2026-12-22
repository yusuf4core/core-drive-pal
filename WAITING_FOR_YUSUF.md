# Waiting for Yusuf

Things only you can do. Everything else is built around them, behind a flag or placeholder.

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

## Sign in with Apple and Google on Android (branch `claude/sign-in-apple-google`)

Built and tested as far as possible without the Apple account. Nothing here was entered by an agent: every console,
secret and setting below is yours. Sign in with Apple stays off until step C8.

### A. Google sign-in on Android (can be done now)

1. **A Google Android client for the EAS keystore.** The `development` and `preview` APKs from EAS are signed with the
   keystore EAS keeps, which is not the debug key or Play's app signing key, so Google sign-in on them fails with
   `DEVELOPER_ERROR` until it has its own client. From `apps/mobile`: `bunx eas-cli credentials -p android` > build
   profile `preview` > Keystore. Copy the **SHA1 Fingerprint** it shows (a fingerprint is public; never download the
   keystore). Google Cloud console > the 4Core project > Google Auth Platform > **Clients** > **Create client** >
   **Android**, name `4Core Android EAS`, package `com.fourcorenutrition.app`, the SHA-1. Create. If it matches the
   Play **Upload key certificate** SHA-1 (Play Console > Test and release > App integrity > App signing), it is the
   same key: one client is enough.
2. Nothing to add to EAS: the app sends the Web client ID (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, already on EAS for
   `development`, `preview` and `production`). No `google-services.json` is needed for sign-in.
3. **Publish the consent screen** out of Testing (Google Auth Platform > **Audience** > **Publish app**) before
   anyone outside the test users signs in. The scopes are non-sensitive, so Google does not review it.
4. **Check on an Android phone** with a preview build (EAS Android builds are paused until the free allowance renews): a new Google account from the last onboarding step; an
   existing password account with the same email from Sign in (lands in it); a new Google account from Sign in
   (onboarding finishes it; under 16, or stopping at the first question, deletes it); sign out; delete the account
   (Profile > Account > Delete account).

### B. Code-only auth emails (once this branch is merged, Apple or not)

1. From an up-to-date main, after the merge: `bun run auth:config`. It now sends a code-only template for all six
   Supabase auth emails (sign-up, password reset, magic link, email change, invite, reauthentication), so no auth
   email carries a link, and it keeps the redirect allow list empty. Before this, the magic link, email change and
   invite emails were Supabase's defaults with a link to click. Check its printout says
   `templates_have_code_and_no_link: true` and `uri_allow_list: ""`.
2. Check once on a phone: Profile > Account > Email, change it. With **Secure email change** on (Supabase's default,
   step B3), a code goes to the new address and another to the current one, each with nothing to click. The app asks
   for the new address's code, then for the current address's code, and says “Email changed.” only once the account
   really has the new email. Check Profile > Account shows the new address afterwards.
3. **Your decision: Secure email change** (Supabase > Authentication > Sign In / Providers > Email > Secure email
   change). The app works either way.
   - **On (Supabase's default, recommended):** both addresses must confirm. If someone gets into an account, they cannot
     move it to their own email without a code from the member's inbox too. The cost is one more code to type.
   - **Off:** only the new address confirms: one code, quicker. What it trades away: a person with brief access to a
     signed-in phone could move the account to an email they control, and the member's inbox gets no code to stop it.
     If you turn it off, the app needs no change: it sees the email change after the first code.

### C. Sign in with Apple (once the Apple developer account is approved)

How Android works (so you can judge step C5): Apple has no sheet on Android, so the app opens Apple's own sign-in
page. Apple posts the answer to 4Core's `apple-return` function, which sends it on to the app at
`fourcore://auth/apple`. The app signs in with the ID token and a secret nonce that never leaves the phone. Supabase's
redirect allow list is not used and stays empty, so no Supabase auth flow can send tokens to the app's scheme.

1. **Apple developer account > Certificates, Identifiers & Profiles > Identifiers** > the App ID
   `com.fourcorenutrition.app` > tick **Sign in with Apple** (primary App ID). Save.
2. **A Services ID for Android**: Identifiers > **+** > Services IDs, for example `com.fourcorenutrition.signin`,
   tick Sign in with Apple > Configure: primary App ID as above, domain `<project-ref>.supabase.co`, return URL
   `https://<project-ref>.supabase.co/functions/v1/apple-return` (4Core's function, not Supabase's
   `/auth/v1/callback`). Save.
3. **A key**: Keys > **+** > tick Sign in with Apple, choose the primary App ID. Download the `.p8` (once only) and
   note its **Key ID** and your **Team ID**. Keep the file off git and out of chat.
4. **Supabase > Authentication > Sign In / Providers > Apple**: enable. **Client IDs**: `com.fourcorenutrition.app`
   (iPhone) and the Services ID from step 2 (Android), comma separated. Leave **Secret Key (for OAuth)** empty: the app
   never uses Supabase's Apple web page, so there is no 6-monthly secret to renew. Leave the redirect allow list empty.
   **Leave any “Skip nonce check” (or similar) switch off** on this provider: the nonce is what stops an ID token read
   by another app on Android from signing in.
5. **Your decision: Apple on Android, and how it comes back to the app.**
   - **As built (custom scheme):** `apple-return` sends Apple's answer to `fourcore://auth/apple`. What is protected:
     nobody can sign in with what comes back (the ID token needs the nonce that stays on the phone, and the code needs
     4Core's Apple key, which only the delete-account function has), a return the phone did not start is ignored
     (state check), and no Supabase auth flow can use this address. What is not: on Android any app can claim the
     `fourcore` scheme, and if the member picks it, that app could read the ID token, which names their Apple ID and
     email (often a Hide My Email address). The risk is a privacy leak of the email, not a way into the account.
   - **Safer (verified https App Link):** `apple-return` would redirect to `https://app.4corefuel.com/auth/apple`
     instead, which Android hands only to 4Core because `assetlinks.json` proves the site and app belong together.
     This touches `apps/site` (the path in `_redirects`/a page, and the link path in `site.config.json`) and an Android
     intent filter in `app.config.ts`, so it is yours to merge, and needs a new Android build. Not built: ask a session
     to build it if you choose it.
   - **Or iPhone only:** skip steps 2 and 6's `APPLE_SERVICES_ID`, and leave `EXPO_PUBLIC_APPLE_SERVICES_ID` unset:
     the Apple button then shows on iPhone only.
   - **If unsure:** start with iPhone only, and add Android later with the verified link.
6. **Supabase > Edge Functions > Secrets** (so deleting an account revokes Apple's token, as Apple requires):
   `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (the `.p8` file's contents) and `APPLE_SERVICES_ID` (step 2).
   Until they exist, delete-account still deletes the account and logs `apple-revoke` `not-configured`. Deploy
   functions from main as usual (`bun run functions:deploy`), which now includes `apple-return`.
7. **Hide My Email, before switching on**: Apple developer account > Services > **Sign in with Apple for Email
   Communication** > register the sending domain (`app.4corefuel.com`) and the from address Resend sends auth emails
   from, with SPF passing. Until then, codes sent to `@privaterelay.appleid.com` addresses are dropped by Apple's relay,
   and Account's line “Emails still reach you” would not be true.
8. **Switch it on**: set `appleSignIn: true` in `apps/mobile/src/lib/features.ts` (the test
   `apps/mobile/tests/apple-sign-in.test.ts` must be changed in the same commit: it fails on purpose while the flag is
   on); on EAS add `APPLE_SIGN_IN=1` and, for Android, `EXPO_PUBLIC_APPLE_SERVICES_ID` (the Services ID, public) to the
   `development`, `preview` and `production` environments (plain text); and make new iOS and Android builds: the
   capability is native config, so this cannot ship as an update.
9. **Check**: on an iPhone, Continue with Apple from the last onboarding step, from Sign in, and with an email that
   already has a password account (once with Share My Email, once with Hide My Email). With VoiceOver on, before the
   box is ticked, both buttons say dimmed and “Tick the first box to continue.”
   - **Delete an Apple account three ways.** Close Apple's sheet: “Delete without Apple?” shows, and Cancel keeps the
     account. Confirm with a different Apple Account: “A different Apple Account” shows; tap Try again with the right
     one. Then finish it, and confirm in Settings > your name > Sign-In & Security > Sign in with Apple that 4Core is
     gone. At the largest text size the delete alert's message scrolls and every button can be reached.
   - **On Android, the same with the Apple button,** and also: after Apple's page, the app lands on the next onboarding
     step, never an “Unmatched Route” screen; closing the page halfway shows nothing; and offline it says so.
10. **After the first Android Apple sign-in**: Supabase > Edge Functions > apple-return > Logs (and Invocations). Check
    no line shows an ID token, a code or the `Location` address: there should be nothing but the request. If any
    does, switch Apple off on Android (unset `EXPO_PUBLIC_APPLE_SERVICES_ID` and ship an update) and tell a session.
11. **After the first real deletion on each phone**: Supabase > Edge Functions > delete-account > Logs. The line
    `apple-revoke` should say `revoked`. `mismatch` or `failed` means Apple's token was not revoked: tell a session,
    with the outcome only (never the log's IDs).

Before switching Apple on (step C8), all four of these must be true: the nonce check is on (C4), you have chosen C5,
and you know to read apple-return's logs after the first Android sign-in (C10) and delete-account's after the first
real deletion (C11).
