-- Custom exercises and workout templates. Both are private to the member who made them.

-- 1. Custom exercises. In the app they have the id "custom-<id>", so logged sets keep pointing at them.
create type public.custom_exercise_kind as enum ('weight_reps', 'bodyweight', 'assisted', 'time', 'distance');

create table public.custom_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  -- MuscleZone ids from packages/core/src/exercises.ts.
  primary_muscles text[] not null check (cardinality(primary_muscles) between 1 and 4),
  secondary_muscles text[] not null default '{}' check (cardinality(secondary_muscles) <= 6),
  equipment text not null check (equipment in ('barbell', 'dumbbell', 'kettlebell', 'machine', 'cable', 'bodyweight', 'band')),
  kind public.custom_exercise_kind not null default 'weight_reps',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index custom_exercises_user_name on public.custom_exercises (user_id, lower(btrim(name)));
create trigger custom_exercises_updated_at before update on public.custom_exercises for each row execute function public.set_updated_at();

-- 2. Workout templates: a named list of exercises with sets, rep range, rest and target RPE (ExerciseTemplate[]).
create table public.workout_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  exercises jsonb not null default '[]' check (jsonb_typeof(exercises) = 'array' and jsonb_array_length(exercises) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workout_templates_user_idx on public.workout_templates (user_id, updated_at desc);
create trigger workout_templates_updated_at before update on public.workout_templates for each row execute function public.set_updated_at();

-- 3. Row level security: own rows only.
alter table public.custom_exercises enable row level security;
alter table public.workout_templates enable row level security;
revoke all on public.custom_exercises, public.workout_templates from anon;
grant select, insert, update, delete on public.custom_exercises, public.workout_templates to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['custom_exercises', 'workout_templates'] loop
    execute format('create policy "Own rows: select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;
