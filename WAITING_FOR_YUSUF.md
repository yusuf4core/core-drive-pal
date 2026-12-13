# Waiting for Yusuf

Things only you can do. Everything else is built around them, behind a flag or placeholder.

## Plan engine (merged in #35, follow-up branch `plan-engine-fixes`)

1. Done: `20261225090000_plan_engine.sql` applied, game-sync deployed, test:functions and test:rls passed.

2. **Go-ahead for migration `20261226090000_advanced_mode_setting.sql`.** It adds `settings.advanced_mode` (off by
   default) so Advanced mode follows the member to a new phone. Until it is applied the app keeps it on the phone and
   keeps trying to send it, so nothing breaks. Say “apply it” and I run `bun run db:push`, `bun run db:types` and
   `bun run test:rls`.

3. **Go-ahead to redeploy game-sync before 16 December.** The follow-up changes the version 4 rule: for Lose fat a
   logged extra session adds half its energy to the day’s target, not all of it. Run `bun run functions:deploy`, then
   `bun run test:game-sync`, after the follow-up PR merges.

4. **A new native build** for the launch splash (Part 0: the splash is the background alone, `splash-blank.png`).
   `app.config.ts` changed, so the store app only shows it after the next EAS build.

5. **Screenshots of the Sport and Marathon members’ weeks in the app.** I would have to type their passwords into a
   build that talks to the live Supabase project, which I don’t do. Their saved weeks are in
   `docs/screenshots/plan-engine/members-weeks.md` (read from the database). To see them in the app: sign in on the
   simulator with the details in `apps/mobile/.env.sim-user`. Delete the test members after with
   `bun run test:sim-user -- --delete`.

## Health imports (branch `health-imports`)

1. **Google Health secret (Supabase).** Google no longer shows an existing secret, so you need the one you saved when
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

5. **Health Connect on Android.** Needs a native package and an Android build, which I can’t make here (no Java or
   Android SDK). Steps: `cd apps/mobile && bunx expo install react-native-health-connect expo-health-connect`, add the
   plugin to `app.config.ts`, plug the reader into `src/lib/health-connect.ts` (`setHealthConnectReader`), set
   `FEATURES.healthConnect` to true, then an EAS Android build. Google Play also asks for a Health Connect declaration
   (Play Console > App content > Health apps) before release.

## From earlier

6. **Google sign-in on the simulator.** Google’s sign-in page is open in the simulator: sign in with a test-user
    Google account. Then I check onboarding, an existing account, and run the linking test.

7. **EAS env var for Maps.** `EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY` is in `apps/mobile/.env` only. Add it to EAS
    (expo.dev > project > Environment variables) for Android builds.

## Settings screen (branch `settings-screen`)

1. **Go-ahead for migration `20261227090000_settings_screen.sql`.** Adds the Settings columns (theme, units, haptics,
   reduce animations, rest times, warm-ups, barbell, Hide numbers, water reminder interval, shake to report), five
   notification switches, the `bug_reports` table with its rate limit, the private `bug-screenshots` bucket, a
   `profile` kind for held items, and a trigger so a bio is saved only after the squad function’s checks. Nothing is
   dropped or rewritten. Until it is applied, every choice works on the phone and keeps trying to sync. Say “apply it”
   and I run `bun run db:push`, `bun run db:types` and `bun run test:rls`.

2. **Go-ahead to deploy three edge functions:** `squad` (new `avatar` and `bio` actions: profile photos and bios are
   moderated before friends see them), `bug-report` (new: emails support a summary of each report) and `export-data`
   (now includes bug reports and their screenshots). Then `bun run test:functions`. Until then, adding a photo or bio
   and sending a report say “That didn’t work”.

3. **The support email address.** The app shows and emails `support@4corenutrition.com` (`apps/mobile/src/lib/support.ts`).
   Tell me the real one. Then in Supabase > Edge Functions > Secrets add `SUPPORT_EMAIL` (where reports go) and, once
   app.4corefuel.com is verified in Resend, `SUPPORT_FROM` (for example `4Core <support@app.4corefuel.com>`). Until
   `SUPPORT_EMAIL` is set, reports are saved in `bug_reports` but not emailed.

4. **The help page wording** (`apps/site/pages/help.html`, app.4corefuel.com/help). A first draft of 12 short answers.
   Change anything, especially the reply time (“within two working days”).

5. **A new native build.** `expo-sensors` (shake to report) and `expo-store-review` (Rate 4Core) are new native
   modules. Until the next EAS build, shaking does nothing and Rate 4Core opens the App Store page.

6. **Week starts on.** Saved, but plans and leagues still run Monday to Sunday (leagues close on Monday by design).
   Say if a Sunday start should reorder the Train week, and I’ll do it.

7. **4Core Plus.** Subscription shows a placeholder and Restore purchases (Apple requires it). It does the work once
   RevenueCat is added (`apps/mobile/src/lib/purchases.ts`).
