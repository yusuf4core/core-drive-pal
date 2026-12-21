# End-to-end flows

Maestro flows for the Android preview build. EAS Workflows runs them on an emulator for every pull request to main
that touches the app, core or api (`.eas/workflows/e2e-android.yml`).

| Flow | What it checks |
| --- | --- |
| `01-sign-up-and-sign-in` | Onboarding from a clean install (birthday, every other question skipped, Starter plan), the account with its 6-digit email code, the username skipped, then sign out and sign in again |
| `02-log-water` | 250 ml from + Log, then a custom 330 ml |
| `03-log-food` | Quick add 450 kcal |
| `04-workout` | An empty workout, one set of push-ups, finished |
| `05-body-reading` | Body metrics: today’s weight |
| `06-coach` | The coach button, the AI consent, the coach screen. Nothing is sent to the model |

## Test accounts only

`01` makes one throwaway account, `delivered+4core-e2e-<random>@resend.dev`. That is Resend’s test inbox: it takes the
email and delivers nothing, so the sending domain is never harmed. The code is not read from the email:
`scripts/email-code.js` asks the Supabase admin API for a fresh one and marks the account `test_data` and `e2e`.
`scripts/cleanup.mjs` deletes every account marked like that, before the tests and after them, pass or fail.

The flows need two variables on EAS, in the preview environment:

- `MAESTRO_SUPABASE_URL`, plain text: the Supabase URL the preview build uses.
- `MAESTRO_SUPABASE_SECRET_KEY`, secret: that project’s secret key. Maestro reads `MAESTRO_` variables on its own; the
  app never sees it.

## Running

On EAS, against a new preview build (needs a paid EAS plan for the Maestro job):

```bash
bunx eas-cli workflow:run e2e-android.yml
```

Against a build you already have:

```bash
bunx eas-cli workflow:run e2e-android.yml -F build_id=<build id>
```

On this Mac, with Maestro installed and an emulator or simulator running the app, from `apps/mobile`:

```bash
MAESTRO_SUPABASE_URL=<url> MAESTRO_SUPABASE_SECRET_KEY=<secret key> maestro test .maestro
```

The flows find things by their words (English (UK)) and by `testID` where a label appears twice on screen, such as a
field and its heading. Keep those `testID`s when changing the screens.
