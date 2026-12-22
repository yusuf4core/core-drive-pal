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

EAS builds (the `development` and `preview` APKs, installed straight from expo.dev): these are signed with the keystore
EAS keeps for the app, which is neither the debug key nor Play's app signing key. Without a client for it, Google's
sheet on those builds fails with `DEVELOPER_ERROR` (code 10) and the app says “Couldn’t sign in with Google”. EAS uses
one keystore for every profile unless told otherwise, so one client covers both:

1. From `apps/mobile`: `bunx eas-cli credentials -p android`, choose the `preview` build profile, then
   **Keystore: Manage everything needed to build your project**. EAS prints the keystore's **SHA1 Fingerprint** (and
   SHA256). Fingerprints are public, not secrets; never choose an option that downloads or prints the keystore itself.
2. Google Cloud, same project, **Clients**, **Create client**, type **Android**. Name `4Core Android EAS`. Package
   name `com.fourcorenutrition.app`. Paste the SHA-1. **Create**.
3. If Play Console's **Upload key certificate** SHA-1 is the same as this one (EAS uploads with its keystore), this
   client is also the upload key client above: do not make it twice.
4. Nothing goes in the app or in EAS environment variables: on Android the app sends the **Web** client ID
   (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, already on EAS for `development`, `preview` and `production`), and Google
   matches the Android client by package and SHA-1. The ID token's audience is the Web client, so Supabase does not
   need this client's ID, though listing it does no harm.
5. It can take a few minutes to apply. Then install the preview APK and tap **Continue with Google**.

The SHA-256 of each key is not needed for Google sign-in. It is what `apps/site/site.config.json` lists for Android app
links.

No `google-services.json` is needed for Google sign-in: the native library takes the Web client ID from the app. That
file is only for push notifications (`GOOGLE_SERVICES_JSON`).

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

### What the app does on Android when Google sign-in goes wrong

| What happened | Google's code | What the member sees |
| --- | --- | --- |
| Closed the sheet | `12501` | Nothing: back where they were |
| No Google Play services (some phones) | `PLAY_SERVICES_NOT_AVAILABLE` | “Google sign-in needs Google Play services on this phone. Use your email instead.” |
| The build's key is not on a Google Android client | `10` (`DEVELOPER_ERROR`) | “Couldn’t sign in with Google. Try again, or use your email.” The crash report trail records `setup` |
| Google not switched on in Supabase | | “Google sign-in isn’t switched on yet.” |
| Offline | | “That didn’t work. Check your connection and try again.” |

The rules are `providerFailure` and `socialSignInError` in `packages/core/src/social-sign-in.ts`.

## Sign in with Apple

Built and hidden behind `FEATURES.appleSignIn` (false) and `APPLE_SIGN_IN=1` at build time (unset). With both off the
app, its native config and its Expo fingerprint are the same as before. The exact steps to switch it on are in
`WAITING_FOR_YUSUF.md` under “Sign in with Apple and Google on Android”.

- **iPhone**: Apple's own button (Apple first, then Google), Apple's sheet, the ID token with a SHA-256 hashed nonce to
  Supabase `signInWithIdToken`. Needs the Apple provider on in Supabase with the bundle ID as a client ID.
- **Android**: Apple has no sheet, so the drawn Apple button opens Apple's own sign-in page in an auth session. Apple
  posts the answer to 4Core's `apple-return` function, which hands it to the app at `fourcore://auth/apple`; the app
  signs in with the ID token and a nonce that never leaves the phone (`packages/core/src/apple-web.ts`, which also says
  what is and is not protected). Needs `EXPO_PUBLIC_APPLE_SERVICES_ID`. Supabase's redirect allow list is not used and
  stays empty, Apple on or off, and every auth email is a code with nothing to click. The return link never reaches
  the router (`routeForAppleReturn` in `apple-web.ts`, used by `src/app/+native-intent.tsx`): while the app is open
  the member stays where they were, and the auth session reads the link through its own listener; from closed the
  app starts at `/`. No token, code or state is ever in a route.
- **Accounts**: the same rules as Google. A new Apple account has no profile until `start_profile`; under 16 or
  stopping onboarding deletes it; a password account with the same email is linked by Supabase. Apple gives the name
  only on the first sign-in, so it is saved on the account at once (`nameToKeep`). Hide My Email addresses
  (`@privaterelay.appleid.com`) are real addresses; Account says “Hidden by Apple. Emails still reach you.”
- **Deleting the account** revokes Apple's token, as Apple requires. The confirm alert says Apple asks next. The phone
  asks Apple for a fresh code (the sheet on iPhone, Apple's page on Android; neither signs in to Supabase, so no
  account can be made or linked), and `delete-account` swaps it at Apple and revokes it
  (`supabase/functions/delete-account/apple.ts`, rules in `packages/core/src/apple-revoke.ts`). Nothing is stored.
  If Apple's sheet or page is closed, Apple fails, or it answers for another Apple Account, the member can try again
  or **Delete anyway** without Apple, and is told that nothing is deleted yet and where to remove 4Core from their
  Apple Account afterwards (`deleteAnywayWords` in core). Inert until its secrets exist; the account is deleted
  whatever Apple says.
- Preview every button state: `fourcore://dev/sign-in-buttons` (add `?flow=web` for the Android button). The deletion
  alerts: `?show=confirm`, `?show=cancelled`, `?show=apple-failed` or `?show=other-apple-id`.
