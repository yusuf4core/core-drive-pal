# Apple Watch companion: scope

Plan item G8, written for a decision. No code has been written. The spec (v2, After launch, item 3) asks for an Apple
Watch app for the workout logger, Start set and the rest timer.

Checked on 21 December 2026 against `main` at `c7d3fac` and open PR #86 (rest timer and runs outside the app).

## In short

- Build it as a small native SwiftUI watch app in `apps/mobile/targets/watch`, added to the Xcode project by a config
  plugin (`@bacons/apple-targets`), so it comes back after every `expo prebuild`. React Native does not run on the watch.
- The phone stays the source of truth. The watch is a remote: the phone sends it what to show, the watch sends back
  what the member did, and the phone applies it with the same `packages/core` rules it uses today. No rules in Swift
  until a standalone stage, and then only with shared test vectors.
- Before any watch app: PR #86’s rest Live Activity should already show in the watch’s Smart Stack from watchOS 11,
  with no watch app at all. Check that on a real watch first. It may be enough for launch.
- Everything here waits on the Apple developer account, and stages 2 and 3 need a real Apple Watch to test.
- Recommendation: not before launch. Start stage 1 once the account is approved, #86 is merged and the Smart Stack
  result is known, and there are members asking for it.

## 1. What the watch app does in version 1

One job per screen. Large type, one primary action, the Digital Crown for numbers.

| Screen | Shows | Actions |
| --- | --- | --- |
| **Today** | Today’s session name and length (“Push A, 45 min”), or “No workout on today”, or “Workout on your phone” when one is running. | **Open workout** when one is running on the phone. Starting a new workout stays on the phone in v1 (see decisions). |
| **Set** | Exercise name, “Set 2 of 4”, warm-up named. Weight and reps, large. The target hint from core (“2 in reserve”). | Crown changes the focused number (weight or reps, tap to switch); steps come from `weightStep` and `repStep`. **Done** ticks the set. **Start set** when a rest is running or before the first set. |
| **Rest** | The countdown, big. “Next: Bench press, set 3 of 4” (the same words as the Live Activity, `outside-app.ts` in #86). | **-15 s**, **+15 s**, **Skip**. A haptic at 10 seconds and at zero. Ends on Start set. |
| **Finish** | Sets done of planned, time. | **Finish workout**, with one confirm. The summary, XP and feelings stay on the phone. |

Swiping sideways from Set shows a read-only list of the session’s exercises with ticks, to jump to another exercise. That
is the only secondary view.

Deliberately not on the watch: food, water, caffeine and scanning, Squad, chats, leagues and 1v1s, the AI coach, plan
editing and swaps, adding or removing exercises, notes, session feedback, share cards, settings, training together’s
live strip, and GPS runs (the run Live Activity from #86 covers runs on the wrist for now). Anything not on this list is
“open your phone”.

## 2. Options for building it

### What Expo and React Native can do on watchOS today

- React Native does not run on watchOS. Expo’s and the plugin’s documentation both say the watch app is written in
  SwiftUI. Expo SDK 58’s changelog (React Native 0.88, 15 October 2026) mentions no watchOS support.
- `expo-widgets` (SDK 58, used by #86) builds iOS widgets and Live Activities. Its reference mentions watchOS only for
  the `bannerSmall` Live Activity region and the `accented` rendering mode. It cannot build a watch app.
- EAS Update cannot change the watch app: it is native. Every watch change is a store build.
- `@appsent-co/react-native-watchos` tries to render React as SwiftUI on the watch. It is a pre-release (0.1.x). Not for
  production.

### Option A (recommended): native SwiftUI target through `@bacons/apple-targets`

- Each folder under `apps/mobile/targets/` becomes an Xcode target, described by `expo-target.config.js`. Type `watch`
  is a full watch app; `watch-widget` is a complication. The Swift source lives outside `ios/`, so it survives
  `expo prebuild --clean`, which fits our rule that `ios/` is generated and never edited.
- Entitlements (App Group, HealthKit) are set in the target config and can mirror the main app’s, so the watch uses the
  same App Group #86 adds (`group.com.fourcorenutrition.app`).
- Needs Expo SDK 53 or later, Xcode 16 or later and CocoaPods 1.16.2. Signing on EAS is described as “theoretically
  handled”; expect to check it by hand on the first build.
- The phone side is our own Expo module, `apps/mobile/modules/watch-link` (Swift, WatchConnectivity), as with
  `instagram-stories` and `apple-music`. There are third-party wrappers (`react-native-watch-connectivity`,
  `expo-watch-connectivity`); a small module of our own is easier to keep in step with the message types.
- Risk: two plugins (`expo-widgets` from #86 and `apple-targets`) will both edit the Xcode project. That they work
  together is not verified. It is the first thing to prove in stage 1.

### Option B: a hand-written config plugin of our own

Possible, but it means writing and keeping Xcode project editing code (targets, build phases, embedding, signing) that
`apple-targets` already does. Only worth it if option A fails with `expo-widgets`.

### Option C: no watch app, Live Activity only

From iOS 18 and watchOS 11 an iPhone app’s Live Activity shows in the watch’s Smart Stack automatically, with no watch
app (Apple, WWDC24 session 10068). With `supplementalActivityFamilies([.small])` it can have its own watch layout.
#86’s rest Activity would then show the countdown and next set on the wrist for free. What it cannot do: no Done, no
Start set, no steppers, and taps open the phone. Whether `expo-widgets` lets us set `supplementalActivityFamilies` is not
verified. A forum thread reports a fitness app’s Activity sitting next to Apple’s own Workout one in the Smart Stack.

### Can `packages/core` be reused?

Not on the watch: it is TypeScript and the watch has no JavaScript engine. So:

- **Stages 1 and 2: no rules in Swift.** The phone runs `packages/core` and sends the watch a ready-made view: words
  already translated, steps already worked out, the rest’s `endsAt`. The watch sends back intents. This keeps “all
  calculations in `packages/core`” true, keeps every member-facing word in the language files (the phone sends the
  watch’s labels too, from a new `watch` namespace), and lets copy change by EAS Update.
- **Stage 3 (standalone): the few rules the watch needs offline are mirrored in Swift**: tick and untick, Start set,
  rest adjust and skip, focus to the next set. That is a small part of `workout-session.ts` (`startSet`, `tickSet`,
  `adjustRest`, `skipRest`, `nextIncompleteFocus`). To keep them in step: a script in `packages/core` writes test
  vectors (a `LiveWorkout`, an event, the expected `LiveWorkout`) to JSON from the real functions, the Swift tests read
  the same file, and a core test fails if the vectors are out of date. Anything else (prefill, credit, PRs, XP) stays
  phone-only: the watch’s offline work is replayed on the phone, which works it out.

## 3. How watch and phone talk

WatchConnectivity (`WCSession`), from Apple’s documentation:

- `sendMessage` is immediate and needs the other side reachable. Sent from the watch while it is running, it **wakes the
  iPhone app in the background**. Sent from the phone, it does not wake the watch app.
- The watch counts as reachable only while its app is in front or running at high priority in the background (for
  example during a workout session).
- `updateApplicationContext` keeps only the latest dictionary. `transferUserInfo` is queued, delivered in order, and
  carries on while the sender is suspended or closed.
- The iPhone app must handle activation, inactive and deactivated, or it opts out of switching between watches.

### Message types

Every message carries `v` (protocol version), the workout `id` and a `sentAt`.

| From | Type | How sent | Contents |
| --- | --- | --- | --- |
| Phone | `state` | `updateApplicationContext`, and `sendMessage` when reachable | The view: session title, focused exercise and set, weight and reps with steps and unit, Done or Start set, rest `startedAt` and `endsAt`, next-up line, sets done of planned, labels. Or `none`. |
| Phone | `today` | `updateApplicationContext` | Today’s session line, when no workout is running. |
| Watch | `intent` | `sendMessage`, falling back to `transferUserInfo` | `{ opId, setId, kind, value, at }`, kind one of `setDone`, `setUndone`, `startSet`, `setWeight`, `setReps`, `restAdjust`, `restSkip`, `focus`, `finish`. |
| Phone | `ack` | reply to `sendMessage` | `opId` applied or ignored, and the new `state`. |

The phone applies an intent through the same functions the logger uses, via `updateLive` in `lib/live-workout.ts`.
That already saves to the phone at once and to the server 600 ms later through `LiveWorkoutSync` and the live-save
queue, which writes the whole workout by its phone-made UUID. So a set ticked on the watch is saved like one ticked on
the phone, and a replayed save cannot double.

### Rules that make it safe

- **The phone owns the workout.** The watch never edits its own copy in stages 1 and 2; it shows the last `state`, with
  a pending mark on what it has sent until the `ack`.
- **Intents say what the member wants, not “toggle”.** `tickSet` in core unticks a done set. A repeated or late “tick”
  would undo a set. So the watch sends `setDone` or `setUndone`, and the phone does nothing if the set is already that
  way. This needs a small core function (for example `setDone(w, setId, done, now)`), with tests.
- **Every intent has an `opId`.** The phone keeps the last 200 applied ids with the live workout, so a message that
  arrives twice (a `sendMessage` that timed out, then the `transferUserInfo` fallback) is applied once.
- **A set ticked on both:** both want it done, so the second is ignored. A set ticked on the watch and unticked on the
  phone: the later `at` wins, and the watch shows the phone’s answer when the `ack` arrives.
- **Weight or reps changed on both:** the later change wins, per field.
- **Times:** the phone sends `endsAt` as a clock time. The watch also gets `sentAt` and corrects for a difference
  between the two clocks of more than a second.
- **Old watch, new phone:** the phone’s JavaScript changes by EAS Update, the watch only by a build. The phone must keep
  answering every protocol version still in the store. A watch with a newer `v` than the phone knows shows “Update 4Core
  on your iPhone”.

### When the phone is out of reach

- **Stages 1 and 2:** the watch shows “Phone not nearby”, keeps the last state, and disables Done and the steppers. The
  rest countdown carries on from `endsAt`. Nothing is lost because nothing was changed.
- **Stage 3:** the watch applies intents itself with the Swift mirror, queues them with `transferUserInfo`, and the
  phone replays them in order when it is back, through the same core functions. The phone’s result wins and is sent
  back.
- **Phone app closed:** a watch `sendMessage` wakes it in the background. Whether React Native’s JavaScript is running
  in time to apply the intent is **not verified**. The safe design: the native module writes incoming intents to the
  App Group at once, and `lib/` applies them as soon as JavaScript starts. Proving this on a device is the first test in
  stage 1.

### With the Live Activity from #86

- The rest Activity stays. It is what a member without the watch app sees, and on watchOS 11 it can show in the Smart
  Stack. With the watch app installed, the Smart Stack can open the watch app from the Activity.
- Rest ending: today `rest-timer.ts` schedules a local notification for the end of rest, quiet in the app. With the
  phone locked, iOS shows phone notifications on the watch. With the watch app in front, it buzzes itself. To avoid two
  buzzes, the phone tells the watch the notification is scheduled, and the watch app plays its own haptic only while it
  is in front.
- Words for the rest line come from `packages/core/src/outside-app.ts` in #86, so the Activity, the Android notification
  and the watch say the same thing.

## 4. HealthKit on the watch

### Why

Without a workout session the watch app is suspended when the wrist drops, so it cannot buzz at the end of rest or stay
in front between sets. An `HKWorkoutSession` fixes both. From Apple’s “Running workout sessions”: the app keeps running
through the whole session when the wrist drops or another app is used, a workout icon on the watch face goes back to
it, it can alert with sound or haptics in the background, and the session records heart rate at high frequency. A
strength session is a real workout, so this is the intended use, not a trick to stay awake.

### What it needs

- The HealthKit capability on the watch App ID, and the Workout processing background mode (plus Audio if it plays
  sounds).
- `NSHealthShareUsageDescription` and `NSHealthUpdateUsageDescription` on the watch app. Permission to save workouts,
  and to read heart rate if we show it.
- The Apple developer account (HealthKit is a capability on the App ID). The Apple Health work on the phone is already
  blocked on the same account (CLAUDE.md TODO), and the two should share one decision about what 4Core writes to Apple
  Health.
- Saving the session writes an `HKWorkout` to Apple Health. If 4Core later imports workouts from Apple Health, it must
  skip its own (by source), or a session counts twice.
- If a crash happens mid-session, `recoverActiveWorkoutSession` restores it on relaunch.

### Privacy position

- Heart rate and anything from HealthKit is the member’s. In stage 3 it stays on the watch and in Apple Health. It is
  not uploaded in v1.
- If it is ever uploaded (for example average heart rate on a workout), it is own-row only, never in Squad, posts,
  leagues, 1v1s or training together’s strip, never in a share card, never in analytics.
- Never sent to the AI coach unless the `ai_coach` consent covers health data and the question needs it. Today the coach
  sends only what the question needs; heart rate would need the consent wording reviewed first (`docs/legal-review.md`).
- App Review 5.1.3: health data is not used for advertising or data mining and is not kept in iCloud. 2.5.1: HealthKit
  use must be named in the store description.

## 5. Rules that carry over

- **Under 18s:** nothing new. Session length and plan limits are set on the phone and the watch only shows them. No
  weights or targets are worked out on the watch.
- **Weights:** shown only to the member on their own wrist. Training together’s strip is fed from the phone as today,
  so Show my weights still decides what others see. The watch never shows anyone else.
- **Play fair and XP:** the watch earns nothing extra. XP still comes only from game-sync replaying the saved workout.
  No watch-only badge, no heart-rate XP, nothing in leagues. Heart rate never changes credit.
- **Reduce Motion:** the rest ring and any transition have a still version (SwiftUI’s `accessibilityReduceMotion`).
- **VoiceOver:** every control has a label (“Done, set 2 of 4”), the countdown is read at sensible steps, not every
  second, and the Crown value is announced as it changes. Dynamic Type on the watch is honoured.
- **Words:** British English, from the language files through the phone. No em dashes, no emoji, typographic quotes.
- **Complications:** a later step (`watch-widget` target): the next session, or the rest time when one is running.

## 6. What blocks it

- **Apple developer account.** Without it: no watch bundle id (`com.fourcorenutrition.app.watchkitapp`), no App Group
  or HealthKit on the App IDs, no provisioning, no TestFlight, no device install. The account is already the blocker
  for Sign in with Apple, Apple Health, Live Activities on a device and MusicKit.
- **A real Apple Watch** (and an iPhone paired with it). The watch simulator is fine for layout and the Crown in a
  basic way. Not to be trusted in the simulator (Apple’s simulator notes and forum reports): background suspension,
  WatchConnectivity between simulators (reported broken at times; `transferFile` is not supported), mirrored workout
  sessions, real heart rate, haptics and battery. Stage 1 can be built in the simulator; it cannot be signed off there.
- **Builds.** The watch target changes the native fingerprint, so it ships in a store build, never an EAS update.
  App Store Connect needs watch screenshots.
- **App Review points.** 4.2 minimum functionality (a watch app should do something useful, which the logger does).
  2.5.4 background modes used only for their purpose (workout processing during a workout). 2.5.1 and 5.1.3 for
  HealthKit as above. No ads in watch apps (2.5.18), which we do not have anyway.

## 7. Effort and order

Rough working days for one builder who knows the codebase, not counting waiting for Apple.

| Stage | What | Days |
| --- | --- | --- |
| 0 | After #86 and the account: check the rest Live Activity in the Smart Stack on a real watch; add a small watch layout if `expo-widgets` allows it. | 1 |
| 1 | Watch target through `apple-targets`, proven alongside `expo-widgets`. `modules/watch-link` (WCSession on the phone). A `watch` module in core: the view the phone sends and the intent rules (`setDone`, de-duplication), with tests. Watch screens: Rest (countdown, -15 s, +15 s, Skip, haptic in front) and Set with Done only. Behind a flag in `features.ts`, off. | 6 to 8 |
| 2 | Full logger: Crown steppers, Start set, the exercise list, Finish, Today. Offline display, version handling, VoiceOver and Reduce Motion pass. TestFlight with real watches. | 6 to 8 |
| 3 | Standalone with HealthKit: workout session, heart rate on screen, saving to Apple Health, the Swift mirror with shared test vectors, the offline queue and replay, crash recovery. Privacy and store text. | 12 to 15 |
| Later | Complications. Starting a workout from the watch. Possibly GPS runs on the watch, which is a project of its own. | - |

About 25 to 32 days for all three stages, plus device testing time.

### Risks

- `apple-targets` and `expo-widgets` in one project not getting along (stage 1, day 1 to find out).
- The background-woken phone not running JavaScript in time (stage 1 device test; the App Group inbox is the fallback).
- Phone JavaScript (updated over the air) and watch Swift (updated by build) drifting apart: the protocol version and
  the rule that the phone supports every version in the store.
- Rules drifting between TypeScript and Swift in stage 3: the shared vectors.
- A second set of native code to keep up with each Xcode and watchOS release, by a team without a Swift owner.
- Smart Stack showing our Activity next to Apple’s own Workout one, which may look doubled.
- Not verified here: whether `expo-widgets` exposes `supplementalActivityFamilies`, the current Xcode and watchOS SDK
  needed for SDK 58 builds, and how EAS signs a watch target in practice.

### Recommendation

Not before launch. Launch with #86’s Live Activity, which should already put the rest countdown on the wrist from
watchOS 11. Once the Apple account is approved and a real watch is to hand, do stage 0, then decide on stage 1 from what
members say. Stage 3 only once Apple Health on the phone is built, so both share one Apple Health decision.

## 8. Decisions for Yusuf

1. When: after launch, starting with stage 0 once the Apple account is approved? Or not at all for now?
2. Is the Live Activity in the Smart Stack enough for the first months?
3. Stage 3 (standalone, HealthKit workout session) in scope, or stop at the phone remote?
4. Can the watch start a workout, or only follow one started on the phone (v1: phone only)?
5. Should 4Core write strength workouts to Apple Health? This is shared with the phone’s Apple Health work.
6. Heart rate: show it on the watch only, or also keep it with the workout on our servers?
7. Buy a test Apple Watch (and which watchOS to support as the oldest), or rely on testers’ watches through TestFlight?

## Sources

- [Expo Apple Targets (README)](https://github.com/EvanBacon/expo-apple-targets), and its
  [watch apps guide](https://www.mintlify.com/EvanBacon/expo-apple-targets/guides/watch-apps)
- [Expo SDK 58 changelog](https://expo.dev/changelog/sdk-58)
- [expo-widgets reference](https://docs.expo.dev/versions/latest/sdk/widgets/)
- [react-native-watchos (pre-release)](https://appsent-co.github.io/react-native-watchos/)
- [Apple: WCSession](https://developer.apple.com/documentation/watchconnectivity/wcsession),
  [sendMessage](https://developer.apple.com/documentation/watchconnectivity/wcsession/sendmessage(_:replyhandler:errorhandler:)),
  [isReachable](https://developer.apple.com/documentation/watchconnectivity/wcsession/isreachable)
- [Apple: Running workout sessions](https://developer.apple.com/documentation/healthkit/running-workout-sessions)
- [Apple WWDC24: Bring your Live Activity to Apple Watch](https://developer.apple.com/videos/play/wwdc2024/10068/)
- [Apple: App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Apple Developer Forums: Live Activity next to the Workout app](https://developer.apple.com/forums/thread/762919),
  [mirrored workouts in the simulator](https://developer.apple.com/forums/thread/765469)
