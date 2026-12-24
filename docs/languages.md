# Languages

4Core launches in English (UK) only. Every word the app shows comes from language files, so adding a language is a
translation job: new files and a line of code, shipped over the air (see “What ships how” below). Screens need no
changes.

## How it works

- **Library:** [i18next](https://www.i18next.com) with react-i18next, and expo-localization for the phone’s languages.
  expo-localization is a native module, so the first build with this work needs a new EAS build. After that, a new
  language is JavaScript and JSON only.
- **Files:** `packages/core/languages/<code>/<namespace>.json`, one folder per language, in i18next’s JSON format.
  English (UK), `en-GB`, is the only language and the fallback: a key missing in another language shows in English.
- **Namespaces** (one file each): `common`, `screens`, `errors`, `notifications`, `emails`, `exercises` (names,
  muscles, equipment), `cues` (form cues, common mistakes and safety notes), `plan` (plan and session text),
  `share` (share cards), `game` (XP, levels, leagues, badges), `fuel`, `squad`, `train`, `coach` (the AI coach
  and AI logging), `export` (the spreadsheet export and its column headings), `inbox` (the notifications inbox and
  the level in Today’s header, both behind flags).
- **Screens** call `t("namespace:key")` from `@/lib/i18n`. **Core** calls `t` from `packages/core/src/i18n.ts`, which the
  app points at the same i18next instance, so there is one library and one set of files. Tests and edge functions
  have no i18next: core’s `translate` reads the same files the same way (`apps/mobile/tests/i18n.test.ts` checks the
  two agree on every key).
- **Which language:** the member’s choice (`settings.language`, null for “Phone’s language”), else the first of the
  phone’s languages the app has (an exact match, then the same language in another region), else English (UK)
  (`resolveLanguage` in core). It is set in `apps/mobile/index.ts` before any screen file loads, then again once the
  saved choice loads (`LanguageSync` in the root layout). Changing it redraws the app from the start.
- **Picker:** on Get started and in Profile > Settings > Language. Both stay hidden while there is one language
  (`showLanguagePicker` in core). Development builds always show them, for testing.

## Writing text

- Never put member-facing words in code. Add a key to the right `en-GB` file and call `t`. The test
  `apps/mobile/tests/hard-coded-text.test.ts` fails on new hard-coded text in the app, core and api. If something it
  finds is not copy (a code, a product name, demo data), add it to `hard-coded-text.allow.ts` with the reason.
- **Whole sentences only.** Names and numbers go into slots: `"invited": "{{name}} invited you to {{group}}."`, then
  `t("…invited", { name, group })`. Never join pieces (`name + " invited you"`): word order differs by language.
- **Chat rows** (`squad:messages.chatRow…`): `{{title}}` and `{{preview}}` arrive already ending as sentences, so
  write no full stop after them. Code adds one (`common:spoken.sentence`) only when the text does not end with its own,
  such as “?”, “!”, “؟” or “。” (`asSentence` in `packages/core/src/spoken-text.ts`).
- **Plurals** use i18next’s suffixes: `"sets_one": "{{count}} set"`, `"sets_other": "{{count}} sets"`, called with
  `{ count }`. Other languages add the forms they need (`_few`, `_many` and so on) with no code change. On the phone
  (Hermes) there is no `Intl.PluralRules`: core’s `translate` uses `FALLBACK_PLURAL_RULES` in `i18n.ts`, which has
  only English’s one and other, and i18next falls back to one and other the same way. A language with other forms
  needs its rule there (a core test fails until it has one) and an `Intl.PluralRules` polyfill or rule for i18next.
- **Lists of lines** (cues, What’s new) are JSON arrays, read with `tList`.
- **Text read at load** (a module-level constant) is fixed until the app restarts. Prefer a getter
  (`get label() { return t(…) }`) or a function (`FREE_LINE()`).
- Keys are `area.file.name`. The English text is the British English house style: typographic quotes, no em dashes,
  no emoji (`copy.test.ts` and `typographic-quotes.test.ts` check the language files too).

## Dates, numbers and units

Format with the helpers in core `i18n.ts`, never with `"en-GB"` written in: `formatNumber`, `formatDate`,
`weekdayName`, `monthName`, `dayLabelName` (plan days are stored as `Mon` to `Sun` codes), or
`toLocaleString(locale())`. They follow the language’s locale. The member’s units (kg or lb, km or mi, kcal or kJ)
and week start stay their own settings in every language. Logic that needs a fixed format (UK date keys for leagues,
time zones) keeps its fixed locale on purpose.

## Right to left

- Layouts use start and end: `marginStart`, `paddingEnd`, `start: 0`, `borderTopStartRadius`. React Native flips them
  in a right-to-left language. Physical things stay put: photos, maps, the GPS route, share images, and the + Log
  button’s chosen side.
- Icons that point a way (`ChevronLeft`, `ChevronRight`, `Send`) come from `@/ui`, which flips them. Add any new
  pointing icon to `apps/mobile/src/ui/icons.tsx`. Icons that show a thing stay as they are.
- Profile > Developer > Language tools has **Force right to left** (development builds only). The app restarts.
- Direction changes take effect on the next start: React Native sets it once.

## Fonts

Saira (headings) has Latin, Latin Extended and Vietnamese. Geist (body) has those and Cyrillic. Neither has Greek,
Arabic, Hebrew, Devanagari, Thai, Chinese, Japanese or Korean. Each language says its script in `LANGUAGES` (core
`i18n.ts`); any script but Latin uses the fallback font slot, `FALLBACK_FONTS` in `apps/mobile/src/ui/fonts.ts`. The
slot is empty, so those languages use the phone’s own font (which has every script) at the same weights. To give one
a brand font, load it in `useAppFonts` and name it in the slot, for headings and body (for example Noto Kufi Arabic and
Noto Sans Arabic, or Noto Sans SC). Check line heights in `ui/line-height.ts` with the new font. Cyrillic goes to the
slot too, so headings and body match.

## The pseudo-language

Profile > Developer > Language tools > **Pseudo-language** (development builds only) shows every string accented, in
brackets and about 40% longer: `[Ļóĝ ŵáţéŕ ·∙·∙·]`. Plain English left on screen is still hard-coded; a bracket that
is cut off means the text has no room to grow. Go through every screen with it after adding screens or copy.

## Adding a language

1. Copy `packages/core/languages/en-GB` to the new code (`fr-FR`, `ar-SA`) and translate every file. Keep the keys
   and the `{{slots}}`; add the plural forms the language needs.
2. Import the files in `packages/core/src/language-files.ts`.
3. Add it to `LANGUAGES` in `packages/core/src/i18n.ts`: its name in itself, `rtl`, the locale for dates and numbers,
   and its script. The pickers appear on their own once there are two languages.
4. Add it to `supportedLocales` for the `expo-localization` plugin in `apps/mobile/app.config.ts`, so iOS and Android
   offer it in the phone’s per-app language settings. This one is native: it reaches members with the next store
   build. Until then the language is there in the app’s own pickers, just not in the phone’s settings.
5. If its script is not Latin, fill the fallback font slot (above). If it reads right to left, test with it on a phone.
6. Run `bun test`, then go through the app in the new language and in the pseudo-language.
7. Publish an update (`docs/updates.md`), preview first, and translate the other pieces below.

### What else needs translating for each language

- **Food database:** `packages/core/src/foods.ts` is a UK list (names, brands, portions), and barcode lookups use Open
  Food Facts. A new country needs its own list, or names from Open Food Facts in that language, and portion sizes that
  match local packaging.
- **Exercise search words:** `ACTIVITIES` in `activities.ts` has English search words beside each activity, and the
  exercise search matches English names too. Add the language’s own words.
- **Safety word lists:** the Squad word filter (`moderation.ts`, `safety-words.ts`) is English. OpenAI moderation
  reads every language, but the word lists, the eating-disorder and steroid topics and the helplines (Beat,
  Samaritans, UK numbers) need versions for each language and country.
- **App Store and Google Play listings:** name, subtitle, description, keywords, What’s New and screenshots, per
  store locale.
- **Legal pages:** privacy, terms and delete-account on app.4corefuel.com (`apps/site/pages`), reviewed for the
  country’s law, not only translated.
- **Help page:** `apps/site/pages/help.html`. The in-app Help screen is already in the language files.
- **AI coach replies:** `coachSystemPrompt` in `packages/core/src/coach-prompt.ts` takes the reply language; pass the
  member’s (`settings.language`) from the coach function. The safety rules checked in code (`replyBreaks` in
  `coach.ts`) and the food names matched in `ai-logging.ts` are English word lists, and need versions for each language.
- **Emails:** the code emails are in `emails.json`, but Supabase Auth sends one template to everyone. A second
  language needs our own sender (a send-email hook that picks `authEmailHtml(kind, language)`) before it can go out.
- **Pushes:** `pushText` in `packages/core/src/push-text.ts` writes each queued push in the receiver’s saved language,
  for when the sender is built.
- **Plan text already saved:** plans, session names and exercise names are written in the language in use when the
  plan is made. Library exercise names show in the current language (`currentExerciseName`); other saved plan text
  stays as written until the plan is rebuilt.

## Server text

Every edge function that sends words to a member answers in the app’s language: the app sends it in the
`x-app-language` header (`packages/api/src/client.ts`), and `speaks()` in `supabase/functions/_shared/i18n.ts` runs
the request in it, so core text (moderation refusals, limits) follows too. Words are in `errors.json` under `server`.

| Where | What it sends | Language |
| --- | --- | --- |
| `squad` | Refusals for posts, comments, groups, photos and messages; held-item notices | Caller’s, per request |
| `game-sync` | Sign-in and failure messages | Caller’s, per request |
| `username-check` | Taken and failure messages | Caller’s, per request |
| `delete-account` | Sign-in and part-deleted messages | Caller’s, per request |
| `export-data` | Sign-in and failure messages | Caller’s, per request |
| `connections` | Connect, beta-full and failure messages | Caller’s, per request |
| `bug-report` | Sign-in and report messages to the member | Caller’s, per request |
| `bug-report`, `_shared/alerts.ts` | Bug reports and safety alerts to the team | English: team only |
| Supabase Auth emails | Sign-up and password reset codes (`email-templates.ts`) | Takes a language; English applied |
| Push notifications | `notification_queue` kinds, written by `pushText` | Receiver’s saved language |
| Local notifications | Rest timer, GPS recording, progress photo reminder | The app’s language |

Messages for the team and logs stay in English.

## What ships how

The language files are part of the app’s JavaScript, so a new language or a wording change ships over the air with
EAS Update (`docs/updates.md`), to every build on the same runtime. No store build and no review. Only native changes
need a build: `supportedLocales` (step 4), a font added through a config plugin, a new native module. The first build
with this work is a new native build anyway (expo-localization and expo-updates).

Saved names follow the language too: plans and workouts store session titles and plan names as text, and
`currentSavedText` in core turns any of ours, saved in any language, back into the one in use. A name the member typed
stays as they typed it.
