# Google sign-in setup

The app signs in with Google's own sheet on iPhone and Android and passes the ID token to Supabase
(`signInWithIdToken`). There is no web pop-up and no redirect URL. You need four things from Google: one project,
and three OAuth client IDs (Web, iOS, Android). The client secret goes only in the Supabase dashboard.

Until the IDs are in `apps/mobile/.env`, the Google button is hidden.

## 1. Google Cloud project

1. Go to <https://console.cloud.google.com> and sign in with the 4Core Google account.
2. Top bar, project picker, **New project**. Name: `4Core`. Create, then make sure it is selected.

## 2. OAuth consent screen (Google Auth Platform)

1. Menu, **APIs and services**, **OAuth consent screen** (it may open as **Google Auth Platform**). **Get started**.
2. App name `4Core`, user support email: the 4Core support address. **Next**.
3. Audience: **External**. **Next**. Contact email: yours. Agree to the policy. **Create**.
4. **Branding**: add the logo (`apps/site/public/icon-192.png` works), home page `https://app.4corefuel.com`, privacy
   policy `https://app.4corefuel.com/privacy`, terms `https://app.4corefuel.com/terms`. Authorised domain:
   `4corefuel.com`. Save.
5. **Data access**: add only the scopes `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile`. These
   are non-sensitive, so no Google review is needed. Save.
6. **Audience**: while testing, add your Google accounts under **Test users**. When ready for everyone, press
   **Publish app**.

## 3. Web client ID (Supabase checks tokens against it)

1. **Clients** (or **Credentials**), **Create client**.
2. Application type **Web application**. Name `4Core Supabase`.
3. Authorised redirect URIs: `https://<your-project-ref>.supabase.co/auth/v1/callback` (the ref is in the root
   `.env`). The app never uses it, but Supabase's Google provider expects it.
4. **Create**. Copy the **Client ID** and the **Client secret**. Keep the secret for step 6 only.

## 4. iOS client ID

1. **Create client**, type **iOS**. Name `4Core iOS`.
2. Bundle ID: `com.fourcorenutrition.app`. Leave App Store ID and Team ID empty for now (add them once the Apple
   account is approved).
3. **Create**. Copy the **Client ID** (it ends `.apps.googleusercontent.com`).

## 5. Android client IDs

Google needs one Android client per signing key. Make one for the debug key now, and one for Play later.

Debug key (development builds from `expo run:android`):

1. Get the SHA-1. After `bunx expo prebuild --platform android` (or one `expo run:android`), from `apps/mobile`:

   ```bash
   keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android | grep SHA1
   ```

   Expo's debug keystore normally gives `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. Use what the
   command prints.
2. **Create client**, type **Android**. Name `4Core Android debug`. Package name `com.fourcorenutrition.app`. Paste
   the SHA-1. **Create**. Nothing from this client goes in the app: Google matches it by package and key.

Play (release): in Play Console, **Test and release**, **App integrity**, **App signing**, copy the **App signing key
certificate SHA-1** and make a second Android client (`4Core Android Play`) with it. Do the same with the **Upload
key** SHA-1 if you install builds signed with the upload key.

## 6. Supabase

1. Supabase dashboard, your project, **Authentication**, **Sign In / Providers**, **Google**.
2. Turn on **Enable Sign in with Google**.
3. **Client IDs**: all three IDs, comma separated, Web first:
   `<web id>,<ios id>,<android debug id>` (add the Play one when you have it).
4. **Client Secret (for OAuth)**: the Web client secret from step 3. Enter it here and nowhere else.
5. Turn on **Skip nonce checks**. The native Google library cannot send a nonce on iOS, and Supabase rejects its
   tokens otherwise. The token is still checked against Google's keys and the client IDs above.
6. Leave **Allow users without an email** off. Save.
7. **Authentication**, **Sign In / Providers**, top: make sure **Allow manual linking** is off and that email
   sign-ups still need confirmation. Accounts with the same verified email are linked automatically, so a member who
   signed up with email and password and then uses Google lands in the same account.

`bun run auth:config` leaves the Google settings alone, so running it later does not switch Google off.

## 7. App config

The two public IDs the app reads are in `.env.example`; copy them into `apps/mobile/.env` (and into EAS environment
variables for store builds):

```
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<web client id>
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=<ios client id>
```

The 4Core clients (project number `793274450023`):

| Client | Client ID | Notes |
| --- | --- | --- |
| Web | `793274450023-lubnu1ie99ks98anc0mjt02j293uj6rp` | `webClientId` in the app. Its secret is only in Supabase. |
| iOS | `793274450023-5ss75m8gto1okm1iriab97tni13fof0o` | URL scheme `com.googleusercontent.apps.793274450023-5ss75m8gto1okm1iriab97tni13fof0o` |
| Android debug | `793274450023-e139jeo4mobb26gqsgoaukol40b2ui0k` | SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` |
| Android Play | `793274450023-kk7iatrnav607rfljkv1datn8njj54aq` | Play app signing key SHA-1 `0C:53:54:58:0C:FF:D2:0D:F3:B1:CF:9D:10:34:D1:30:45:A9:52:F2` |

Each ID ends `.apps.googleusercontent.com`. Supabase lists all four, Web first.

`app.config.ts` turns the iOS ID into the URL scheme Google needs. Rebuild the app (`expo run:ios`,
`expo run:android`): the scheme is native config.

## 8. Android Maps key (run, walk and ride maps)

Done for 4Core: **Maps SDK for Android** is on in the 4Core App project, and the key `4Core Android Maps` allows only
that API, only from `com.fourcorenutrition.app` signed with the debug key or the Play app signing key. The key is in
`apps/mobile/.env` and is never committed: get it from **Credentials**, **Show key**. Turning Maps on also turned on
the other Google Maps Platform APIs; nothing uses them and the key cannot reach them.

The finish summary draws the route on a map: Apple Maps on iPhone, which needs nothing, and Google Maps on Android,
which needs an API key. Without it Android draws the route as an outline. The key ships inside the app, so anyone can
read it: the restrictions below are what stop it being used anywhere else.

1. Same Google Cloud project. Menu, **APIs and services**, **Library**. Find **Maps SDK for Android** and **Enable**
   it. Google asks for a billing account on the project the first time: link one. Check Google's Maps pricing page
   for what native mobile maps cost now.
2. **APIs and services**, **Credentials**, **Create credentials**, **API key**. Then **Edit API key** (or the key's
   name) and name it `4Core Android Maps`.
3. **Application restrictions**: **Android apps**. **Add** one row per signing key, each with package name
   `com.fourcorenutrition.app` and a SHA-1:
   - the debug key, from the `keytool` command in step 5;
   - the Play **App signing key certificate** SHA-1 (Play Console, **Test and release**, **App integrity**, **App
     signing**), once the app is in Play;
   - the **Upload key** SHA-1 too, if you install builds signed with it.
4. **API restrictions**: **Restrict key**, tick only **Maps SDK for Android**. Save. It can take a few minutes to
   apply.
5. Put it in `apps/mobile/.env` (and in EAS environment variables for store builds):

   ```
   EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY=<maps api key>
   ```

6. Rebuild (`expo run:android`): `app.config.ts` writes the key into the Android manifest, which is native config.
7. Check: finish a short walk on an Android phone or emulator. The summary shows a Google map with the route. A grey
   map with the Google logo and no streets means the package name or SHA-1 does not match the key's restriction.

Never use a key without restrictions, and never this key for anything but the Android app.

## 9. Check it

1. Apply the migrations `20261221100000_social_sign_in.sql` (Google accounts start without a profile until onboarding
   saves one) and `20261222100000_walk_muscles_and_target_share.sql`.
2. `bun run test:social-sign-in` checks the back end. To also check linking, sign in once on a phone with a Google
   account that has no 4Core account, copy the ID token (or get one from the OAuth Playground with the Web client),
   and run `GOOGLE_ID_TOKEN=<token> bun run test:social-sign-in`. It makes a password account with that email, signs
   in with Google, checks it is the same account with both identities, then deletes it.
3. On a phone: new Google user from the last onboarding step, existing password account from Sign in, and a new
   Google user from Sign in (kept and signed in, onboarding from the date of birth finishes the account; under 16, or
   Cancel at the first question, deletes it).

## Sign in with Apple

Built and hidden. Once the Apple developer account is approved: turn on Sign in with Apple for the App ID, set
`FEATURES.appleSignIn` to true in `src/lib/features.ts`, build with `APPLE_SIGN_IN=1`, and enable Apple in Supabase
with the bundle ID as the client ID.
