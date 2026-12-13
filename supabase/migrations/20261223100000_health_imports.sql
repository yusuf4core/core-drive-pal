-- Activities and health data from Strava, Google Health (Fitbit, Pixel Watch) and Android Health Connect.
--
-- Imported activities become workouts with a cardio row, like a GPS session, marked with where they came from, so the
-- dedupe rule in packages/core/src/activity-sources.ts keeps each real activity once. Daily figures (steps, resting
-- heart rate, HRV, active calories) are one row per day per source. Sleep uses sleep_logs, whose source column already
-- exists. Tokens for Strava and Google Health live only in health_tokens, which members cannot read at all: only the
-- connections edge function, with the secret key, reads and writes it.

alter type public.cardio_source add value if not exists 'Strava';
alter type public.cardio_source add value if not exists 'Google Health';
alter type public.cardio_source add value if not exists 'Health Connect';

-- Where an imported activity came from, and its id there, so a resync updates it rather than adding it again.
alter table public.cardio_sessions
  add column external_id text check (external_id is null or length(external_id) between 1 and 200),
  add column started_at timestamptz;
create unique index cardio_sessions_external_key on public.cardio_sessions (user_id, source, external_id) where external_id is not null;

-- The workout of an imported activity carries its source too: Squad, leagues and anything shared read it to keep
-- Strava data to its own member.
alter table public.workouts add column imported_from text check (imported_from is null or imported_from in ('Strava', 'Google Health', 'Health Connect'));
create index workouts_imported_on on public.workouts (user_id, performed_on) where imported_from is not null;

-- One row per member per service. The phone reads it for Connected apps. Strava and Google Health rows are written
-- only by the connections edge function; Health Connect lives on the phone, so the member writes its row.
create table public.health_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('strava', 'google_health', 'health_connect')),
  status text not null default 'connected' check (status in ('connected', 'not_linked', 'needs_reconnect')),
  -- The member's id at the service: Strava's athlete id, for its webhook. Never shown.
  external_user_id text,
  scopes text[] not null default '{}',
  connected_at timestamptz not null default now(),
  last_synced_at timestamptz,
  last_error text check (last_error is null or length(last_error) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);
create index health_connections_external on public.health_connections (provider, external_user_id) where external_user_id is not null;
create trigger health_connections_updated_at before update on public.health_connections for each row execute function public.set_updated_at();
alter table public.health_connections enable row level security;
create policy "Own connections: select" on public.health_connections for select to authenticated using (user_id = (select auth.uid()));
create policy "Own Health Connect: insert" on public.health_connections for insert to authenticated
  with check (user_id = (select auth.uid()) and provider = 'health_connect');
create policy "Own Health Connect: update" on public.health_connections for update to authenticated
  using (user_id = (select auth.uid()) and provider = 'health_connect') with check (user_id = (select auth.uid()) and provider = 'health_connect');
create policy "Own Health Connect: delete" on public.health_connections for delete to authenticated
  using (user_id = (select auth.uid()) and provider = 'health_connect');

-- Server only. No policies, and no grants to members: row level security alone would already hide every row.
create table public.health_tokens (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('strava', 'google_health')),
  access_token text not null,
  refresh_token text,
  expires_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);
alter table public.health_tokens enable row level security;
revoke all on public.health_tokens from public, anon, authenticated;

-- The state an OAuth sign-in carries, so a callback can only finish a sign-in this member started. Server only.
create table public.oauth_states (
  state text primary key check (length(state) between 32 and 128),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('strava', 'google_health')),
  created_at timestamptz not null default now()
);
alter table public.oauth_states enable row level security;
revoke all on public.oauth_states from public, anon, authenticated;

-- A day's figures from one source. The app merges sources with bestDaily in packages/core.
create table public.daily_health (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  source text not null check (source in ('google_health', 'health_connect')),
  steps integer check (steps is null or steps between 0 and 200000),
  resting_hr smallint check (resting_hr is null or resting_hr between 20 and 220),
  hrv_ms numeric(5, 1) check (hrv_ms is null or hrv_ms between 1 and 500),
  active_kcal integer check (active_kcal is null or active_kcal between 0 and 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day, source)
);
create trigger daily_health_updated_at before update on public.daily_health for each row execute function public.set_updated_at();
alter table public.daily_health enable row level security;
create policy "Own daily health: select" on public.daily_health for select to authenticated using (user_id = (select auth.uid()));
create policy "Own Health Connect days: insert" on public.daily_health for insert to authenticated
  with check (user_id = (select auth.uid()) and source = 'health_connect');
create policy "Own Health Connect days: update" on public.daily_health for update to authenticated
  using (user_id = (select auth.uid()) and source = 'health_connect') with check (user_id = (select auth.uid()) and source = 'health_connect');
create policy "Own Health Connect days: delete" on public.daily_health for delete to authenticated
  using (user_id = (select auth.uid()) and source = 'health_connect');

comment on table public.health_tokens is 'Server only. Strava and Google Health tokens. Never sent to the phone.';
comment on column public.workouts.imported_from is 'Set for activities from Strava, Google Health or Health Connect. Strava ones are never shared with other members or sent to an AI provider.';
