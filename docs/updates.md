# Updates over the air

The app uses EAS Update (expo-updates). JavaScript, text, language files and bundled images ship to installed apps
without a store build or review. Native changes still need a build.

## How it is set up

- **Channels:** each build profile in `apps/mobile/eas.json` has one: `development`, `preview`, `production`. A build
  only ever asks its own channel for updates. Each channel points at the branch of the same name.
- **Runtime version:** `fingerprint` (`apps/mobile/app.config.ts`). It is a hash of the native side: native modules,
  plugins, native config. An update reaches only builds with the same fingerprint, so it can never run on a build
  whose native code does not match it.
- **When it applies:** the app checks on launch and downloads in the background. The new update runs on the next cold
  launch. Allow up to two: one downloads, the next runs it.

## What ships how

| Change | How it reaches members |
| --- | --- |
| Copy, language files, a new language (`docs/languages.md`), screens, rules in `packages/core` | Update |
| Images and fonts loaded by JavaScript | Update |
| A new native module, a changed config plugin, `supportedLocales`, permissions text, app icon | New build |
| Expo SDK upgrade | New build |

If you are not sure, compare fingerprints. If they differ from the build on members’ phones, it needs a build:

```bash
bunx expo-updates runtimeversion:resolve --platform ios
```

The fingerprint also reads the build environment (`app.config.ts` uses `EXPO_PUBLIC_*` keys to choose plugins), so
always publish with the same `--environment` the build used.

## Publish

Run from `apps/mobile`, signed in to the `fourcore-nutrition` account. Preview first, check it on a preview build,
then production.

```bash
bunx eas-cli update --channel preview --environment preview --message "Wording fixes"
```

```bash
bunx eas-cli update --channel production --environment production --message "Wording fixes"
```

To try an update in a development build, open the dev menu’s Extensions tab, or publish to the `development` channel.
Development builds do not apply updates on launch the way release builds do.

To roll out slowly, start the production channel at a share of members, then raise it once crash rates look normal:

```bash
bunx eas-cli channel:rollout production --action create --percent 10
```

## Roll back

Choose a previous update, or the update built into the app, for the channel:

```bash
bunx eas-cli update:rollback
```

Publish an earlier update again by its group ID (`bunx eas-cli update:list --branch production` lists them):

```bash
bunx eas-cli update:republish --group <group-id> --destination-channel production --message "Roll back wording"
```

Go back to what each build shipped with, for one runtime:

```bash
bunx eas-cli update:roll-back-to-embedded --channel production --runtime-version <fingerprint> --message "Back to the build"
```

A rollback is itself an update: phones pick it up on their next one or two cold launches.

## Rules

- Never publish to production without a check on a preview build first.
- Updates follow the same release rules as builds: no warnings on start (`docs/RELEASE_CHECKLIST.md`).
- An update cannot add native capabilities. If something needs a new native module, it waits for the next build.
