-- Body metrics and adaptive plans (packages/core/src/body-metrics.ts, nutrition-checkin.ts, adaptive-training.ts).
-- Additive, except that the total of calorie changes may now reach 1,500 either way (weekly check-ins move up to
-- 150 kcal at a time, and a member may follow them for months).
--
-- Weight stays in weigh_ins (one a day). Body fat %, skeletal muscle % and waist go in body_measurements, one a day.
-- A reading entered by hand wins over one read from Google Health or Health Connect on the same day (the connections
-- function never overwrites a manual one). Under 18s: no body fat % or waist, checked here as in core.

-- ---------------------------------------------------------------- Where a reading came from

alter table public.weigh_ins add column source text not null default 'manual'
  check (source in ('manual', 'google_health', 'health_connect', 'apple_health'));

-- ---------------------------------------------------------------- Body fat %, skeletal muscle %, waist

create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  measured_on date not null,
  body_fat_pct numeric(4, 1) check (body_fat_pct between 3 and 60),
  muscle_pct numeric(4, 1) check (muscle_pct between 10 and 70),
  waist_cm numeric(4, 1) check (waist_cm between 40 and 200),
  source text not null default 'manual' check (source in ('manual', 'google_health', 'health_connect', 'apple_health')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint body_measurements_one_a_day unique (user_id, measured_on),
  constraint body_measurements_something check (coalesce(body_fat_pct, muscle_pct, waist_cm) is not null)
);

alter table public.body_measurements enable row level security;
revoke all on public.body_measurements from anon;
grant select, insert, update, delete on public.body_measurements to authenticated;
grant all on public.body_measurements to service_role;

-- ---------------------------------------------------------------- Weekly check-ins and big plan changes

-- One answer a week for each kind: the nutrition check-in (Apply or Keep) and suggested big training changes such as
-- fewer days (Apply or Not now). Applying a calorie change also adds a calorie_adjustments row.
create table public.plan_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('nutrition', 'fewer-days')),
  -- Monday of the week answered.
  week_of date not null check (extract(isodow from week_of) = 1),
  decision text not null check (decision in ('applied', 'kept')),
  change_kcal smallint check (change_kcal between -150 and 150),
  estimate_kcal smallint check (estimate_kcal between 1000 and 6000),
  -- Why, as the member was told.
  reason text not null check (char_length(reason) between 1 and 400),
  created_at timestamptz not null default now(),
  constraint plan_checkins_one_a_week unique (user_id, kind, week_of)
);

alter table public.plan_checkins enable row level security;
revoke all on public.plan_checkins from anon;
grant select, insert, update, delete on public.plan_checkins to authenticated;
grant all on public.plan_checkins to service_role;

do $$
declare
  t text;
begin
  foreach t in array array['body_measurements', 'plan_checkins'] loop
    execute format('create policy "Own rows: select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------- Under 18s: no body fat % or waist

create or replace function public.body_measurements_youth() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.body_fat_pct is not null or new.waist_cm is not null) and exists (
    select 1 from public.profiles p where p.id = new.user_id and (p.date_of_birth is null or p.date_of_birth > current_date - interval '18 years')
  ) then
    raise exception 'Body fat and waist are not tracked under 18.' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.body_measurements_youth() from public, anon, authenticated;
create trigger body_measurements_youth before insert or update on public.body_measurements for each row execute function public.body_measurements_youth();

-- ---------------------------------------------------------------- The profile: latest body fat, target, display

-- The latest body fat %, kept by a trigger, so targets (and game-sync from scoring version 7) read one row.
alter table public.profiles add column body_fat_pct numeric(4, 1) check (body_fat_pct between 3 and 60);
-- An optional target weight and date. Very low targets are refused in core (checkTarget); the range is checked here.
alter table public.profiles add column target_weight_kg numeric(5, 1) check (target_weight_kg between 30 and 300);
alter table public.profiles add column target_date date;

create or replace function public.body_measurements_set_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := coalesce(new.user_id, old.user_id);
begin
  update public.profiles set body_fat_pct = (
    select m.body_fat_pct from public.body_measurements m
    where m.user_id = v_user and m.body_fat_pct is not null
    order by m.measured_on desc, (m.source = 'manual') desc limit 1
  ) where id = v_user;
  return null;
end;
$$;
revoke all on function public.body_measurements_set_profile() from public, anon, authenticated;
create trigger body_measurements_set_profile after insert or update or delete on public.body_measurements for each row execute function public.body_measurements_set_profile();

-- Show body metrics on Today and Profile. Hidden, they stay in Body metrics only.
alter table public.settings
  add column if not exists body_on_today boolean not null default true,
  add column if not exists body_on_profile boolean not null default true;

-- ---------------------------------------------------------------- Calorie changes may total 1,500 either way

alter table public.profiles drop constraint if exists profiles_kcal_adjust_check;
alter table public.profiles add constraint profiles_kcal_adjust_check check (kcal_adjust between -1500 and 1500);

create or replace function public.sum_calorie_adjustments() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := coalesce(new.user_id, old.user_id);
begin
  update public.profiles set kcal_adjust = greatest(-1500, least(1500, (select coalesce(sum(kcal), 0) from public.calorie_adjustments where user_id = v_user))) where id = v_user;
  return null;
end;
$$;
revoke all on function public.sum_calorie_adjustments() from public, anon, authenticated;
