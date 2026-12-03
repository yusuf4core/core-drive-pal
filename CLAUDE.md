# 4Core

4Core is a performance companion for 4Core members: scan cans for points, track food, water and
caffeine, follow a tailored training plan, log workouts and cardio, and compete with friends. This
repository is the investor demo. It is a TanStack Start app (React 19, Zustand, Tailwind) with all
data held locally on the device, tested with `bun test`.

It is becoming a monorepo so a native Expo app can share the same rules later:

- `apps/web`: the web app (TanStack Start).
- `packages/core`: every pure calculation and rule, with its tests.
- `packages/api`: the typed Supabase client (supabase-js, no React), its scripts and back end tests.
- `supabase`: config, migrations and edge functions for the 4Core back end.

See `AGENTS.md` for module-level ownership rules. It is also connected to Lovable, so never
rewrite pushed history.

## Commands

```bash
bun install
```

```bash
bun test
```

```bash
bun run build
```

## Back end

Supabase project, linked with `supabase link`. Credentials live in `.env` (see `.env.example`), never in git.

Apply new migrations (direct Postgres connection):

```bash
bunx supabase db push --remote
```

Apply new migrations over HTTPS, where Postgres is unreachable (records history the same way):

```bash
bun run db:push
```

Regenerate database types after a schema change:

```bash
bun run db:types
```

Prove row level security on every table (creates and deletes two test users):

```bash
bun run test:rls
```

Deploy and check the edge functions:

```bash
bun run functions:deploy
```

```bash
bun run test:functions
```

Check that game-sync matches `packages/core` for the seeded member (run the seed first):

```bash
bun run test:game-sync
```

Apply auth settings and seed the demo member:

```bash
bun run auth:config
```

```bash
bun run db:seed
```

Auth emails (sign-up confirmation, password reset, magic link) go through Resend SMTP. It is set in the
Supabase dashboard (Authentication, then SMTP Settings), not by a script. Sender: `4Core <hello@app.4corefuel.com>`.
Change it there. `packages/api/scripts/smtp-config.ts` is not used: running it would overwrite the dashboard settings.

## Rules

- All calculations live in `packages/core`. That covers 4 Cores, nutrition targets, training plans
  and sessions, XP, streaks, social rules, tracking maths and share copy. UI code only renders
  results and dispatches events.
- Code in `packages/core` must stay pure: no React, no `window`, `document`, `localStorage` or other
  browser APIs, and no imports from the app. Anything that needs the browser stays in the app.
- Every change to `packages/core` comes with tests.
- Every schema change is a new migration in `supabase/migrations`. Never edit the database by hand,
  in the dashboard or with ad hoc SQL. Never edit a migration that has been applied: add a new one.
- Every new table has row level security, own-row policies, and a case in `packages/api/tests/rls.ts`.
  After a schema change, regenerate types; `packages/api/tests/types-agree.ts` must still compile.
- The secret key and access token are for scripts and edge functions only. Apps use the publishable key.
- Game rows (`game_state`, `xp_events`, `user_badges`, `league_members`) are read-only for members.
  Only the `game-sync` edge function writes them, by replaying the member's logs through
  `packages/core/src/game-replay.ts`. Food, water and workout writes in `packages/api` call it.
- Files that edge functions import from `packages/core` use explicit `.ts` import paths, so Deno can
  bundle them.

## Style

- British English: colour, programme, favourite, metres, organise.
- Short copy. One idea per line, plain words.
- No em dashes. Use a full stop, comma or colon instead.
- No emoji, in copy or in code.
- "4 Cores" is the feature (Energy, Performance, Hydration, Recovery). "4Core" is the brand.
- Fonts: Saira for display and headings, Geist for body text.

## TODO

- Split recap, notifications, group-share and workout-session into pure core logic and app code
  before the Expo build starts (workout-session first, since the native logger needs it).
- The web demo is frozen: no Lovable compatibility needed. apps/web is kept for reference and
  shared-code testing only.
