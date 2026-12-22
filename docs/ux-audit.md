# UX and accessibility audit of main

Audit of `origin/main` at `7e2398f` (21 December 2026). Scope: onboarding and sign-up, Today, Fuel and food logging,
+ Log, Train and the plan, the live workout logger, GPS sessions, Squad (feed, friends, groups, chats, challenges,
1v1), the coach, Profile and settings, celebrations and share cards. Checked against WCAG 2.1 AA, Apple’s HIG and
the Style and Mobile rules in `CLAUDE.md`.

**How this was checked.** Every finding is **source only**: worked out from the screens, the components, the tokens in
`apps/mobile/src/ui` and the language files. Nothing here was seen on screen. The one simulator available (iPhone SE,
3rd generation) was already attached to another session and running another branch’s build, so it was left alone.
Contrast ratios are computed from the token values, with translucent colours blended over the surface they sit on.
Things the repo’s tests already prevent (em dashes, emoji, straight quotes, hard-coded JSX text, raw hex, Core text
contrast) are not reported.

**Revised after code review** (PR #94, review comment 7929196893). The review checked every finding against the code.
It confirmed 21 as written and found 14 partly right. This version corrects those 14 and changes three severities:
A-022 drops to Should fix, and A-009 and A-030 drop to Nice to have. It also adds the reviewer’s contrast table and a
suggested split into fix PRs at the end. A second review (comment 7929650226) corrected A-002 (`CodeField`), A-009,
A-010 (taken-name checks) and A-011 (the stricter test and the words it finds), added a fifth fix PR and brought the
list of open PRs up to date. No severity changed.

## Summary

35 findings: **2 Blocker for launch**, **21 Should fix**, **12 Nice to have**.

| Flow | Blocker | Should fix | Nice to have |
| --- | --- | --- | --- |
| Tokens and base components (every screen) | 1 | 9 | 3 |
| Onboarding and sign-up | 0 | 1 | 2 |
| Today | 0 | 0 | 1 |
| Fuel and food logging | 0 | 1 | 1 |
| Train and the plan | 0 | 0 | 2 |
| Live workout logger | 1 | 2 | 0 |
| GPS sessions | 0 | 1 | 0 |
| Squad (chats, challenges, 1v1) | 0 | 4 | 1 |
| Coach | 0 | 1 | 1 |
| Profile and settings | 0 | 1 | 1 |
| Celebrations and share cards | 0 | 1 | 0 |

+ Log has no findings of its own. Its sheets share the base components, so A-004, A-005, A-008 and A-012 apply.

What already holds up well, and should be kept: every animation in `components/celebrate`, `HexRing`, `CountUp`,
`ListItem`, `PressableScale`, `SegmentedControl` and `LeagueBadge` has a path for the app’s own Reduce animations
setting. Text follows Dynamic Type
with sensible caps (`ui/Text.tsx:36`). Rows stack at large text sizes. Toasts stay on screen while VoiceOver is on.
Start and end are used for layout, and pointing icons flip in right to left (`ui/icons.tsx`). The copy is clean: British
spelling, no exclamation marks, no “forever”, no health claims and nothing that pressures under 18s.

## The 15 highest-value fixes

1. **A-023** Rest timer, session timer and the together strip read the countdown out every second on TalkBack.
2. **A-001** Dark `accentText` (#9b5cff) fails 4.5:1 on selected chips, tags and `surface2`. Two token values: `accentText` and `success`.
3. **A-002** Brand purple `c.accent` used as a progress, focus or selection mark in dark: 1.1 to 1.9:1.
4. **A-010** Raw Supabase and network error text reaches members in toasts, at 20 call sites.
5. **A-022** Logger set rows: VoiceOver can’t reach the tick and Start buttons in list view.
6. **A-003** White text on `c.danger` in dark is 2.94:1 (swipe Delete, unread badge).
7. **A-004** `SegmentedControl` announces form choices as tabs.
8. **A-005** `TextField` errors are never announced.
9. **A-026** “Join” in a chat message can’t be reached with VoiceOver.
10. **A-029** New chat messages and coach replies are not announced.
11. **A-014** Onboarding number placeholders at 1.69:1 (light) and 2.21:1 (dark).
12. **A-011** Hard-coded “Cancel”, “Skip”, “Time” and “±15 s” that the hard-coded text test misses.
13. **A-024** Finish and the rest chips in the logger are 40 pt targets.
14. **A-035** The share card carousel has no adjustable control for VoiceOver.
15. **A-033** Profile and 21 settings screens draw their own header instead of the native large title. Do this last.

## Contrast, recomputed by the review

WCAG formula, with translucent colours blended over their ground. “Increase Contrast” is the iOS setting, which the app
applies through `increasedContrast` in `ui/tokens.ts`.

| Pair | Current | Proposed |
| --- | --- | --- |
| Dark `accentText` on `bg` / `surface` / `surface2` | #9b5cff: 5.06 / 4.67 / **4.21** | #b98bff: 7.73 / 7.13 / 6.44 |
| Dark `accentText` on `accentSoft` over `surface` / `surface2` / `bg` | **3.93 / 3.49 / 4.36** | 6.00 / 5.33 / 6.66 |
| Light `accentText` #5802ae on `bg` / `surface` / `surface2` / `accentSoft` | 9.47 / 10.32 / 8.74 / 9.12 | unchanged |
| Dark `c.accent` as a mark vs `bg` / `surface` / `surface2` / `track` | **1.92 / 1.77 / 1.60 / 1.39** | `accentMark` #b98bff: 7.73 / 7.13 / 6.44 / 5.60 |
| Dark mark vs unfilled segment (`borderStrong` over `bg`), normal / Increase Contrast | **1.08 / 2.80** | 3.74 / **1.44**. Use `track`: 5.60 / 4.24 |
| Light mark vs unfilled segment, normal / Increase Contrast | 5.61 / **2.44** | same token. Use `track`: 8.42 / 6.69 |
| White on dark `c.accent` (a fill) | 10.32 | white on #b98bff would be **2.56**: never use `accentMark` as a fill under text |
| White on dark `danger` #ff5c8a / dark `dangerSolid` #c8104a / light `dangerSolid` #b40036 | **2.94** | 5.79 / 7.01 |
| `BigField` placeholder (`borderStrong`), light / dark on `inputBg` | **1.69 / 2.21** (Increase Contrast: 3.95 / 5.10) | `textMuted`: 8.86 / 9.45 (Increase Contrast: 13.58 / 12.72) |

Increase Contrast does not override `accent`, `accentText`, `accentSoft` or `danger`, so the A-001 and A-003 values hold
in all four modes.

## Tokens and base components

**A-001 · Blocker for launch · source only**
`apps/mobile/src/ui/tokens.ts:64` (and `success` at `:71`).
Dark `accentText` #9b5cff is used for small text on tinted grounds, and fails 4.5:1. It is 4.21:1 on `surface2`
#1f1f1f, 3.93:1 on `accentSoft` over `surface`, and 3.49:1 on `accentSoft` over `surface2`. It shows up in the selected
`Chip` label (`ui/Chip.tsx:29`), the 4Core `Tag` (`components/fuel/FoodRow.tsx:93`), the logger’s “In progress” caption
on the focused set (`app/logger/index.tsx:486` on `:479`), the saved meal “Log” label (`app/log/food.tsx:227`) and quick
messages in chats (`app/squad/chat/[id].tsx:155`).
Fix: set dark `accentText` and dark `success` to `#b98bff`, the tint already used for share cards, maps and the Core
league. That gives 7.73:1 on `bg`, 6.44:1 on `surface2` and 5.33:1 on `accentSoft` over `surface2`. `success` is used
only by `ChallengeCard`’s full bar, and `accentText` also colours the keyboard toolbar (`ui/keyboard.tsx:98`). Both are
fine with #b98bff.
Tests: `tests/text-contrast.test.ts` reads only `#rrggbb` in its `lum()`. Add a helper that blends `rgba` over a ground,
then check `accentText` on `bg`, `surface`, `surface2` and on `accentSoft` over each, in both themes, at 4.5:1. Also
check white on `dangerSolid` at 4.5:1 (A-003).

**A-002 · Should fix · source only**
Brand purple `c.accent` #5802ae is used as a non-text mark in dark, below the 3:1 that WCAG 1.4.11 requires. It is
1.77:1 on `surface`, 1.60:1 on `surface2`, and 1.08:1 against the unfilled onboarding segments.
- Onboarding progress segments: `components/onboarding/parts.tsx:104`.
- Selected day pill against unselected: `components/onboarding/parts.tsx:174`.
- Challenge progress fill: `components/squad/ChallengeCard.tsx:16`.
- Code field focus border: `components/CodeField.tsx:48`.
- 1v1 “ahead” border: `components/squad/OneOnOneCard.tsx:98`.
- Active plan border: `app/plan/index.tsx:85`.
- Drag drop line: `components/train/PlanEditing.tsx:143`.
- Getting started dot: `components/today/GettingStartedCard.tsx:73`.
- Switch on-track: `ui/ListGroup.tsx:70`, `app/run/index.tsx:180`, `components/together/TogetherStrip.tsx:90`.

Fix: add a theme token `accentMark` (light `#5802ae`, dark `#b98bff`) for marks, borders, progress fills and switch
tracks. It must not be used everywhere, though: see the contrast table above. The fix differs by site:
- **Onboarding segments** (`parts.tsx:104`): filled segments use `accentMark`. Unfilled segments change from
  `c.borderStrong` to `c.track`. With `borderStrong`, the filled segment fails once Increase Contrast is on (light
  2.44:1, dark 1.44:1). With `track` it passes in all four modes: light 8.42 and 6.69, dark 5.60 and 4.24.
- **`CodeField`** (`:48`): the active border uses `accentMark` (10.32:1 light, 7.13:1 dark on `surface`) and stays
  2 pt against 1.5 pt. Keep the inactive border as `c.borderStrong`. It is the only outline of an empty box, and
  `c.track` would weaken it (light 1.69 to 1.23, and with Increase Contrast 3.98 to 1.54).
- **Selected day pill** (`parts.tsx:174`): change only the border to `accentMark`. Keep the fill as `c.accent`,
  because white on #b98bff would be 2.56:1.
- **Run screen switch** (`app/run/index.tsx:180`) and the **together strip switch when `onDark`**
  (`TogetherStrip.tsx:90`): these sit on the always-dark immersive ground in both themes, where a theme token would give
  #5802ae on the immersive ground in light mode (1.92:1 on #0a0a0a, 2.03:1 on pure black). Use `immersive.accent` there. When the strip is not `onDark`, use
  `accentMark`.
- **Everywhere else in the list**, including the `ListGroup` switch: use `accentMark`.

Keep `c.accent` only as a fill under white text, where it reaches 10.32:1. Add a non-text test at 3:1 for
`accentMark` against `bg`, `surface`, `surface2` and `track`, with and without `increasedContrast`.

**A-003 · Should fix · source only**
White text on `c.danger` in dark is 2.94:1, because dark `danger` is the light pink #ff5c8a.
- Swipe Delete on saved meals: `app/log/food.tsx:217-219`.
- Swipe Delete on food rows: `components/fuel/FoodRow.tsx:29`.
- Unread badge on Chats: `app/(tabs)/squad/index.tsx:100-101`. The badge also sets 11 pt text with
  `maxFontSizeMultiplier={1}`, under the 12 pt floor.

Fix: use `c.dangerSolid` behind white (5.79:1 dark, 7.01:1 light). Set the badge to `fontSize: 12` with
`maxFontSizeMultiplier={1.3}`. Its `height: 18` and `minWidth` must both grow with the text (use `minHeight`).

**A-004 · Should fix · source only**
`apps/mobile/src/ui/SegmentedControl.tsx:32` and `:72`.
Every segmented control reads as “tab, 1 of 3”, including form choices: sex in onboarding, story or post size and dark
or light on share cards, and units. The group also has no name, so the “Sex” label above it isn’t read.
Fix: add `role?: "tabs" | "choice"` and `accessibilityLabel?: string`. For choices, use
`accessibilityRole="radiogroup"` with the label on the container, and `accessibilityRole="radio"` with
`accessibilityState={{ selected, checked: selected }}` on each segment, as `NumberPills` does (`parts.tsx:171`).
Whatever the default, check all 18 callers. The ones that switch views (Squad, Train, progress and body) must pass
`"tabs"`.

**A-005 · Should fix · source only**
`apps/mobile/src/ui/TextField.tsx:14-24`.
When `error` appears, it is drawn as a caption but never announced, and the field’s label doesn’t carry it. VoiceOver
and TalkBack users press Continue and hear nothing.
Fix: give the error `Text` `accessibilityLiveRegion="assertive"`. On iOS, call
`AccessibilityInfo.announceForAccessibility(error)` in an effect when `error` changes from empty to set. Set the input’s
`accessibilityHint` to `error ?? rest.accessibilityHint ?? hint`, after `{...rest}`, so a caller’s own hint isn’t lost.
`BigField` (`components/onboarding/parts.tsx:221`) takes `error` as a boolean and has no message to speak. The
announcement belongs in `ErrorStrip` (`parts.tsx:238`), which has `accessibilityRole="alert"` but says nothing on iOS.
Announce its text there when it mounts or changes.
Departure in PR #99 (fix rounds two and three): the error goes into the field’s spoken label, not its hint, and the
red line is hidden from screen readers. It is spoken one way per platform, never both. On iOS it is a queued
announcement. On Android it is a live region that stays mounted and changes its words (`ui/announce.tsx`), not
`announceForAccessibility`: Android 16 (API 36) deprecates announcements (`announceForAccessibility` and
`TYPE_ANNOUNCEMENT`), says services may ignore them, and names live regions for changes to critical UI. React Native’s
docs give no Android caveat for either. When it is said, and which error of several, is in `ui/announcer.ts`. Check on
TalkBack before a store build: field error on blur, on submit, on a second submit, and that nothing is said twice.
Errors now speak through `ui/spoken-cue.tsx`, the app’s one hidden live region (1 pt, clipped, transparent text; never
opacity 0 or display none, which TalkBack skips). Left for fix PR 2 or 3: `Toast`, `PlayFair`, `CelebrationScreen`
and `CorePop` still call `announceForAccessibility` on Android, and should move to `SpokenCue`. Also seen in PR #99: in
dark, the selected segment in Units and formats is barely visible against its track (so before this PR too).

**A-006 · Should fix · source only**
`apps/mobile/src/ui/ListGroup.tsx:55-56`.
A row’s `detail` is spoken only as the hint. VoiceOver reads hints after a pause and drops them when hints are off, but
`detail` often says what the setting means.
Fix: `accessibilityLabel={accessibilityLabel ?? [label, value, detail].filter(Boolean).join(", ")}`. Keep
`accessibilityHint` for what happens on activation only.

**A-007 · Should fix · source only**
`apps/mobile/src/ui/ListGroup.tsx:15`.
The group title (“Account”, “Privacy” and so on) isn’t a heading, so the rotor can’t jump between groups on Profile and
the settings screens.
Fix: add `accessibilityRole="header"` to the title `Text`.

**A-008 · Should fix · source only**
`apps/mobile/src/ui/Chip.tsx:18`.
Chips are 36 pt tall with no `hitSlop`. They are used for stat picks on share cards, filters and “Remove photo”.
Fix: add `hitSlop={{ top: 6, bottom: 6 }}` to keep the look, or set `minHeight: 44`.

**A-009 · Nice to have (was Should fix) · source only**
`apps/mobile/src/app/_layout.tsx:334`.
Reanimated layout animations, such as the toast’s `FadeInDown` and `FadeOutDown` (`ui/Toast.tsx:78-79`), default to
`ReduceMotion.System` (Reanimated 4.7.1). The app already mounts `<ReducedMotionConfig mode={ReduceMotion.Always} />`
when its own Reduce animations setting is on (`_layout.tsx:334`). So both settings are honoured. The gap: Reanimated
reads the phone’s Reduce Motion once, at launch, as `lib/motion.ts:1` notes. A member who turns it on while the app is
open still sees layout animations until they relaunch.
Fix: in `_layout.tsx`, drive `ReducedMotionConfig` from the live `useReduceMotion()` (`lib/motion.ts`), which follows
`reduceMotionChanged` and already includes the app’s own setting:
`{still ? <ReducedMotionConfig mode={ReduceMotion.Always} /> : null}`. No change to `Toast.tsx`. `_layout.tsx` is
changed by #91, #92 and #95, so do this with A-033, in PR 4.

**A-010 · Should fix · source only**
`packages/api/src/client.ts:32,33,39,45` and `packages/api/src/squad.ts:82,140,174,192` throw the raw Supabase message,
or English strings such as “No data returned.” and “Not signed in.”. There are 20 `toast(…message…)` call sites in
`apps/mobile/src`:
- `app/squad/new-post.tsx:71`
- `app/squad/add.tsx:57`
- `app/squad/post/[id].tsx:131`
- `app/squad/chat/[id].tsx:206`
- `app/squad/group/join.tsx:31`
- `app/squad/group/new.tsx:41`
- `app/squad/challenge/new.tsx:54,99`
- `components/squad/ChallengeCard.tsx:32`
- `app/settings/moderation.tsx:66`
- `app/settings/account.tsx:69,90`
- `app/settings/profile.tsx:89`
- `app/settings/report.tsx:62`
- `app/settings/connected.tsx:75`
- `app/(onboarding)/join.tsx:34`
- `lib/profile-photo.ts:49`
- `app/coach/index.tsx:53`
- `app/library/new.tsx:50`
- `app/log/describe.tsx:66`

Most of these pass the message through as it is. Three only look at it: `library/new.tsx:50` tests it for “duplicate”,
`log/describe.tsx:66` shows it only for a `CoachRefused`, and `coach/index.tsx:53` shows `coach.problem.message`. Move
all 20 onto the helper below anyway, so there is one rule.
Three screens also read the raw message to spot a name that is already taken, with `/duplicate|unique/i`:
`app/(onboarding)/username.tsx:61`, `app/settings/profile.tsx:87` and `app/library/new.tsx:50`. All three calls go
through `unwrap`, so the fix below must keep that working.

A member can see “TypeError: Network request failed” or “new row violates row-level security policy”. These say neither
what happened nor what to do.
Fix:
- Put `MemberError` and `memberMessage(e)` in `packages/api`, next to `unwrap` and `said()`, and export them for the
  app. Put the words in core `errors.json`, where `errors:api.tryAgain` already exists. Don’t add a new language
  namespace.
- In `unwrap` and `unwrapMaybe` (`client.ts:31-41`), which plain table reads and writes go through, trust only P0001
  and P0002. Throw a `MemberError` with the database’s words for those, and `errors:api.tryAgain` for everything else.
  **Don’t trust 42501 there**: that is the code for “new row violates row-level security policy” itself. `said()` can
  trust 42501 only because the squad RPCs raise it with member words (“Admins only.”, “Sign in first.”), so keep 42501
  for RPC paths only. To be safe, also refuse any message that matches `/row-level security/i`.
- Keep the database code on the error. `MemberError` carries `code` (the SQLSTATE), so callers can still tell a unique
  violation (23505) from anything else. Change the three checks that match `/duplicate|unique/` on the message to
  `isUniqueViolation(e)` (`e instanceof MemberError && e.code === "23505"`), exported next to `memberMessage`:
  `app/(onboarding)/username.tsx:61`, `app/settings/profile.tsx:87` and `app/library/new.tsx:50`. Do this in the same
  PR as the `unwrap` change, or “That username is taken” turns into “Try again”.
- Replace “No data returned.” (`:33`) and “Not signed in.” (`:45`) with keys in `errors.json`. Route the raw throws in
  `squad.ts:82,140,174,192` through the same rule.
- In the app, call `toast(memberMessage(e), "error")` at all 20 sites. It returns a `MemberError`’s message, and
  `errors:api.tryAgain` otherwise.

**A-011 · Should fix · source only**
These hard-coded words bypass the language files:
- `"Cancel"` in action sheets: `src/lib/choose.ts:10`, `src/lib/profile-photo.ts:79`, `app/settings/training.tsx:20`,
  `app/(tabs)/fuel/index.tsx:78`, `app/logger/index.tsx:163,308,336`.
- `"Skip"`, `"-15 s"` and `"+15 s"` on the rest bar: `app/logger/index.tsx:552-554`.
- `"Time"` under the run clock (`app/run/index.tsx:269`) and on the cardio summary (`:340`).

Found by the second review, by trying the stricter test rules below on a scratch copy:
- Logger summary: “Duration”, “Sets”, “Volume” (`app/logger/index.tsx:603-605`).
- Cardio summary: “Distance”, “Climb” (`app/run/index.tsx:339,342`).
- Back titles and stack titles: `pushed(c, "Back")`, “Exercises”, “Templates”, “Plans”, “Progress”, “Squad”
  (`app/_layout.tsx:243-295`).
- Share card stat labels, “Duration” to “Streak” (`packages/core/src/share-cards.ts:189-200`).
- Share card drawing: “Exercises”, “Perspective”, “Me”, “Them” (`components/share/scene.ts:203,276,526`).

Why `tests/hard-coded-text.test.ts` misses them (`tests/hard-coded-text.ts`):
- `"Cancel"` sits in an `options:` array mixed with `t()` calls. `where()` (`:72`) climbs out of the array to the
  `options` property. `options` isn’t in `TEXT_NAMES` (`:13`), so the word counts as “free” text, and free text is
  flagged only when `prose()` (`:48`) finds a space. The rule for arrays of only literals doesn’t apply, because the
  array also holds `t()` calls. In `lib/profile-photo.ts:79` and `app/(tabs)/fuel/index.tsx:78` the array is a
  variable (`const choices`, `const options`), not a property, so it is free text there too.
- `"Skip"` and `"Time"` are single words passed to local helpers (`chip`, `big`, `stat`), so they are also free text
  with no space. `"Time"` at `:269` is the second argument of `big()`.
- `"-15 s"` and `"+15 s"` fail `letters()` (`:33`), which needs 2 or more letters, so no position rule will ever flag
  them.

Fix the words: add one shared cancel key (`screens.json` already has several `cancel` keys, so reuse one rather than
adding a `common` group), plus `screens:logger.index.skip`, `screens:logger.index.restLess`,
`screens:logger.index.restMore` and `screens:run.index.time`. Write “−15 s” with a true minus sign in the language file.
Fix the logger and run words above by hand in PR 2. The `_layout.tsx`, `share-cards.ts` and `scene.ts` words belong to
files open PRs change, so do them with the test, in PR 5.
Fix the test (PR 5, last, after #91, #92 and #95 merge, since they own `_layout.tsx` and `scene.ts`):
- Add `options` and `choices` to `TEXT_NAMES`, and treat `const <name> = …` like a property of that name. Without the
  second part, `lib/profile-photo.ts:79` and `app/(tabs)/fuel/index.tsx:78` are still missed.
- Treat a capitalised single word passed as **any** argument to a call that isn’t in `CODE_CALLS` as a label.
- Add a rule for a number followed by a unit (`/^[−+-]?\d+\s?(s|min|kg|km|m)$/`).
- Expect about 79 new findings once these rules are on. The real ones are listed above. False positives to allow-list
  include the demo names in `core/src/chat.ts:120-157`, the `_english` argument in `core/src/activities.ts:53-75`,
  `ui/icons.tsx:14`, the measuring string in `lib/label-rows.ts:33`, and number codes (“0s”, “0 m”, “20min”) in core
  `portion.ts`, `preferences.ts`, `moderation.ts`, `discovery.ts`, `tracking.ts:14` and `together.ts:143`.

**A-012 · Nice to have · source only**
`apps/mobile/src/ui/Sheet.tsx:17,19`.
`animationType="slide"` ignores Reduce Motion, and the backdrop that closes the sheet has a label but no role.
Fix: use `animationType={still ? "fade" : "slide"}` with `useReduceMotion()`, and add `accessibilityRole="button"` to
the backdrop `Pressable`.

**A-013 · Nice to have · source only**
Raw `rgba()` colours sit outside the tokens, where `raw-hex.test.ts` can’t see them.
- `rgba(88,2,174,0.28)`: `app/logger/index.tsx:611` and `app/run/index.tsx:346`.
- `rgba(255,255,255,0.16)`: `app/run/index.tsx:196` and `components/music/MusicPlayer.tsx:52`.
- `rgba(255,255,255,0.24)`: `app/run/index.tsx:29`, `app/(tabs)/train/index.tsx:224` and
  `app/logger/index.tsx:631,643,646,652`.
- `rgba(0,0,0,0.5)`: `app/progress/photos/compare.tsx:129-130`.
- `rgba(0,0,0,0.6)`: `app/squad/new-post.tsx:84`.
- `rgba(255,255,255,0.8)`, `rgba(0,0,0,0.55)` and `rgba(255,255,255,0.35)`: `app/progress/photos/add.tsx:20,22,32`.

Fix: add `immersive.hairline` (`rgba(255,255,255,0.16)`), `immersive.hairlineStrong` (0.24), `immersive.accentGround`
(`rgba(88,2,174,0.28)`), `fixed.scrim` (`rgba(0,0,0,0.55)`, and use it for the 0.5 and 0.6 scrims too) and
`fixed.guide` and `fixed.guideFaint` (0.8 and 0.35, for the photo guide) to `tokens.ts`. Use them at these sites, and
extend `raw-hex.test.ts` to catch `rgba(`.

## Onboarding and sign-up

**A-014 · Should fix · source only**
`apps/mobile/src/components/onboarding/parts.tsx:229`.
`BigField` placeholders use `c.borderStrong`: 1.69:1 in light and 2.21:1 in dark on `inputBg`. On the birthday step the placeholder
is the only place the DD, MM and YYYY format is shown. The height and weight steps
(`components/onboarding/steps.tsx:397-406`) also pre-fill sample values (“70” kg, “155” lb). For a 16 or 17 year old,
these can read as a suggested weight.
Fix: `placeholderTextColor={c.textMuted}`, which gives 8.86:1 light and 9.45:1 dark on `inputBg`. Drop the numeric placeholders for
weight (leave them empty: the label already says kg or lb). Keep the date ones.

**A-015 · Nice to have · source only**
`apps/mobile/src/components/onboarding/steps.tsx:398`.
The visible label for inches is the bare string “(in)”. The spoken label is right, but on screen it reads as a stray
symbol.
Fix: use a language key for “Height (in)”, matching `heightFt`.

**A-016 · Nice to have · source only**
Password fields have no show-password control:
- `components/onboarding/steps.tsx:604`
- `app/(auth)/sign-in.tsx:61`
- `app/reset-password.tsx:31`
- `app/settings/password.tsx:48`

Members with tremor or low vision can’t check what they typed.
Fix: add an eye `IconButton` at the end of `TextField` when `secureTextEntry` is set. It toggles `secureTextEntry`, with
the labels “Show password” and “Hide password” and `accessibilityState={{ checked }}`.

## Today

**A-017 · Nice to have · source only**
`apps/mobile/src/components/CoreRings.tsx:28` and `app/(tabs)/(today)/index.tsx:76`.
VoiceOver reads all four Core percentages on the rings, then again on the four tiles below.
Fix: make the ring’s label only `4 Cores, {{closed}} of 4 closed`, and let the tiles carry each value. `CoreRings` is
used only on Today, so change only `CoreRings.tsx` and leave `(today)/index.tsx` alone (PR #91 changes it).

## Fuel and food logging

**A-018 · Should fix · source only**
`apps/mobile/src/app/(tabs)/fuel/index.tsx:156`.
“Copy from yesterday” is a 40 pt target with no `hitSlop`, right under a swipeable row.
Fix: `minHeight: touch` (48), as the other buttons in the card.

**A-019 · Nice to have · source only**
`apps/mobile/src/app/(tabs)/fuel/index.tsx:131` and `:141`.
Each meal has two controls that do the same thing: the heading and the Add button both open food search. Screen
reader users hear both in every meal.
Fix: make the heading a non-interactive `View` with `accessibilityRole="header"`, so its title and its kcal and
protein summary are still read. Don’t hide the heading from accessibility: that summary is only in its label.

## Train and the plan

**A-020 · Nice to have · source only**
`apps/mobile/src/app/(tabs)/train/index.tsx:220`.
The card’s label replaces everything on it, so VoiceOver hears the title but not the length, load or first exercises.
Fix: add `estMinutes` and `loadLabel(day.load)` to `todaySSessionOpensThe`, for example “Today’s session: Upper A,
45 min, moderate. Opens the session.”

**A-021 · Nice to have · source only**
`packages/core/languages/en-GB/plan.json:339`.
“6 hours apart is ideal.” The app avoids calling anything ideal.
Fix: “6 hours apart works best.”

## Live workout logger

**A-022 · Should fix (was Blocker) · source only**
`apps/mobile/src/app/logger/index.tsx:473-503`.
`SetRow` is an accessible `Pressable` with two `Pressable`s nested inside it: Start (`:489`) and the tick checkbox
(`:493-503`). On iOS an accessible element hides its children from VoiceOver, so in list view a VoiceOver user can’t
reach either one. It isn’t a dead end, though. Activating the row opens Focus view (`setView(focusSet(...), "focus")`),
where “Start set” (`:402`) and “Complete set without timing” (`:407`) can be reached. On Android, TalkBack still
focuses the nested buttons on their own. So this is iOS only, and slower rather than blocked.
Fix: restructure the row so that only the text block is the `Pressable`, and Start and the tick are its siblings in a
plain `View`. This also helps Switch Control and Full Keyboard Access.
Avoid adding `accessibilityActions` to the current row instead. Once `activate` and `longpress` are declared there,
React Native sends them to `onAccessibilityAction` and no longer to `onPress` and `onLongPress`. The handler would then
have to route all four actions, and it is easy to break opening a set or its options that way.

**A-023 · Blocker for launch (Android) · source only**
Ticking timers sit inside polite live regions, so TalkBack reads them out every second, for the whole rest and the
whole session:
- The rest bar wraps a countdown that changes every second: the live region is at `app/logger/index.tsx:543`, and the
  clock’s label at `:550`.
- The session timer’s label changes every second: `app/timer/[dayId].tsx:49`.
- The together strip’s rest text: `components/together/TogetherStrip.tsx:76`.

On iOS, live regions do nothing, and there is no `announceForAccessibility` in the logger, the timer or the strip. The
rest-over notification is also muted while the app is in front (`rest-timer.ts` handler), so on iOS the end of rest
isn’t announced in the app at all. It stays a Blocker because of Android.
Fix:
- Remove `accessibilityLiveRegion` from all three.
- Add a core rule, `restAnnouncements(left)`, in `packages/core/src/workout-session.ts`, with tests. It returns the
  moments to speak: the start, 10 seconds left and 0. Put its words in `screens.json`.
- Call `AccessibilityInfo.announceForAccessibility` at those moments, on both platforms, from `RestBar` in
  `logger/index.tsx`. Keep the clock’s own `accessibilityLabel` for when it is focused.
- Don’t touch `lib/rest-timer.ts`, `components/LiveWorkoutSync.tsx` or `train.json`: PR #86 owns them. This means the
  announcements work only while the logger is on screen. Moving them app-wide (into `LiveWorkoutSync`) should wait
  until #86 merges.

**A-024 · Should fix · source only**
Targets under 44 pt on the screen people use mid-set:
- Finish, 40 pt with no `hitSlop`: `app/logger/index.tsx:188`.
- The rest chips (−15 s, +15 s, Skip), 40 pt with no `hitSlop`: `app/logger/index.tsx:538`.

Fix: `minHeight: touch` (48) on both. The header has room, and the rest chips already wrap.
Not included: the review also cited the 40 pt options `IconButton` next to Finish (`:187`). It already gets a 48 pt
target, because `IconButton` passes `visualSize={size}` (`ui/IconButton.tsx:20`), and `PressableScale` adds
`hitSlop` up to 48 (`ui/PressableScale.tsx:73`). The minimise button at `:181` is covered the same way.

## GPS sessions

**A-025 · Should fix · source only (check on an iPhone SE)**
`apps/mobile/src/app/run/index.tsx:251-297`.
The live screen is a fixed, non-scrolling column: a header, the music panel when open, the together strip, figures at
96, 80 and 44 pt, and a 96 pt pause button. `adjustsFontSizeToFit` only fits the width. On a 667 pt tall phone, with
music open during a together session, the column is taller than the screen and the figures run under the controls.
Fix: scale the figure sizes by `useWindowDimensions().height` (for example 96, 80, 44 above 800 pt and 72, 60, 36 below
700 pt), or put the figures in a `ScrollView` and pin the controls below it.

## Squad

**A-026 · Should fix · source only**
`apps/mobile/src/app/squad/chat/[id].tsx:157-161`.
The “Join” button for a training together invite sits inside the message bubble’s accessible `Pressable`, so VoiceOver
can’t reach it. The bubble’s only action is “React or report”.
Fix: move Join out of the bubble `Pressable` into the wrapper `View`, next to the reactions. That is the simpler fix.
If you add `{ name: "join", label: t("screens:squad.chatId.joinTheSession") }` to the bubble’s `accessibilityActions`
instead, also change `onAccessibilityAction={menu}` to switch on `nativeEvent.actionName`. The current handler ignores
the action name, so Join would open the menu.

**A-027 · Should fix · source only**
`apps/mobile/src/app/squad/chat/[id].tsx:169-171`.
Reaction chips are about 24 pt tall (2 pt padding, a 14 pt icon beside caption text) with `hitSlop={4}`, so the
target is about 32 pt.
Fix: `minHeight: 32` with `hitSlop={6}`, which makes a 44 pt target.

**A-028 · Should fix · source only**
`apps/mobile/src/app/squad/chat/[id].tsx:213`.
Quick message pills are 36 pt with no `hitSlop`, and a single tap sends them straight away.
Fix: `minHeight: 44`.

**A-029 · Should fix · source only**
Nothing announces a new message to a screen reader user:
- Chat messages that arrive over Realtime: `app/squad/chat/[id].tsx`.
- The coach’s finished reply: `app/coach/index.tsx:104-117`.

A screen reader user has to keep swiping to find out whether anything came in.
Fix: when a message from someone else arrives while the screen is focused, call
`AccessibilityInfo.announceForAccessibility(t("screens:squad.chatId.messageSpoken", …))`. When the coach’s row stops
`writing`, announce `${t("coach:screen.coach")}: ${row.body}`. Limit it to one announcement for each message. The coach
composer’s `accessibilityLiveRegion` (`coach/index.tsx:191`) covers only the composer, not the replies.

**A-030 · Nice to have (was Should fix) · source only**
`apps/mobile/src/components/squad/OneOnOneCard.tsx:98-100`.
Who is ahead is marked by a `c.accent` border (1.60:1 on `surface2` in dark, so it disappears) and by the name turning
accent. Both scores are shown as large numbers, so members can still tell who is ahead without the colour. The mark
itself is lost in dark, though.
Fix: add a small “Ahead” caption or an up-arrow icon under the leader’s score (`s.ahead`), and use the
`accentMark` border from A-002.

## Coach

**A-031 · Should fix · source only**
`apps/mobile/src/app/coach/index.tsx:237`.
Send is faded with `opacity: 0.45` when the field is empty, but it isn’t disabled. VoiceOver says “Send, button”, and
tapping it does nothing.
Fix: pass `disabled={!body.trim()}` to the `IconButton`, which sets the state and fades it. Drop the opacity style.

**A-032 · Nice to have · source only**
`apps/mobile/src/components/CoachButton.tsx:21`.
The coach’s header button is a `Sparkles` icon, the stock symbol for anything AI. Nothing about it says coach.
Fix: use a symbol that says what it does, such as `MessageCircleQuestion` or a whistle from the icon set, kept in
`c.text`.

## Profile and settings

**A-033 · Should fix · source only**
`apps/mobile/src/app/profile.tsx:59`, `app/badges.tsx:34` and 21 of the 24 `app/settings/*.tsx` files (for example
`settings/appearance.tsx:25`). Leave out `settings/index` (a redirect) and `settings/report`, which is a form sheet
(`sheet(c, [1])`) and must stay one.
These screens draw their own `Header` with a 48 pt filled circle back button and a 26 pt title that shrinks to 60% at
large text (`ui/Header.tsx:14`). Every tab uses the native stack’s large title, which collapses into a glass bar. Moving
from Today to Profile changes the header style, the back control and the scroll behaviour.
Fix: show the native header for `profile` and `settings/*` in `app/_layout.tsx:209-225`, with the same options
`TabStack` uses (`headerLargeTitleEnabled`, transparent glass bar, `headerBackButtonDisplayMode: "minimal"`). Set titles
with `Stack.Screen`, use `<Screen nativeHeader>`, and remove the `Header` and back `IconButton` from each screen.
Do this last, on its own, after PRs #91, #92, #95 and #96 merge: they change `_layout.tsx`, `profile.tsx` and settings screens.

**A-034 · Nice to have · source only**
`apps/mobile/src/lib/support.ts:8` and `packages/core/languages/en-GB/errors.json:312`.
Support and privacy emails are at `4corenutrition.com`, but the site and every other link are at `4corefuel.com`.
Fix: confirm which domain receives mail, and use one throughout.

## Celebrations and share cards

**A-035 · Should fix · source only**
`apps/mobile/src/app/share/[id].tsx:154-176`.
The card carousel is a horizontal snap `ScrollView` that draws only the card on screen and its neighbours (±1).
Swiping with VoiceOver does step card by card, because VoiceOver scrolls a focused card into view and that fires
`onScroll`. But cards 2 or more away are empty views, the swipe order mixes the cards with the controls around them,
and nothing tells the member which card they are on or how many there are.
Fix: wrap the carousel in a `View` with `accessible`, `accessibilityRole="adjustable"`, the label
`t("screens:share.id.cardOf", …)` as its `accessibilityValue` text, and `increment` and `decrement` actions. Each action
calls `scrollTo({ x: (index ± 1) * step })` and sets `index`. Hide the individual cards from accessibility.

## Suggested split into fix PRs

The review’s split. Merge PR 1 first. PRs 2 and 3 can then run in parallel without sharing a source file. All three
add keys to `screens.json`, so put each PR’s keys in its own section to keep any conflict trivial.

1. **Tokens and base components.**
   - `ui/tokens.ts` (A-001, `accentMark` for A-002, the A-013 tokens), `tests/text-contrast.test.ts` (blend helper and
     the new checks), `tests/raw-hex.test.ts`.
   - `ui/SegmentedControl.tsx` (A-004), `ui/TextField.tsx` (A-005, A-016), `ui/ListGroup.tsx` (A-006, A-007, switch
     track), `ui/Chip.tsx` (A-008), `ui/Sheet.tsx` (A-012).
   - `components/onboarding/parts.tsx` and `steps.tsx` (A-002 segments and pill border, A-005 `ErrorStrip`, A-014,
     A-015), `components/CodeField.tsx` (active border only).
   - The A-003 sites (`components/fuel/FoodRow.tsx`, `app/log/food.tsx`, `app/(tabs)/squad/index.tsx`),
     `app/plan/index.tsx`, `components/train/PlanEditing.tsx`, `components/today/GettingStartedCard.tsx`,
     `components/CoreRings.tsx` (A-017) and `plan.json` (A-021).
2. **Logger, timers, run and the Fuel tab.**
   - `app/logger/index.tsx` (A-022, A-023, A-024, A-011 including Duration, Sets and Volume, the A-013 sites),
     `app/timer/[dayId].tsx`, `components/together/TogetherStrip.tsx`, `app/run/index.tsx` (A-011 including Distance
     and Climb, A-025, the immersive switch from A-002, A-013), and `packages/core/src/workout-session.ts` with its test
     (`restAnnouncements`).
   - Every A-011 “Cancel” site: `lib/choose.ts`, `lib/profile-photo.ts` (take its A-010 toast here too),
     `app/settings/training.tsx`, `app/(tabs)/fuel/index.tsx` (also A-018 and A-019).
   - `app/(tabs)/train/index.tsx` (A-020, A-013), `components/music/MusicPlayer.tsx` and
     `app/progress/photos/*`.
3. **Squad, coach and errors.**
   - `packages/api/src/client.ts`, `squad.ts` and `squad-call.ts`, `errors.json` (A-010, A-034) and `lib/support.ts`.
   - The other A-010 toast sites: `app/squad/*`, `app/settings/{connected,profile,moderation,account,report}.tsx`,
     `app/(onboarding)/join.tsx`, `app/library/new.tsx` and `app/log/describe.tsx`, plus `app/(onboarding)/username.tsx`
     for `isUniqueViolation`. The `settings/account.tsx` toasts (`:69`, `:90`) go on top of #96.
   - `app/squad/chat/[id].tsx` (A-026 to A-029), `components/squad/OneOnOneCard.tsx` (A-030),
     `components/squad/ChallengeCard.tsx`, `app/coach/index.tsx` (A-029, A-031), `components/CoachButton.tsx` (A-032),
     `app/share/[id].tsx` (A-035, after #95 merges) and `app/squad/new-post.tsx`.
4. **Later: A-033 and A-009**, on their own, after PRs #91, #92, #95 and #96 merge. A-033 (native headers for Profile and
   settings) touches `_layout.tsx`, `profile.tsx`, `badges.tsx` and 21 settings screens. A-009 is a small change to
   `ReducedMotionConfig` in `_layout.tsx`.
5. **Last: the stricter hard-coded text test** (A-011), on its own, after #91, #92 and #95 merge. It changes
   `tests/hard-coded-text.ts` and its allow list, and fixes the words it finds in `_layout.tsx`, core `share-cards.ts`
   and `components/share/scene.ts`.

Open work that touches the same files:
- **PR #86** (rest timer outside the app) owns `lib/rest-timer.ts`, `components/LiveWorkoutSync.tsx`,
  `lib/gps-recorder.ts`, `lib/outside-app.ts`, `widgets/*`, `modules/session-notification`, `train.json`,
  `core/outside-app.ts`, `app.config.ts` and `package.json`. A-023 stays out of them (see A-023).
- **PR #91** changes `(today)/index.tsx`, `_layout.tsx`, `profile.tsx`, core `i18n.ts` and `language-files.ts`. This is
  why A-017 changes only `CoreRings.tsx`, and why A-033 waits.
- **PR #92** changes `_layout.tsx`, `profile.tsx`, `components/share/scene.ts`, `share.json`, `i18n.ts` and
  `language-files.ts`. It also adds `type.figure` to `ui/tokens.ts`, away from the palette, so the conflict with PR 1 is
  trivial. A-010 adds no language namespace, so `i18n.ts` and `language-files.ts` stay untouched.
- **PR #95** (public share links) changes `share/[id].tsx`, `settings/privacy.tsx` and `_layout.tsx`. Do A-035 after
  #95 merges. A-033 and A-009 already wait.
- **PR #96** (CSV export) changes `settings/account.tsx`. Put the A-010 toasts there (`:69`, `:90`) on top of it, and
  A-033 waits for it too.
