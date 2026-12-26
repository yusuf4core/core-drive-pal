// Strings the hard-coded text check finds that are not member-facing copy, each with the reason. Keep this short:
// new copy goes in packages/core/languages/en-GB, read with t("namespace:key") (docs/languages.md).

/** Whole files, by path from the repo root. */
export const ALLOWED_FILES: Record<string, string> = {
  "packages/core/src/foods.ts": "The food database: names are data, translated with the food database for each country (docs/languages.md).",
  "packages/core/src/programmes.ts": "Built-in programmes: saved into members’ plans by name; their text is the plan text made in the language at the time.",
  "packages/core/src/feed.ts": "Demo feed for the design previews, never shown to members.",
  "packages/core/src/social.ts": "Demo friends and posts for the design previews, never shown to members.",
  "packages/core/src/music-playlists.ts": "Names of real playlists on Spotify and Apple Music, which stay as their owners named them.",
  "packages/api/src/database.types.ts": "Generated from the database: enum values are codes.",
  "packages/core/src/coach-prompt.ts": "Instructions to the AI model, never shown to members.",
  "packages/core/src/crash-report.ts": "Breadcrumb lines in crash reports, read by the team in Sentry, never shown to members.",
  "packages/api/src/email-templates.ts": "Font stacks in the email’s CSS. The words are in emails.json.",
  "apps/mobile/src/components/music/AppIcon.tsx": "SVG paths.",
  "apps/mobile/src/components/plus/mark.ts": "The 4Core Plus logo: “Plus” is drawn type in the mark, as the 4 is, never translated. The option notes are for the owner's brand sheet (a development preview), never shown to members.",
};

/** Text of any file that matches, as the check prints it. */
export const ALLOWED_PATTERNS: { pattern: RegExp; why: string }[] = [
  { pattern: /^((Mon|Tue|Wed|Thu|Fri|Sat|Sun)(day|sday|nesday|rsday|urday)?(, |$))+$/, why: "Weekday codes stored in plans. They show through weekdayName and dayLabelName, from the locale." },
];

/** Single strings, by path and the start of the text as the check prints it. */
export const ALLOWED_TEXT: { file: string; text: string; why: string }[] = [
  ...["Bronze, Silver, Gold, Platinum, Diamond, Core"].flatMap((text) => ["packages/core/src/game.ts"].map((file) => ({ file, text, why: "League tier codes. They show through leagueTierName." }))),
  { file: "packages/core/src/game.ts", text: "Callum, Priya, Theo", why: "First names of the league’s practice members, which are names." },
  { file: "packages/core/src/cardio-entry.ts", text: "Run, Walk, Cycle, Row, Intervals, Other", why: "Activity codes, used in ids." },
  { file: "packages/core/src/exercise-names.ts", text: "Arnold, Bulgarian, Copenhagen", why: "Proper nouns kept in capitals when exercise names are put in sentence case." },
  { file: "packages/core/src/coach.ts", text: "(?:boost|boosts|improve", why: "Words the coach's health-claims check looks for in a reply, never shown." },
  ...["(?:nothing|no changes?)", "(?:it|this|that|them", "(?: below| on the card"].map((text) => ({ file: "packages/core/src/coach.ts", text, why: "Wording of the promise to tap Apply that withoutApplyPromise looks for in a reply, never shown." })),
  { file: "packages/api/src/coach.ts", text: "Bearer", why: "The HTTP Authorization scheme." },
  { file: "packages/core/src/plus.ts", text: "4Core Plus", why: "The App Store subscription group's name, an ID in the store catalogue." },
  ...["No generated plan to update", "No event plan to update"].map((text) => ({ file: "packages/core/src/member-error.ts", text, why: "Database refusals matched so a member never sees them: they get the general line." })),
  { file: "packages/core/src/data.ts", text: "The Citrus One", why: "Product names, the same in every country." },
  { file: "packages/core/src/data.ts", text: "The Berry One", why: "Product names, the same in every country." },
  { file: "packages/core/src/data.ts", text: "The Tropical One", why: "Product names, the same in every country." },
  ...["Run for Distance", "Run for Time", "Row for Distance", "Row for Calories", "Ski Erg for Distance", "Air Bike for Calories", "Farmer’s Carry for Distance", "Walking Lunge for Distance"].map((text) => ({
    file: "packages/core/src/exercises.ts", text, why: "Old English names that saved plans may hold, matched to find the exercise.",
  })),
  ...[["packages/core/src/tracking.ts", "Apple Health"], ["packages/core/src/share.ts", "Apple Health"], ["packages/core/src/activity-sources.ts", "Google Health"], ["packages/core/src/activity-sources.ts", "Health Connect"], ["packages/core/src/activity-sources.ts", "Apple Health"], ["packages/core/src/activity-sources.ts", "Strava, Health Connect"], ["packages/core/src/activity-sources.ts", "Strava, Google Health, Health Connect"], ["packages/core/src/social-sign-in.ts", "Google, Apple"], ["apps/mobile/src/app/settings/connected.tsx", "Strava"], ["apps/mobile/src/app/settings/account.tsx", "Google"], ["apps/mobile/src/app/settings/account.tsx", "Apple"], ["packages/core/src/glossary.ts", "Nitrosigine"], ["packages/core/src/music.ts", "Spotify"]].map(([file, text]) => ({
    file: file!, text: text!, why: "Product and brand names, the same in every language.",
  })),
  ...["Bug report", "Feedback or idea", "(build 0)", "Bug, Idea"].map((text) => ({ file: "packages/core/src/bug-report.ts", text, why: "The email to the team, which is in English." })),
  ...["Easy run", "Running intervals", "Strength A", "Strength B"].map((text) => ({
    file: "packages/core/src/goal-plans.ts", text, why: "Default session titles that plan-engine matches to its own (GOAL_PLAN_TITLES), never shown as they are.",
  })),
  ...["Fight camp rounds", "Road work", "Running intervals"].map((text) => ({ file: "packages/core/src/plan-engine.ts", text, why: "The Goal plans titles it matches, as above." })),
  ...["Catch up", "Tomorrow, Next week", "Today", "Tomorrow"].map((text) => ({ file: "packages/core/src/next-up.ts", text, why: "NextUpWhen codes. They show through nextUpWhenLabel." })),
  ...["Sam", "Jake"].map((text) => ({ file: "packages/core/src/onboarding.ts", text, why: "The inviter’s first name in the demo invites, a name in every language." })),
  ...["apps/mobile/src/app/profile.tsx", "apps/mobile/src/components/squad/LeagueTab.tsx"].map((file) => ({ file, text: "Bronze", why: "The league tier code a new member starts in. It shows through leagueTierName." })),
  ...["Martial arts", "HIIT class", "Spin class"].map((text) => ({ file: "packages/core/src/activities.ts", text, why: "The English name beside the id, for the reader. The label comes from train:activities.names." })),
  ...["Full body, Upper", "Easy run, Easy run with strides", "Easy ride, Tempo ride", "Swim technique, Swim endurance", "Brick, Conditioning", "Easy cardio, Mobility"].map((text) => ({
    file: "packages/core/src/plan-engine.ts", text, why: "SESSION_NAMES: the English list the engine’s tests check its titles against (PLAN_ENGINE.md section 6). Titles shown come from plan.json.",
  })),
  { file: "packages/core/src/i18n.ts", text: "English (UK)", why: "A language’s name in its own language, the same whatever language is in use." },
  { file: "packages/core/src/head.ts", text: "Scan every can, track your 4Core intake, training and points, and work toward free cans as you go.", why: "Web page head, not used by the app." },
  { file: "packages/core/src/open-food-facts.ts", text: "4CoreFuelCompanion/1.0 (https://app.4corefuel.com)", why: "User agent sent to Open Food Facts." },
  { file: "packages/core/src/share.ts", text: "Fastest 1 km · 5:05", why: "Sample for the share card preview." },
  { file: "packages/core/src/share.ts", text: "Barbell bench press 80 kg × 8", why: "Sample for the share card preview." },
];

/** Folders where every screen is for the team: the dev screens, only in development builds. */
export const ALLOWED_DIRS = ["apps/mobile/src/app/dev/"];
