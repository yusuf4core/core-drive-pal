-- Phase A: training. Plans, sessions, exercises, workouts, sets, cardio, PRs and session feedback.
-- Types mirror packages/core (programmes.ts, training-plan.ts, tracking.ts, exercise-progress.ts, session-feedback.ts).

create type public.plan_source as enum ('generated', 'edited', 'custom');
create type public.plan_split as enum ('auto', 'full-body', 'upper-lower', 'ppl', 'ppl2', 'arnold', 'bro', 'hybrid');
create type public.session_load as enum ('low', 'moderate', 'high');
create type public.set_type as enum ('working', 'warmup');
create type public.cardio_tracking_type as enum ('cardio', 'intervals', 'time');
create type public.cardio_source as enum ('Apple Health', 'Manual');
create type public.progress_metric as enum ('weight', 'oneRm', 'setVolume', 'totalVolume', 'reps');
create type public.session_feeling as enum ('easy', 'right', 'hard');

-- Programme / TailoredPlan. A new version is a new row; only one plan per user is active.
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source public.plan_source not null,
  version integer not null default 1 check (version >= 1),
  is_active boolean not null default false,
  -- The core programme id, such as tailored-upper-lower.
  programme_id text not null,
  name text not null,
  goal public.goal_type not null,
  split public.plan_split,
  days_per_week smallint not null check (days_per_week between 1 and 7),
  deload_every smallint not null default 6 check (deload_every between 2 and 12),
  summary text not null default '',
  -- PlanPreferences, muscleSets, targetBand, issues and the rest of TailoredPlan.
  preferences jsonb,
  details jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index plans_one_active_per_user on public.plans (user_id) where is_active;
create index plans_user_idx on public.plans (user_id, created_at desc);

-- ProgrammeDay.
create table public.plan_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid not null references public.plans (id) on delete cascade,
  position smallint not null check (position >= 0),
  day_id text not null,
  day_label text not null,
  title text not null,
  est_minutes smallint not null default 0 check (est_minutes >= 0),
  load public.session_load not null default 'moderate',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, position)
);
create index plan_sessions_user_idx on public.plan_sessions (user_id);

-- ExerciseTemplate.
create table public.plan_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null references public.plan_sessions (id) on delete cascade,
  position smallint not null check (position >= 0),
  exercise_id text not null,
  name text not null,
  sets smallint not null check (sets between 1 and 10),
  reps text not null,
  target_rpe numeric(3, 1) not null check (target_rpe between 1 and 10),
  rest_sec smallint not null check (rest_sec between 0 and 600),
  is_lower boolean not null default false,
  alternatives text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, position)
);
create index plan_exercises_user_idx on public.plan_exercises (user_id);

-- WorkoutEntry.
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid references public.plans (id) on delete set null,
  plan_session_id uuid references public.plan_sessions (id) on delete set null,
  programme_id text not null,
  day_id text not null,
  title text not null,
  performed_on date not null,
  started_at timestamptz,
  week smallint not null default 1 check (week >= 1),
  duration_min smallint not null default 0 check (duration_min >= 0),
  volume_kg numeric(10, 1) not null default 0 check (volume_kg >= 0),
  prs text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workouts_user_day_idx on public.workouts (user_id, performed_on desc);

-- LoggedExercise and LoggedSet, flattened: one row per set.
create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workout_id uuid not null references public.workouts (id) on delete cascade,
  exercise_position smallint not null check (exercise_position >= 0),
  set_position smallint not null check (set_position >= 0),
  exercise_id text not null,
  exercise_name text not null,
  is_lower boolean not null default false,
  weight_kg numeric(6, 2) not null default 0 check (weight_kg >= -200),
  reps smallint not null default 0 check (reps between 0 and 200),
  rpe numeric(3, 1) check (rpe between 1 and 10),
  done boolean not null default true,
  set_type public.set_type not null default 'working',
  rest_sec smallint check (rest_sec between 0 and 900),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workout_id, exercise_position, set_position)
);
create index workout_sets_user_exercise_idx on public.workout_sets (user_id, exercise_id);

-- CardioSummary. Standalone, or attached to a workout.
create table public.cardio_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workout_id uuid references public.workouts (id) on delete cascade,
  activity text not null default 'run',
  performed_on date not null,
  tracking_type public.cardio_tracking_type not null,
  distance_km numeric(7, 2) not null default 0 check (distance_km >= 0),
  duration_sec integer not null check (duration_sec >= 0),
  avg_pace_sec_km integer not null default 0 check (avg_pace_sec_km >= 0),
  avg_hr smallint not null default 0 check (avg_hr >= 0),
  max_hr smallint not null default 0 check (max_hr >= 0),
  heart_rate_zones integer[] not null default '{}',
  steps integer not null default 0 check (steps >= 0),
  calories integer not null default 0 check (calories >= 0),
  -- CardioSplit[] and [lat, lng][].
  splits jsonb not null default '[]'::jsonb,
  route jsonb not null default '[]'::jsonb,
  source public.cardio_source not null default 'Manual',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cardio_sessions_user_day_idx on public.cardio_sessions (user_id, performed_on desc);

create table public.personal_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_id text not null,
  metric public.progress_metric not null,
  value numeric(10, 2) not null check (value >= 0),
  reps smallint,
  workout_id uuid references public.workouts (id) on delete set null,
  achieved_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index personal_records_user_exercise_idx on public.personal_records (user_id, exercise_id, metric);

-- SessionFeedback.
create table public.session_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workout_id uuid references public.workouts (id) on delete cascade,
  day_id text not null,
  feedback_on date not null,
  feeling public.session_feeling not null,
  pain_exercise_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index session_feedback_user_idx on public.session_feedback (user_id, feedback_on desc);

create trigger plans_updated_at before update on public.plans for each row execute function public.set_updated_at();
create trigger plan_sessions_updated_at before update on public.plan_sessions for each row execute function public.set_updated_at();
create trigger plan_exercises_updated_at before update on public.plan_exercises for each row execute function public.set_updated_at();
create trigger workouts_updated_at before update on public.workouts for each row execute function public.set_updated_at();
create trigger workout_sets_updated_at before update on public.workout_sets for each row execute function public.set_updated_at();
create trigger cardio_sessions_updated_at before update on public.cardio_sessions for each row execute function public.set_updated_at();
create trigger personal_records_updated_at before update on public.personal_records for each row execute function public.set_updated_at();
create trigger session_feedback_updated_at before update on public.session_feedback for each row execute function public.set_updated_at();

alter table public.plans enable row level security;
alter table public.plan_sessions enable row level security;
alter table public.plan_exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;
alter table public.cardio_sessions enable row level security;
alter table public.personal_records enable row level security;
alter table public.session_feedback enable row level security;
