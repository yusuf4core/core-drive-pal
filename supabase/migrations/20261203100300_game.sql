-- Phase A: game. XP, level, streak, freezes, badges and leagues.
-- Types mirror packages/core/src/game.ts.

create type public.xp_event_type as enum (
  'meal_logged', 'food_log_complete', 'protein_target_hit', 'water_target_hit', 'workout_finished', 'new_pr',
  'rest_day_logged', 'coach_action', 'daily_quest', 'weekly_quest', 'perfect_day', 'friend_joined',
  'streak_milestone', 'challenge_win', 'challenge_finish', 'train_together', 'can_scan', 'demo_grant', 'group_leader'
);
create type public.badge_family as enum ('Consistency', 'Strength', 'Fuel', 'Explorer', 'Social');
create type public.league_tier as enum ('Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Core');
create type public.league_outcome as enum ('promoted', 'stayed', 'demoted');

-- The scalar parts of GameState. The ledger lives in xp_events.
create table public.game_state (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  level smallint not null default 1 check (level >= 1),
  weekly_xp integer not null default 0 check (weekly_xp >= 0),
  active_days integer not null default 0 check (active_days >= 0),
  streak_days integer not null default 0 check (streak_days >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  milestone_days integer not null default 0 check (milestone_days >= 0),
  streak_last_secured_on date,
  freezes smallint not null default 0 check (freezes between 0 and 10),
  freeze_earn_progress smallint not null default 0 check (freeze_earn_progress >= 0),
  league_tier public.league_tier not null default 'Bronze',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- XpLedgerEntry.
create table public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type public.xp_event_type not null,
  xp integer not null,
  everyday boolean not null default false,
  event_on date not null,
  week_key text not null check (week_key ~ '^\d{4}-W\d{2}$'),
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  workout_id uuid references public.workouts (id) on delete set null,
  label text not null default '',
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index xp_events_user_day_idx on public.xp_events (user_id, event_on desc);

-- BadgeDef. A shared catalogue, written only by the service role.
create table public.badges (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  family public.badge_family not null,
  how text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  badge_id uuid not null references public.badges (id) on delete cascade,
  count integer not null default 1 check (count >= 1),
  first_earned_at timestamptz not null default now(),
  last_earned_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, badge_id)
);

-- A weekly league group for one tier.
create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  tier public.league_tier not null,
  week_key text not null check (week_key ~ '^\d{4}-W\d{2}$'),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leagues_week_idx on public.leagues (week_key, tier);

-- LeagueMember and SundayResult.
create table public.league_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  league_id uuid not null references public.leagues (id) on delete cascade,
  weekly_xp integer not null default 0 check (weekly_xp >= 0),
  rank smallint check (rank >= 1),
  outcome public.league_outcome,
  points_won integer not null default 0 check (points_won >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (league_id, user_id)
);
create index league_members_user_idx on public.league_members (user_id);

create trigger game_state_updated_at before update on public.game_state for each row execute function public.set_updated_at();
create trigger xp_events_updated_at before update on public.xp_events for each row execute function public.set_updated_at();
create trigger badges_updated_at before update on public.badges for each row execute function public.set_updated_at();
create trigger user_badges_updated_at before update on public.user_badges for each row execute function public.set_updated_at();
create trigger leagues_updated_at before update on public.leagues for each row execute function public.set_updated_at();
create trigger league_members_updated_at before update on public.league_members for each row execute function public.set_updated_at();

alter table public.game_state enable row level security;
alter table public.xp_events enable row level security;
alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;
