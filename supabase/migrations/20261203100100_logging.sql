-- Phase A: logging. Food, water, saved foods and meals, sleep and daily 4 Cores progress.
-- Types mirror packages/core (log.ts, foods.ts, cores.ts).

create type public.meal_type as enum ('breakfast', 'lunch', 'dinner', 'snacks', 'before-training', 'after-training');
create type public.food_kind as enum ('4core', 'food');
create type public.log_source as enum ('scan', 'scan · no pts', 'manual', 'barcode', 'search', 'quick-add', 'recipe', 'queued', 'photo');

-- LogEntry. Nutrients are columns so daily totals can be summed in SQL.
create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_on date not null,
  logged_time time not null,
  meal public.meal_type not null,
  kind public.food_kind not null default 'food',
  sku text,
  name text not null,
  brand text,
  serving_label text not null,
  qty numeric(8, 2) not null default 1 check (qty > 0),
  kcal numeric(8, 1) not null default 0 check (kcal >= 0),
  protein numeric(7, 1) not null default 0 check (protein >= 0),
  carbs numeric(7, 1) not null default 0 check (carbs >= 0),
  sugar numeric(7, 1) not null default 0 check (sugar >= 0),
  fat numeric(7, 1) not null default 0 check (fat >= 0),
  sat_fat numeric(7, 1) not null default 0 check (sat_fat >= 0),
  fibre numeric(7, 1) not null default 0 check (fibre >= 0),
  sodium numeric(8, 1) not null default 0 check (sodium >= 0),
  potassium numeric(8, 1) not null default 0 check (potassium >= 0),
  caffeine numeric(7, 1) not null default 0 check (caffeine >= 0),
  creatine numeric(7, 2) not null default 0 check (creatine >= 0),
  source public.log_source not null default 'manual',
  points integer not null default 0 check (points >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index food_logs_user_day_idx on public.food_logs (user_id, logged_on);

create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_on date not null,
  logged_at timestamptz not null default now(),
  amount_ml integer not null check (amount_ml between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index water_logs_user_day_idx on public.water_logs (user_id, logged_on);

-- FoodItem. Nutrients are stored as the core Nutrients shape.
create table public.saved_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  brand text,
  barcode text,
  serving_label text not null,
  serving_grams numeric(7, 1) not null check (serving_grams > 0),
  per_100g jsonb not null,
  per_serving jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index saved_foods_user_idx on public.saved_foods (user_id);

-- SavedMeal. items holds SavedMealItem[].
create table public.saved_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  meal public.meal_type,
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index saved_meals_user_idx on public.saved_meals (user_id);

create table public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The date the user woke up.
  slept_on date not null,
  bedtime timestamptz,
  wake_time timestamptz,
  duration_min integer not null check (duration_min between 0 and 1440),
  quality smallint check (quality between 1 and 5),
  resting_hr smallint check (resting_hr between 20 and 220),
  hrv_ms smallint check (hrv_ms between 1 and 500),
  source text not null default 'manual',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, slept_on)
);

-- One row per user per day with the 4 Cores (cores.ts: energy, performance, hydration, recovery).
create table public.daily_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  energy_pct numeric(5, 1) not null default 0 check (energy_pct between 0 and 100),
  performance_pct numeric(5, 1) not null default 0 check (performance_pct between 0 and 100),
  hydration_pct numeric(5, 1) not null default 0 check (hydration_pct between 0 and 100),
  recovery_pct numeric(5, 1) not null default 0 check (recovery_pct between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);

create trigger food_logs_updated_at before update on public.food_logs for each row execute function public.set_updated_at();
create trigger water_logs_updated_at before update on public.water_logs for each row execute function public.set_updated_at();
create trigger saved_foods_updated_at before update on public.saved_foods for each row execute function public.set_updated_at();
create trigger saved_meals_updated_at before update on public.saved_meals for each row execute function public.set_updated_at();
create trigger sleep_logs_updated_at before update on public.sleep_logs for each row execute function public.set_updated_at();
create trigger daily_progress_updated_at before update on public.daily_progress for each row execute function public.set_updated_at();

alter table public.food_logs enable row level security;
alter table public.water_logs enable row level security;
alter table public.saved_foods enable row level security;
alter table public.saved_meals enable row level security;
alter table public.sleep_logs enable row level security;
alter table public.daily_progress enable row level security;
