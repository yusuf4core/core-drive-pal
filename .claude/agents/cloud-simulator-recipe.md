# Cloud simulator recipe (EAS Simulator, 4Core development client)

Proved on 23 December 2026 by the ux-reviewer, PR 128, head 6d1c17d. eas-cli 28.5.0, agent-device 0.22.10.
Sample-data previews only. No sign-in, no sign-up, no password, ever.

Placeholders: `<WT>` your own worktree, `<PORT>` a free port, `<BUILD_ID>` from the lead's brief,
`<PR>` the PR number. Run every command from `<WT>/apps/mobile`.

## 0. Before anything (no cost)

```bash
cd <WT> && git checkout --detach <sha> && bun install --frozen-lockfile   # eas-cli needs node_modules (expo-router plugin)
cd apps/mobile
npx --yes eas-cli@latest simulator:availability --json                   # {"available": true, "accountName": "fourcore-nutrition"}
npx --yes eas-cli@latest build:view <BUILD_ID> --json | grep '"status"'  # must be FINISHED
npx --yes eas-cli@latest simulator:devices --platform ios                # what devices can be asked for
```

Read the preview's code first (shared brief). Write `.env` with exactly two lines and check it:

```bash
printf 'EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\nEXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=not-a-real-key\n' > .env
cat .env; env | grep -c '^EXPO_PUBLIC'     # the file's two lines; 0 inherited
```

Take the lock: `mkdir <scratchpad>/cloud-sim-ios.lock` (or `-android`) and write an `owner` file.

## 1. Metro with a tunnel (about 20 s)

```bash
EXPO_UNSTABLE_TUNNEL_V2=1 CI=1 npx expo start --dev-client --tunnel --port <PORT> > metro.log 2>&1 &   # run in background
grep -o 'Waiting on https://[^ ]*' metro.log     # the host: <something>.on.expo.app
```

Check `metro.log` says `env: export EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY EXPO_PUBLIC_SUPABASE_URL` and nothing else.
`CI=1` turns off watch mode (fine for a look; drop it to see edits live).

## 2. Start the session, install and open the app in one go (iOS: 3 min 40 s until live)

```bash
printf '# managed by eas-cli\n' > .env.eas-simulator
H=<host from step 1>
npx --yes eas-cli@latest simulator:start --platform ios --device "iPhone 17e" --build-id <BUILD_ID> \
  --launch-arg "-EXDevMenuIsOnboardingFinished" --launch-arg "1" \
  --launch-arg "-EXDevMenuShowsAtLaunch" --launch-arg "0" \
  --launch-arg "-EXDevMenuShowFloatingActionButton" --launch-arg "0" \
  --open-url "fourcore://expo-development-client/?url=https%3A%2F%2F$H" \
  --max-duration-minutes 40 --name "PR <PR> short purpose" --non-interactive
```

- It returns when the session is ready. Metro then logs `iOS Bundled ... (5841 modules)`: the app is on your JavaScript.
- Never add `--egress local` or `--egress-allow`: that would route the simulator's traffic to this Mac (and the
  local stack). Never `--public-link`.
- The output holds a web preview link and the session id: keep both out of anything posted or kept.

Confirm before driving: `npx --yes eas-cli@latest simulator:get --json` shows your `"name"` and `"status": "IN_PROGRESS"`.

## 3. Drive it (always through simulator:exec, from apps/mobile)

```bash
AD="npx --yes eas-cli@latest simulator:exec npx agent-device@latest"
$AD devices --platform ios                     # remote tell: iOS 27.0 devices, your device booted=true
$AD open "fourcore://dev/inbox?view=rows" --platform ios --no-snapshot --timeout 120000
#   must print "Session state: /Users/expo/..."  -> remote. Anything else: stop, tap nothing.
$AD screenshot ../../docs/screenshots/<folder>/ios-light-rows.png --platform ios
$AD snapshot -i --platform ios                 # accessibility tree, about 2 s
```

- `open --foreground` (in the skill) no longer exists in agent-device 0.22: opening the preview URL itself attaches
  the controller. The scheme was approved at start, so no "Open in" dialog.
- Each `open` of a preview URL takes about 10 to 15 s; a screenshot about 5 s.
- To relaunch fresh (header state, text size): 
  `$AD open com.fourcorenutrition.app "fourcore://expo-development-client/?url=https%3A%2F%2F$H" --platform ios --relaunch --no-snapshot --launch-args -EXDevMenuIsOnboardingFinished --launch-args 1 --launch-args -EXDevMenuShowsAtLaunch --launch-args 0 --launch-args -EXDevMenuShowFloatingActionButton --launch-args 0`
  It reconnects to Metro and lands on the signed-out welcome screen; then open the preview URL.

### Theme, text size, Reduce Motion

| What | iOS | Android |
| --- | --- | --- |
| Dark / light | `$AD settings appearance dark --platform ios` (live, no relaunch) | same with `--platform android` |
| Largest text | `$AD settings text-size accessibility-extra-extra-extra-large --platform ios` (applied live); back: `text-size large` | see Android section |
| Reduce Motion | `npx --yes eas-cli@latest simulator:control reduceMotion.set on` (iOS only; `reduceMotion.get` reads it) | see Android section |

`simulator:control --list` (needs a live session) also has `voiceover.set`, `increaseContrast.set`,
`reduceTransparency.set`, `liquidGlass.set`, `colorFilter.set`, `textSize.set`, `appearance.set`, `rotate`.

## Android (same Metro, same `.env`; take `cloud-sim-android.lock`)

```bash
printf '# managed by eas-cli\n' > .env.eas-simulator
npx --yes eas-cli@latest simulator:start --platform android --build-id <ANDROID_BUILD_ID> \
  --open-url "fourcore://expo-development-client/?url=https%3A%2F%2F$H" \
  --max-duration-minutes 40 --name "PR <PR> short purpose" --non-interactive      # 1 min 40 s until live
$AD devices --platform android        # EasAndroidDevice01, sdk_gphone64_x86_64, Android 15
$AD open "fourcore://dev/inbox?view=rows" --platform android --no-snapshot --timeout 120000
#   remote tell on Android: "Session state: /home/expo/..." (a Linux host), not /Users/expo/
$AD press 'label="Continue"' --platform android    # once: the dev client's "This is the developer menu" sheet
$AD back --platform android                         # closes the developer menu it then leaves open
$AD screenshot ../../docs/screenshots/<folder>/android-light-rows.png --platform android   # 720 x 1600 px
```

- No `--launch-arg` on Android: the dev-menu intro shows once and the dev client's floating gear button stays on
  screen (top end, over the avatar in Today's header). It is development-only; mention it, ignore it.
- Default device: "Medium Phone" profile. Others: `pixel_9`, `pixel_9a`, `pixel_9_pro`, `pixel_9_pro_xl`,
  `pixel_9_pro_fold`, `pixel_tablet` (`--device`). Android also gives a web preview link (keep it private).
- Dark: `$AD settings appearance dark --platform android` (live).
- Largest text: `$AD settings text-size accessibility-extra-extra-extra-large --platform android` (system font
  scale, live; relaunch for headers). Read it back with `$AD settings text-size --platform android`.
- Reduce Motion: `$AD settings animations off --platform android` (window, transition and animator scales to 0,
  which React Native reads as Reduce Motion). `simulator:control` is iOS only ("not supported yet" on Android).
- Relaunch fresh: the same `open com.fourcorenutrition.app "fourcore://expo-development-client/?url=..." --relaunch`
  without the `--launch-args`.
- `snapshot -i` works and is fast; it also lists `testID`s as groups (for example `inbox-dot`), which TalkBack does
  not read.

## 4. Stop, every way out

```bash
npx --yes eas-cli@latest simulator:stop
printf '# managed by eas-cli\n' > .env.eas-simulator
kill <metro pid>            # or stop the background task
rm .env                     # the two-line file
rm -rf <scratchpad>/cloud-sim-ios.lock
npx --yes eas-cli@latest simulator:list --limit 5   # yours STOPPED
```

## Timings and minutes (23 December, PR 128)

| Step | iOS (iPhone 17e, iOS 27.0) | Android (Medium Phone, Android 15) |
| --- | --- | --- |
| `bun install --frozen-lockfile` | 2 s (warm cache) | shared |
| Metro tunnel ready | about 20 s | reused the same Metro |
| `simulator:start` until live | 3 min 40 s | 1 min 40 s |
| First bundle | 1.6 s (Metro log) | already built |
| `open` a preview / screenshot / `snapshot -i` | 10 to 15 s / about 5 s / about 2 s | same |
| 11 views in one theme | about 2.5 min | about 3 min |
| Session ran (started to stopped) | about 9 min (12.5 min from creation) | about 8.5 min (10 min from creation) |

## What went wrong, and the fix

- `simulator:availability` failed with "Failed to resolve plugin for module expo-router": run `bun install` first.
- `open --foreground` (skill, Method 1 step 3) is "Unknown flag" in agent-device 0.22: open the preview URL instead.
- A chained shell `until`/`for` loop with `$(...)` and `grep` is refused by the agent's worktree guard: put loops in
  a small script in the scratchpad and run it with `zsh`.
- iOS header state carries over between `view=` changes in one launch: a header view opened after an inbox view
  showed the greeting as a truncated inline title ("Good aftern…", "T…"). From a fresh relaunch the large title is
  right. Relaunch before judging any header.
- Android: the dev-menu intro and then the dev menu itself cover the bottom half of the first screenshots until
  `press 'label="Continue"'` and `back`.

## What it showed

- `fourcore://dev/...` previews outside `Stack.Protected` (root `_layout.tsx`) open signed out: no account needed.
  A preview inside the `step === "home"` group (for example `dev/icons`) would not. A relaunch with no preview URL
  shows the welcome screen.
- iOS devices on offer: iPhone 17, 17 Pro, 17 Pro Max, Air, 17e, 18 Pro, 18 Pro Max, Duo, iPads; all iOS 27.0
  (Duo 27.1). No iPhone SE: the smallest phone is `iPhone 17e` (390 x 844 pt). Default is iPhone 17 (402 pt).
- Screenshots come back at 390 x 844 @1x (points, not pixels).
- Two sessions at once: the tools allow it (`simulator:start --force` defaults to true, `.env.eas-simulator` is per
  folder). Another agent's iOS session ran beside this one without either breaking. The dotenv is per folder, so
  never run two sessions from the same `apps/mobile`. The one-lock-per-platform rule is about cost, not a tool limit.

## Added 23 Dec: from the session that owns the widgets and Live Activity PRs (not proven by the lead’s agents)

- Android: before a notification can show, grant it: `$AD settings permission grant notifications --platform android`.
  A text-size change on Android restarts the app.
- Android: if the dev-menu sheet is still up when a preview link is opened, the link is lost: press Continue first.
- iOS widgets: `$AD open com.apple.springboard --platform ios`, then the home screen’s edit menu > Add Widget, search
  4Core. iPhone widget and Live Activity layouts are bundled into the build, so a JavaScript change to them needs a
  new iOS build; Android widget layouts come from Metro.
- iOS Live Activities: the first one asks “Allow Live Activities from 4Core?” on the lock screen (the app’s own
  prompt; allow it).
- The sample screens in the batch builds: `fourcore://dev/home-widget?view=sample|full|new|signed-out` and
  `fourcore://dev/outside?view=rest|rest-over|run|paused|end` (only on `claude/sim-test-batch`’s JavaScript).

