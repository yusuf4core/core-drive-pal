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

## Summary

35 findings: **3 Blocker for launch**, **22 Should fix**, **10 Nice to have**.

| Flow | Blocker | Should fix | Nice to have |
| --- | --- | --- | --- |
| Tokens and base components (every screen) | 1 | 10 | 2 |
| Onboarding and sign-up | 0 | 1 | 2 |
| Today | 0 | 0 | 1 |
| Fuel and food logging | 0 | 1 | 1 |
| Train and the plan | 0 | 0 | 2 |
| Live workout logger | 2 | 1 | 0 |
| GPS sessions | 0 | 1 | 0 |
| Squad (chats, challenges, 1v1) | 0 | 5 | 0 |
| Coach | 0 | 1 | 1 |
| Profile and settings | 0 | 1 | 1 |
| Celebrations and share cards | 0 | 1 | 0 |

+ Log has no findings of its own. Its sheets share the base components, so A-004, A-005, A-008 and A-012 apply.

What already holds up well, and should be kept: every animation in `components/celebrate`, `HexRing`, `CountUp`,
`ListItem`, `PressableScale`, `SegmentedControl` and `LeagueBadge` has a Reduce Motion path. Text follows Dynamic Type
with sensible caps (`ui/Text.tsx:36`). Rows stack at large text sizes. Toasts stay on screen while VoiceOver is on.
Start and end are used for layout, and pointing icons flip in right to left (`ui/icons.tsx`). The copy is clean: British
spelling, no exclamation marks, no “forever”, no health claims and nothing that pressures under 18s.

## The 15 highest-value fixes

1. **A-022** Logger set rows: the tick and Start buttons can’t be reached with VoiceOver.
2. **A-023** Rest timer, session timer and the together strip read the countdown out every second on TalkBack.
3. **A-001** Dark `accentText` (#9b5cff) fails 4.5:1 on selected chips, tags and `surface2`. One token change.
4. **A-002** Brand purple `c.accent` used as a progress, focus or selection mark in dark: 1.1 to 1.8:1.
5. **A-010** Raw Supabase and network error text reaches members in toasts.
6. **A-003** White text on `c.danger` in dark is 2.94:1 (swipe Delete, unread badge).
7. **A-004** `SegmentedControl` announces form choices as tabs.
8. **A-005** `TextField` errors are never announced.
9. **A-026** “Join” in a chat message can’t be reached with VoiceOver.
10. **A-029** New chat messages and coach replies are not announced.
11. **A-030** 1v1: who is ahead is shown by colour only, and the colour is invisible in dark.
12. **A-014** Onboarding number placeholders at 1.69:1 (light) and 2.20:1 (dark).
13. **A-011** Hard-coded “Cancel”, “Skip”, “Time” and “±15 s” that the hard-coded text test misses.
14. **A-033** Profile and 24 settings screens draw their own header instead of the native large title.
15. **A-035** Share card carousel can’t be stepped through with VoiceOver.

## Tokens and base components

**A-001 · Blocker for launch · source only**
`apps/mobile/src/ui/tokens.ts:64` (and `success` at `:71`).
Dark `accentText` #9b5cff is used for small text on tinted grounds, and fails 4.5:1. It is 4.21:1 on `surface2`
#1f1f1f, 3.93:1 on `accentSoft` over `surface`, and 3.51:1 on `accentSoft` over `surface2`. It shows up in the selected
`Chip` label (`ui/Chip.tsx:29`), the 4Core `Tag` (`components/fuel/FoodRow.tsx:93`), the logger’s “In progress” caption
on the focused set (`app/logger/index.tsx:486` on `:479`), the saved meal “Log” label (`app/log/food.tsx:227`) and quick
messages in chats (`app/squad/chat/[id].tsx:155`).
Fix: set dark `accentText` and dark `success` to `#b98bff`, the tint already used for share cards, maps and the Core
league. That gives 7.73:1 on `bg`, 6.44:1 on `surface2` and 5.36:1 on `accentSoft` over `surface2`. Then extend
`tests/text-contrast.test.ts` to check `accentText` on `bg`, `surface`, `surface2` and `accentSoft` in both themes.

**A-002 · Should fix · source only**
Brand purple `c.accent` #5802ae is used as a non-text mark in dark, below the 3:1 that WCAG 1.4.11 requires. It is
1.77:1 on `surface`, 1.60:1 on `surface2`, and 1.11:1 against the unfilled onboarding segments.
- Onboarding progress segments: `components/onboarding/parts.tsx:104`.
- Selected day pill against unselected: `components/onboarding/parts.tsx:174`.
- Challenge progress fill: `components/squad/ChallengeCard.tsx:16`.
- Code field focus border: `components/CodeField.tsx:48`.
- 1v1 “ahead” border: `components/squad/OneOnOneCard.tsx:98`.
- Active plan border: `app/plan/index.tsx:85`.
- Drag drop line: `components/train/PlanEditing.tsx:143`.
- Getting started dot: `components/today/GettingStartedCard.tsx:73`.
- Switch on-track: `ui/ListGroup.tsx:70`, `app/run/index.tsx:180`, `components/together/TogetherStrip.tsx:90`.

Fix: add a token `accentMark` (light `#5802ae`, dark `#b98bff`) for marks, borders, fills and switch tracks, and use
it at every site above. Keep `c.accent` only as a fill under white text, where it reaches 10.3:1.

**A-003 · Should fix · source only**
White text on `c.danger` in dark is 2.94:1, because dark `danger` is the light pink #ff5c8a.
- Swipe Delete on saved meals: `app/log/food.tsx:217-219`.
- Swipe Delete on food rows: `components/fuel/FoodRow.tsx:29`.
- Unread badge on Chats: `app/(tabs)/squad/index.tsx:100-101`. The badge also sets 11 pt text with
  `maxFontSizeMultiplier={1}`, under the 12 pt floor.

Fix: use `c.dangerSolid` behind white (5.79:1 dark, 6.9:1 light). Set the badge to `fontSize: 12` with
`maxFontSizeMultiplier={1.3}` and a `minWidth` that grows with it.

**A-004 · Should fix · source only**
`apps/mobile/src/ui/SegmentedControl.tsx:32` and `:72`.
Every segmented control reads as “tab, 1 of 3”, including form choices: sex in onboarding, story or post size and dark
or light on share cards, and units. The group also has no name, so the “Sex” label above it isn’t read.
Fix: add `role?: "tabs" | "choice"`, with `"choice"` as the default, and `accessibilityLabel?: string`. For choices,
use `accessibilityRole="radiogroup"` with the label on the container, and `accessibilityRole="radio"` with
`accessibilityState={{ checked: selected }}` on each segment. Keep `tablist` and `tab` only where the control switches
views, such as Squad’s segments.

**A-005 · Should fix · source only**
`apps/mobile/src/ui/TextField.tsx:14-24`.
When `error` appears, it is drawn as a caption but never announced, and the field’s label doesn’t carry it. VoiceOver
and TalkBack users press Continue and hear nothing.
Fix: give the error `Text` `accessibilityLiveRegion="assertive"`. On iOS, call
`AccessibilityInfo.announceForAccessibility(error)` in an effect when `error` changes from empty to set. Set the input’s
`accessibilityHint` to `error ?? hint`. Do the same in `BigField` (`components/onboarding/parts.tsx:220`), whose
`ErrorStrip` has `accessibilityRole="alert"` but no announcement on iOS.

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

**A-009 · Should fix · source only**
`apps/mobile/src/ui/Toast.tsx:78-79`.
`FadeInDown` and `FadeOutDown` slide every toast with no Reduce Motion path. This is the one shared animation that
moves without checking.
Fix: read `useReduceMotion()`, and when it is on, use `FadeIn.duration(200)` and `FadeOut.duration(160)`.

**A-010 · Should fix · source only**
`packages/api/src/client.ts:32,33,39,45` and `packages/api/src/squad.ts:82,140,174,192` throw the raw Supabase message,
or English strings such as “No data returned.” and “Not signed in.”. The app shows them as they are:
- `app/squad/new-post.tsx:71`
- `app/squad/add.tsx:57`
- `app/squad/post/[id].tsx:131`
- `app/squad/chat/[id].tsx:206`
- `app/squad/group/join.tsx:31`
- `app/squad/group/new.tsx:41`
- `app/settings/moderation.tsx:66`
- `app/settings/account.tsx:69,90`
- `app/settings/profile.tsx:89`
- `app/settings/report.tsx:62`
- `app/settings/connected.tsx:75`
- `app/(onboarding)/join.tsx:34`

A member can see “TypeError: Network request failed” or “new row violates row-level security policy”. These say neither
what happened nor what to do.
Fix: in `packages/api`, throw a `MemberError` only for refusals the database words for members (the codes `said()` in
`squad-call.ts` already trusts: P0001, P0002, 42501). Throw `t("errors:api.tryAgain")` for everything else. In the app,
call `toast(memberMessage(e), "error")` everywhere above, which returns the message of a `MemberError` and the general
line otherwise.

**A-011 · Should fix · source only**
These hard-coded words bypass the language files. The hard-coded text test misses them because they are arguments to
local helpers, or sit in arrays mixed with `t()` calls.
- `"Cancel"` in action sheets: `src/lib/choose.ts:10`, `src/lib/profile-photo.ts:79`, `app/settings/training.tsx:20`,
  `app/(tabs)/fuel/index.tsx:78`, `app/logger/index.tsx:163,308,336`.
- `"Skip"`, `"-15 s"` and `"+15 s"` on the rest bar: `app/logger/index.tsx:552-554`.
- `"Time"` under the run clock: `app/run/index.tsx:270`.

Fix: add `common:actions.cancel`, `screens:logger.index.skip`, `screens:logger.index.restLess`,
`screens:logger.index.restMore` and `screens:run.index.time`. Write “−15 s” with a true minus sign in the language file.
Teach `tests/hard-coded-text.ts` to flag string literals inside an `options:` array and in the first argument of a
local helper.

**A-012 · Nice to have · source only**
`apps/mobile/src/ui/Sheet.tsx:17,19`.
`animationType="slide"` ignores Reduce Motion, and the backdrop that closes the sheet has a label but no role.
Fix: use `animationType={still ? "fade" : "slide"}` with `useReduceMotion()`, and add `accessibilityRole="button"` to
the backdrop `Pressable`.

**A-013 · Nice to have · source only**
Raw `rgba()` colours sit outside the tokens, where `raw-hex.test.ts` can’t see them.
- `app/logger/index.tsx:611` and `app/run/index.tsx:346`: `rgba(88,2,174,0.28)`.
- `app/run/index.tsx:29,196` and `components/music/MusicPlayer.tsx:52`: `rgba(255,255,255,0.16)`.
- `app/(tabs)/train/index.tsx:224`: `rgba(255,255,255,0.24)`.
- `app/progress/photos/compare.tsx:129-130` and `app/progress/photos/add.tsx:20,22,32`.

Fix: add `immersive.hairline` (`rgba(255,255,255,0.16)`), `immersive.hairlineStrong` (0.24), `immersive.accentGround`
(`rgba(88,2,174,0.28)`) and `fixed.scrim` (`rgba(0,0,0,0.55)`) to `tokens.ts`, use them at these sites, and extend
`raw-hex.test.ts` to catch `rgba(`.

## Onboarding and sign-up

**A-014 · Should fix · source only**
`apps/mobile/src/components/onboarding/parts.tsx:229`.
`BigField` placeholders use `c.borderStrong`: 1.69:1 in light and 2.20:1 in dark. On the birthday step the placeholder
is the only place the DD, MM and YYYY format is shown. The height and weight steps
(`components/onboarding/steps.tsx:397-406`) also pre-fill sample values (“70” kg, “155” lb). For a 16 or 17 year old,
these can read as a suggested weight.
Fix: `placeholderTextColor={c.textMuted}`, which gives 8.1:1 light and 9.5:1 dark. Drop the numeric placeholders for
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
Fix: make the ring’s label only `4 Cores, {{closed}} of 4 closed`, and let the tiles carry each value.

## Fuel and food logging

**A-018 · Should fix · source only**
`apps/mobile/src/app/(tabs)/fuel/index.tsx:156`.
“Copy from yesterday” is a 40 pt target with no `hitSlop`, right under a swipeable row.
Fix: `minHeight: touch` (48), as the other buttons in the card.

**A-019 · Nice to have · source only**
`apps/mobile/src/app/(tabs)/fuel/index.tsx:131` and `:141`.
Each meal has two controls that do the same thing: the heading and the Add button both open food search. Screen
reader users hear both in every meal.
Fix: make the heading non-interactive (a `View`), or set `accessibilityElementsHidden` and
`importantForAccessibility="no-hide-descendants"` on the heading button so only “Add to Breakfast” is announced.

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

**A-022 · Blocker for launch · source only**
`apps/mobile/src/app/logger/index.tsx:473-503`.
`SetRow` is an accessible `Pressable` with two `Pressable`s nested inside it: Start (`:489`) and the tick checkbox
(`:493-503`). On iOS an accessible element hides its children from VoiceOver. The row also has no
`accessibilityActions`, so in the list view a VoiceOver user can’t tick a set or start one.
Fix: give the row `accessibilityActions`:
- `activate`
- `{ name: "tick", label: s.done ? markSetNotDone : completeSet }`
- `{ name: "start", label: startSet }` when Start shows
- `{ name: "longpress", label: setOptions }`

Handle them in `onAccessibilityAction`. Or restructure the row so that only the text block is the `Pressable` and Start
and the tick are its siblings.

**A-023 · Blocker for launch · source only**
Ticking timers sit inside polite live regions, so TalkBack reads them out every second, for the whole rest and the
whole session:
- The rest bar wraps a countdown that changes every second: `app/logger/index.tsx:543`.
- The session timer’s label changes every second: `app/timer/[dayId].tsx:49`.
- The together strip’s rest text: `components/together/TogetherStrip.tsx:76`.

On iOS, live regions do nothing, so the end of rest isn’t announced in the app at all.
Fix: remove `accessibilityLiveRegion` from all three. Add a core rule, `restAnnouncements(left)`, that returns the
moments to speak: the start, 10 seconds left and 0. Call `AccessibilityInfo.announceForAccessibility` at those
moments on both platforms. Keep the clock’s own `accessibilityLabel` for when it is focused.

**A-024 · Should fix · source only**
Targets under 44 pt on the screen people use mid-set:
- Finish, 40 pt with no `hitSlop`: `app/logger/index.tsx:188`.
- The rest chips (−15 s, +15 s, Skip), 40 pt with no `hitSlop`: `app/logger/index.tsx:538`.

Fix: `minHeight: touch` (48) on both. The header has room, and the rest chips already wrap.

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
Fix: add `{ name: "join", label: t("screens:squad.chatId.joinTheSession") }` to the bubble’s `accessibilityActions`
when the message carries a code. Or move Join out of the bubble `Pressable` into the wrapper `View`, next to the
reactions.

**A-027 · Should fix · source only**
`apps/mobile/src/app/squad/chat/[id].tsx:169-171`.
Reaction chips are about 22 pt tall (2 pt padding, 14 pt icon) with `hitSlop={4}`, so the target is about 30 pt.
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
`writing`, announce `${t("coach:screen.coach")}: ${row.body}`. Limit it to one announcement for each message.

**A-030 · Should fix · source only**
`apps/mobile/src/components/squad/OneOnOneCard.tsx:98-100`.
Who is ahead is shown only by a `c.accent` border (1.60:1 on `surface2` in dark, so it disappears) and the name turning
accent. The spoken label gives the scores, but sighted members who don’t see colour well can’t tell.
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
`apps/mobile/src/app/profile.tsx:59`, `app/badges.tsx:34` and every `app/settings/*.tsx` screen (24 files, for example
`settings/appearance.tsx:25`).
These screens draw their own `Header` with a 48 pt filled circle back button and a 26 pt title that shrinks to 60% at
large text (`ui/Header.tsx:14`). Every tab uses the native stack’s large title, which collapses into a glass bar. Moving
from Today to Profile changes the header style, the back control and the scroll behaviour.
Fix: show the native header for `profile` and `settings/*` in `app/_layout.tsx:209-225`, with the same options
`TabStack` uses (`headerLargeTitleEnabled`, transparent glass bar, `headerBackButtonDisplayMode: "minimal"`). Set titles
with `Stack.Screen`, use `<Screen nativeHeader>`, and remove the `Header` and back `IconButton` from each screen.

**A-034 · Nice to have · source only**
`apps/mobile/src/lib/support.ts:8` and `packages/core/languages/en-GB/errors.json:312`.
Support and privacy emails are at `4corenutrition.com`, but the site and every other link are at `4corefuel.com`.
Fix: confirm which domain receives mail, and use one throughout.

## Celebrations and share cards

**A-035 · Should fix · source only**
`apps/mobile/src/app/share/[id].tsx:154-176`.
The card carousel is a horizontal snap `ScrollView` that draws only the card on screen and its neighbours. VoiceOver
users can’t step from card to card: the next card is an empty view until it scrolls in, and the current card changes
only on `onScroll`.
Fix: wrap the carousel in a `View` with `accessible`, `accessibilityRole="adjustable"`, the label
`t("screens:share.id.cardOf", …)` as its `accessibilityValue` text, and `increment` and `decrement` actions. Each action
calls `scrollTo({ x: (index ± 1) * step })` and sets `index`. Hide the individual cards from accessibility.
