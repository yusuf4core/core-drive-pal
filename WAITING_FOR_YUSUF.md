# Waiting for Yusuf

Things only you can do. Everything else is built around them, behind a flag or placeholder.

## Plan engine (branch `plan-engine`)

1. **Go-ahead for migration `20261225090000_plan_engine.sql`.** It adds the Lose fat goal (`lose` to `goal_type`) and
   `apply_plan_week`, which saves each new week of a plan the engine made (the long run grows, deloads, event phases),
   and `known_lifts.exercise_id`, which keeps which alternative a best lift was typed in for (leg press for the squat).
   Saving best lifts needs that column, so until it is applied, “Know your best lifts?” cannot be saved on this branch.
   Nothing is applied yet. Say “apply it” and I run `bun run db:push`, then `bun run db:types` and the RLS and
   onboarding checks. Until then: choosing Lose fat cannot be saved, and engine plans stay on their first week (the
   app carries on, it just does not move the week on). The PR stays without auto-merge until this is applied, so main
   never asks the database for something it does not have.

2. **Go-ahead to deploy game-sync before 16 December.** Scoring version 4 (from 16 Dec) scores the 4 Cores, protein
   and water XP against the engine’s daily targets. game-sync needs redeploying (`bun run functions:deploy`, then
   `bun run test:game-sync`) for the server to agree with the phone. If it goes later, days before the deploy keep
   the version 3 score, which is fine; or I move the date on.
   game-sync on this branch also reads `known_lifts.exercise_id`, so deploy it only after the migration.

   game-sync on this branch also reads Log activity energy (`cardio_sessions` with the workout): from version 4 an
   extra activity adds its energy to that day’s Energy target. No migration needed for that part.

3. **A new native build** for the launch splash (Part 0: the splash is the background alone, `splash-blank.png`).
   `app.config.ts` changed, so the store app only shows it after the next EAS build.

4. **Screenshots of the Sport and Marathon members’ weeks in the app.** I would have to type their passwords into a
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
