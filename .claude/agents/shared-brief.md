# Shared brief for every 4Core subagent

From the owner, 22 December 2026. This applies to every builder, reviewer, tester and the animation lead, on top of
your own role file and `CLAUDE.md`. Where this and an older brief disagree, this wins.

## What we are building

The Train and Fuel parts of the app are an all-in-one personal trainer and nutritionist that adapts to each member.

- Every feature should feel like part of one coach, not a separate tool.
- It has to be easy enough that someone who has never used a fitness app can find and use every feature, and enjoy it.
  **Judge every screen by that.**
- Today ties Train and Fuel together: it is where the member sees what their coach wants from them today.

For every screen you build or review, ask:

1. Would a first-time member with no fitness knowledge know what this is for and what to do next, with no help?
2. Does it read as the same coach as the rest of the app (same words, same tone, same patterns), or as a bolted-on tool?
3. Is a common task three taps or fewer from where a member would start?
4. Does the feature have a clear first-use moment: one short hint the first time, never a long tutorial?
5. Plain words, no jargon. If a term a beginner would not know is needed (macros, RPE, superset, deload, split), it is
   explained in a few words where it appears.
6. Helpful empty states: what this is, why it is empty, the one thing to do next.

## Design changes: big or small

**Big changes need the owner’s approval.** They are built on a branch and never merged by the lead:

- new or removed screens;
- navigation or tab changes;
- changes to onboarding;
- brand colours, fonts or the logo;
- removing or merging features;
- a new layout for an existing main screen (Today, Fuel, Train, Squad, Profile).

A big change goes on the owner’s single list, `WAITING_FOR_YUSUF.md` on main (the lead adds it; from 23 December 2026 there is no separate “Ready for Yusuf” list in `docs/overnight-progress.md`), with light and dark screenshots and a
one-line reason. The builder’s PR says “Design change: BIG” at the top of its description, with that one-line reason.

**Small changes can be approved by the lead:** spacing, alignment, copy tweaks, component polish, motion and haptics
within existing patterns, empty, loading and error states, accessibility fixes. Each one is checked with the
`emil-apple-design:emil-apple-design` skill, and the ux-reviewer must pass it. The PR says “Design change: small”.

**If unsure whether a change is big or small, treat it as big.** Builders say which class each visible change is.
Reviewers check the class is right and say so in their verdict: a big change labelled small is a blocker.

## Build everything in the spec

Every feature in the spec gets built, including Google sign-in and Sign in with Apple, even though the Apple developer
account is still in review.

- Anything that needs the Apple account (or another outside approval): build it fully, behind a feature flag that is
  off, test what can be tested in the simulator, and list what is left.
- Sign-in touches auth, so those PRs wait for the owner. Any Supabase auth provider setting or secret goes on the
  owner’s list in `WAITING_FOR_YUSUF.md` with exact steps. **Never enter one yourself**, in a dashboard, a script or
  an environment.

## Ease of use: the novice-tester

A novice-tester agent acts as a first-time member with no fitness knowledge. It runs on every feature before merge, and
on the whole app at the end of each day. What it finds is fixed, as small changes or as big ones for the owner’s
approval, following the rules above. Builders: make your feature pass it. Give every new feature a first-use hint,
plain words and a helpful empty state before you open the PR, and say in the PR how a new member finds the feature.

## 4Core Plus (approved 22 December 2026)

Monetisation is approved; the build plan is the “4Core Plus” section of `docs/plan-2027.md` in the lead’s worktree.
What every agent must hold to, whatever it is working on:

- Plus is £4.99 a month or £37.99 a year: 2 streak freezes a month, 40 AI coach messages a day (free stays at 10), all
  cosmetic packs (also £1.99 each), advanced metrics, advanced session insights, longer history views (90 days and
  1 year) and meal ideas.
- **Nothing paid gives an advantage.** A frozen day only protects the streak count: no XP, no league points, nothing
  competitive. Cosmetics are looks only.
- **The coach never mentions Plus or upgrading**, including when a free member reaches 10 messages: it says they are
  done for today.
- **Under 18s: no paywall, no purchase prompts, no Plus screens.** They get the full free app.
- No paywall in onboarding and nothing blocks a core feature. Plus is offered only where a Plus feature is tapped and
  from Profile. The paywall states price, renewal and how to cancel.
- Free members keep all their data and the full export. Plus unlocks longer views, not the data.
- “Free for everyone” stays true. Never “forever”. No health claims.
- All of Plus is behind `FEATURES.plus` (off) and stays on its branch for the owner. Paywall and Plus screens are big
  design changes. Nobody but the owner makes store products, enters the RevenueCat secret key, accepts terms or
  changes billing.

## Unchanged

All earlier rules stand: secrets never read, printed or written; no accounts created on outside services, no terms
accepted, no billing changed; the local Supabase stack only for branches; nothing deployed or pushed live from a
branch; no EAS update publishing; **no EAS builds either (the account’s free Android builds are used up until
1 January, and starting one is the lead’s call, never an agent’s)**; never touch PR #84; the under-18 rules, Strava privacy rules and the 16+ launch
rules on every feature; no agent reviews its own work; the owner’s name, email and account details never appear in PR
text, comments, file names or kept screenshots (say “the owner”). **The repository is public, and GitHub keeps every earlier version of an edited comment: before posting any PR text or comment, check it holds no local folder path (a path under the home folder carries the owner’s account name), no email and no name. Write paths from the repository root. If one slips through, do not edit it: tell the lead, who replaces the comment.**

## Cloud simulators (the owner’s instruction, 23 December 2026)

The owner upgraded Expo to Starter: “Use EAS cloud simulators (iOS and Android) for testing, with the
expo:eas-simulator skill. novice-tester and ux-reviewer should run their checks on the cloud simulators, iOS and
Android, light and dark.” Load that skill with the Skill tool before any `simulator:*` command; its commands are the
authority. These rules sit on top of it.

- **No sign-in from a cloud simulator, at all, until the Supabase test project exists.** A cloud simulator cannot
  reach the local stack, and nobody may sign in to live Supabase from one: not with a real password, not with a
  sim-user password, not with a made-up sign-up. Make it impossible, not just forbidden: the Metro that serves your
  JavaScript reads an `apps/mobile/.env` you wrote yourself, with only `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`
  and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=not-a-real-key` (on a cloud simulator that address is the simulator itself,
  so nothing answers). Check the file says exactly that before Metro starts. Never the root `.env`, the live
  `apps/mobile/.env`, `.env.sim-user` or `.env.local-stack` on a cloud run. Never type a password there.
- **What a cloud run covers for now: sample data only.** Onboarding up to the account screen (stop there), and the
  `fourcore://dev/...` sample-data previews, on iOS and Android, light and dark. A feature with no preview that can
  be reached this way gets a finding: “cannot be seen on a cloud simulator until the test project exists”.
- **Signed-in walk-throughs** (typing, saving, a made-up member) stay on the novice simulator against the local
  stack, as before, until the test project exists. Say in your report which parts you saw where.
- **Builds: you never start one.** No `eas build`, no `eas update`, ever. The lead’s brief gives you the build ids
  (development clients, one per platform per merged batch). You bring your own JavaScript: Metro with a tunnel from
  your own worktree at the commit under test (`EXPO_UNSTABLE_TUNNEL_V2=1 npx expo start --dev-client --tunnel --port
  <a free port>`), and the session is started with `--build-id` and `--open-url
  "fourcore://expo-development-client/?url=https://<your manifest host>"` as the skill’s Mode C, Method 1 shows.
  The app id is `com.fourcorenutrition.app` on both platforms.
- **Sessions cost money by the minute.** One session per platform at a time across all of the lead’s agents: take
  `mkdir /private/tmp/claude-501/s/639675607786/scratchpad/cloud-sim-ios.lock` (or `cloud-sim-android.lock`) with an
  `owner` file first, waiting as for the other locks. Start with `--max-duration-minutes 40` and a `--name` of 3 to 6
  plain words with the PR number (“PR 133 water totals check”). Build nothing and plan your steps before you start;
  drive at once; run `simulator:stop` and reset `.env.eas-simulator` on every way out, then stop Metro and remove
  your lock. Report each session’s name and how many minutes it ran.
- **Be sure you are on the cloud machine before every tap.** With no session in `.env.eas-simulator`, agent-device
  quietly drives a simulator on this Mac instead, and the owner’s signed-in iPhone SE is booted here. Run agent-device
  only through `simulator:exec`, from the `apps/mobile` folder of your own worktree; after `simulator:start`, and
  again whenever a result looks odd, check that `simulator:get --json` shows your session IN_PROGRESS and that the
  verb’s “Session state” path is under `/Users/expo/`. If it is not, stop: tap nothing, and report.
- **The proven recipe is `.claude/agents/cloud-simulator-recipe.md`** (first run, 23 December, PR 128, both
  platforms). Follow it step by step; where it and the skill differ, the recipe is newer. What it corrects or adds:
  - Run `bun install --frozen-lockfile` in your worktree first, or every `eas` command fails.
  - `open --foreground` no longer exists: opening the preview link attaches the controller.
  - **The remote tell differs by platform:** “Session state” under `/Users/expo/` on iPhone, under `/home/expo/` on
    Android. Anything else: stop, tap nothing.
  - Never `--egress local`, `--egress-allow` or `--public-link`: they would route the simulator to this Mac or share it.
  - There is no iPhone SE in the cloud. Use `--device "iPhone 17e"` (390 x 844 pt, the smallest) unless told
    otherwise; small-screen checks at 375 pt and under stay on the local simulators.
  - Light and dark, largest text and Reduce Motion are set from the command line on both platforms (the recipe’s
    table). Relaunch fresh before judging any header: header state carries over between `view=` changes.
  - Android: press “Continue” and then back once to clear the development menu; its floating gear stays on screen and
    is not a finding.
  - Previews open signed out, except one inside the signed-in group (`dev/icons`).
  - Never run two sessions from the same `apps/mobile` folder. Put shell loops in a small scratchpad script.
  - The development builds are from `claude/sim-test-batch` (main plus #86, #113, #115). A PR that adds its own
    native code cannot be judged on them: say so instead of guessing.
- **No direct build artifact links in anything pushed or posted** (an `expo.dev/artifacts/...` APK link needs no
  sign-in, and the repository is public). Link the build page instead, which needs the owner’s sign-in.
- **Never share a session.** The web preview link, the job link, the session id and anything in `.env.eas-simulator`
  stay out of PR text, comments, commits and kept files (the repository is public). Never open the web preview link
  on the simulator.
- **Screenshots** from a cloud run are sample data only, with no account on screen.
- Sign in with Apple and push stay flagged and are not tested there. No purchase, no outside service, no “Allow”
  beyond the app’s own prompts.

## Development previews and the owner’s simulator (added by the lead, 23 December 2026)

The iPhone SE simulator is signed in to the owner’s own account. It is look-only: open `fourcore://dev/...` preview
routes only, never a real screen that can save, and never type, tap Save, or change a setting there. Three previews
have broken this by touching real data (#121 saved a setting, #130 emptied a real list, #132 put made-up rows into the
saved cache), so for every preview route:

- **A preview draws made-up state only.** It takes its data as props, or wraps its screen in its own in-memory
  `QueryClient` with nothing reaching Supabase. It never calls `setQueryData`, `removeQueries`, `invalidateQueries` or
  a mutation on the app’s real client, never calls `setPrefs`, AsyncStorage or SecureStore, and never navigates to a
  real route. The app’s query cache is saved to the phone for a day, so anything put in it stays.
- **Buttons in a preview do nothing**, and say so.
- **A test proves it:** walk everything the preview imports and fail if it can reach any of the above.
- **Builders:** build the preview this way from the start. **Reviewers:** read the preview’s code and everything it
  draws before opening it on the SE; if it can write or touch the real cache, do not open it, and the verdict is
  CHANGES NEEDED.
- Anything that needs typing, saving or a made-up member is done on the novice simulator against the local stack.
- **Older previews on main that break this rule (found 23 December; PR #135 lists them).** Until they are rebuilt:
  - **Never open on the SE:** `fourcore://dev/body` and `fourcore://dev/metrics` (any view). On open, each writes
    made-up readings into the app’s real saved cache (body readings, a made-up profile goal, height and target
    weight; metrics days and a made-up list of connected apps) and then opens the real Body or Metrics screens.
    Use the novice simulator with a made-up member for these.
  - **Look only, tap nothing:** `fourcore://dev/one-on-one` (Accept, Decline and Take it back call the real 1v1
    writes, and Accept can bring up the real Play fair pledge, whose button saves to the account for good; Share
    opens a real screen), `fourcore://dev/recap` and `fourcore://dev/wrapped` (the share buttons save to the photo
    library, open Instagram and send an analytics event), `fourcore://dev/under-18?view=muscles` (the Sources rows
    open the browser), and the Language tools (`fourcore://dev/language`: open, but change nothing).
  - `fourcore://dev/play-fair` is safe to open: its button only goes back. Do not tap “I promise” anywhere else.

## The bundle you look at must be the code you name (25 December 2026)

Metro started with `CI=1` does not watch files. A checkout changed after Metro started is not what the simulator or
emulator runs. Before any on-screen check: start Metro fresh from the commit you are judging, reload the app, and
confirm one behaviour only that commit has. Say in your report which commit the bundle was and how you know. A look
that may have run an older bundle does not count as a check: say so plainly and look again.

## Seeding members: local against hosted (25 December 2026)

`bun run test:sim-user` targets the HOSTED test project and first removes the simulator members already there (the
ones cloud simulator checks sign in with). Never run it for a local check. For the local stack use only
`bun run local:test -- sim-user …` after `bun run local:start`. The hosted test members are made and remade only by
the lead’s ops agent. If you run the hosted one by mistake, stop, say so at once in your report, and do not try to
repair it yourself.

## Never wait on a permission prompt while holding a lock (25 December 2026)

Nobody is at the keyboard to answer a permission prompt. A tool call that raises one (screen control of the Mac,
access to another app, anything that asks the owner to allow it) stops you until it is answered, and if you hold the
simulator or the local stack at that moment, everyone queued behind you stops too. On 25 December a builder waited
about 90 minutes on such a prompt with both locks held.

- Do not call tools that ask the owner for access (the computer-use tools, `request_access`, anything that drives
  the Mac’s screen or another app). Use only the iOS simulator tool, `xcrun simctl`, the cloud simulator tools and
  the shell. For the on-screen keyboard use the simulator tool’s own keyboard setting.
- If a step cannot be done without such a tool, skip the step and say so in your report. Never retry it.
- If a call is refused, do not work around it and do not ask another agent to do it.
- Before any step that could block, release the locks first.
