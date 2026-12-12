# Waiting for Yusuf

Things only you can do. Everything else is built around them, behind a flag or placeholder.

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

4. **Strava API app.** strava.com asked for a sign-in, so I couldn’t make it. Sign in, then go to
   https://www.strava.com/settings/api and create the app:
   - Application name: `4Core`
   - Category: Training
   - Website: `https://app.4corefuel.com`
   - Authorization Callback Domain: `tktivfmhqliokvobhwnz.supabase.co`
   - Upload the 4Core icon, accept the API Agreement.
   Then in Supabase > Edge Functions > Secrets add `STRAVA_CLIENT_ID` (the number on that page) and
   `STRAVA_CLIENT_SECRET` (click Show on the Strava page and paste it yourself). Tell me when done and I’ll start the
   webhook (an admin-only call to `connections` with `{"action":"strava-subscribe"}`).
   Strava apps start limited to one athlete until Strava raises it: apply from the same page when ready.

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
