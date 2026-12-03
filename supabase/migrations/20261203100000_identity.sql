-- Phase A: identity. Profiles, settings, notification settings, consents and devices.
-- Types mirror packages/core (goals.ts, onboarding.ts, training-plan.ts, game.ts) and the app's NotifPrefs.

create extension if not exists pgcrypto with schema extensions;

-- Shared trigger: keep updated_at current on every update.
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create type public.sex as enum ('male', 'female');
create type public.goal_type as enum ('build', 'lean', 'perform', 'maintain');
create type public.experience_level as enum ('beginner', 'intermediate', 'advanced');
create type public.equipment_access as enum ('gym', 'dumbbells', 'bodyweight');
create type public.activity_level as enum ('sedentary', 'light', 'moderate', 'active', 'athlete');
create type public.diet_type as enum ('omnivore', 'pescatarian', 'vegetarian', 'vegan', 'halal');
create type public.age_band as enum ('16-17', '18+');
create type public.unit_system as enum ('metric', 'imperial');
create type public.avatar_status as enum ('none', 'pending', 'approved', 'rejected');
create type public.profile_visibility as enum ('public', 'friends', 'private');
create type public.training_time_slot as enum ('morning', 'after-work', 'evening');
create type public.consent_kind as enum ('terms', 'privacy', 'health_data', 'marketing');
create type public.device_platform as enum ('ios', 'android', 'web');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null default '' check (char_length(first_name) <= 50),
  username text check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  username_changed_at timestamptz,
  avatar_path text,
  avatar_status public.avatar_status not null default 'none',
  bio text check (char_length(bio) <= 150),
  date_of_birth date not null,
  age_band public.age_band not null,
  sex public.sex,
  height_cm numeric(5, 1) check (height_cm between 100 and 250),
  weight_kg numeric(5, 1) check (weight_kg between 30 and 300),
  activity public.activity_level,
  diet public.diet_type,
  goal public.goal_type,
  experience public.experience_level,
  training_days smallint check (training_days between 2 and 6),
  equipment public.equipment_access,
  units public.unit_system not null default 'metric',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Usernames are unique whatever the case: "Jake" and "jake" cannot both exist.
create unique index profiles_username_lower_key on public.profiles (lower(username));

create table public.settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  timezone text not null default 'Europe/London',
  training_time_slot public.training_time_slot,
  -- PrivacySettings in packages/core/src/game.ts.
  visibility public.profile_visibility not null default 'friends',
  leagues boolean not null default true,
  share_workouts boolean not null default true,
  share_prs boolean not null default true,
  share_streak boolean not null default true,
  share_level boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notification_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  -- NotifPrefs and QuietHours in the app.
  morning_digest boolean not null default true,
  morning_digest_time time not null default '08:00',
  session_reminders boolean not null default true,
  streak_at_risk boolean not null default true,
  squad_activity boolean not null default true,
  fuel boolean not null default true,
  training boolean not null default true,
  rewards boolean not null default true,
  offers boolean not null default false,
  weekly_checkin boolean not null default true,
  coach boolean not null default true,
  social boolean not null default true,
  quiet_hours_enabled boolean not null default true,
  quiet_hours_start time not null default '22:00',
  quiet_hours_end time not null default '07:00',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per decision, so the history of consent is kept.
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind public.consent_kind not null,
  granted boolean not null,
  policy_version text not null default '1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index consents_user_kind_idx on public.consents (user_id, kind, created_at desc);

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  push_token text not null unique,
  platform public.device_platform not null,
  app_version text,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index devices_user_idx on public.devices (user_id);

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger settings_updated_at before update on public.settings for each row execute function public.set_updated_at();
create trigger notification_settings_updated_at before update on public.notification_settings for each row execute function public.set_updated_at();
create trigger consents_updated_at before update on public.consents for each row execute function public.set_updated_at();
create trigger devices_updated_at before update on public.devices for each row execute function public.set_updated_at();

-- Locked until the policies migration grants access.
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.notification_settings enable row level security;
alter table public.consents enable row level security;
alter table public.devices enable row level security;
