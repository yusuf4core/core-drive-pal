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

A big change goes on the “Ready for Yusuf” list in `docs/overnight-progress.md` with light and dark screenshots and a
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
