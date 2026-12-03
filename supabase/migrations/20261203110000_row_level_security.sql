-- Row level security for Phase A. Users read and write only their own rows.

-- 1. Grants. The anon role gets nothing; signed-in users get table access that the policies narrow.
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
-- Shared catalogues: read only.
revoke insert, update, delete on public.badges, public.leagues from authenticated;

-- 2. Own-row policies on every user table.
do $$
declare
  t text;
begin
  foreach t in array array[
    'settings', 'notification_settings', 'consents', 'devices',
    'food_logs', 'water_logs', 'saved_foods', 'saved_meals', 'sleep_logs', 'daily_progress',
    'plans', 'plan_sessions', 'plan_exercises', 'workouts', 'workout_sets', 'cardio_sessions',
    'personal_records', 'session_feedback',
    'game_state', 'xp_events', 'user_badges', 'league_members',
    'feedback', 'error_logs'
  ] loop
    execute format('create policy "Own rows: select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;

create policy "Own profile: select" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Own profile: insert" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "Own profile: update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Own profile: delete" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

create policy "Catalogue: read" on public.badges for select to authenticated using (true);
create policy "Catalogue: read" on public.leagues for select to authenticated using (true);

-- 3. A child row always belongs to the owner of its parent, so no one can attach rows to another user's plan or workout.
alter table public.plans add constraint plans_id_user_key unique (id, user_id);
alter table public.plan_sessions add constraint plan_sessions_id_user_key unique (id, user_id);
alter table public.workouts add constraint workouts_id_user_key unique (id, user_id);

alter table public.plan_sessions drop constraint plan_sessions_plan_id_fkey,
  add constraint plan_sessions_plan_owner_fkey foreign key (plan_id, user_id) references public.plans (id, user_id) on delete cascade;
alter table public.plan_exercises drop constraint plan_exercises_session_id_fkey,
  add constraint plan_exercises_session_owner_fkey foreign key (session_id, user_id) references public.plan_sessions (id, user_id) on delete cascade;
alter table public.workouts drop constraint workouts_plan_id_fkey,
  add constraint workouts_plan_owner_fkey foreign key (plan_id, user_id) references public.plans (id, user_id) on delete set null (plan_id);
alter table public.workouts drop constraint workouts_plan_session_id_fkey,
  add constraint workouts_plan_session_owner_fkey foreign key (plan_session_id, user_id) references public.plan_sessions (id, user_id) on delete set null (plan_session_id);
alter table public.workout_sets drop constraint workout_sets_workout_id_fkey,
  add constraint workout_sets_workout_owner_fkey foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade;
alter table public.cardio_sessions drop constraint cardio_sessions_workout_id_fkey,
  add constraint cardio_sessions_workout_owner_fkey foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade;
alter table public.personal_records drop constraint personal_records_workout_id_fkey,
  add constraint personal_records_workout_owner_fkey foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete set null (workout_id);
alter table public.session_feedback drop constraint session_feedback_workout_id_fkey,
  add constraint session_feedback_workout_owner_fkey foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade;
alter table public.xp_events drop constraint xp_events_workout_id_fkey,
  add constraint xp_events_workout_owner_fkey foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete set null (workout_id);

-- 4. 16 and over only. The check blocks any under-16 date of birth; the trigger gives a clear message and sets the age band.
alter table public.profiles add constraint profiles_minimum_age check (date_of_birth <= current_date - interval '16 years' and date_of_birth >= date '1900-01-01');

create or replace function public.profiles_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.date_of_birth is null then
    raise exception 'A date of birth is required to use 4Core.' using errcode = 'check_violation';
  end if;
  if new.date_of_birth > current_date - interval '16 years' then
    raise exception 'You must be 16 or over to use 4Core.' using errcode = 'check_violation';
  end if;
  new.age_band := case when new.date_of_birth > current_date - interval '18 years' then '16-17' else '18+' end::public.age_band;

  if tg_op = 'UPDATE' and new.username is distinct from old.username then
    new.username_changed_at := now();
  end if;

  -- Avatars are approved by moderation, never by the user. A new avatar waits for review.
  if coalesce(auth.role(), '') <> 'service_role' then
    if tg_op = 'INSERT' or new.avatar_path is distinct from old.avatar_path then
      new.avatar_status := case when new.avatar_path is null then 'none' else 'pending' end::public.avatar_status;
    elsif new.avatar_status is distinct from old.avatar_status then
      new.avatar_status := old.avatar_status;
    end if;
  end if;
  return new;
end;
$$;
create trigger profiles_before_write before insert or update on public.profiles
  for each row execute function public.profiles_before_write();

-- 5. Sign-up creates the profile and default rows. Missing or under-16 dates of birth fail the sign-up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, first_name, date_of_birth, age_band)
  values (new.id, coalesce(meta ->> 'first_name', ''), (meta ->> 'date_of_birth')::date, '18+');
  insert into public.settings (user_id) values (new.id);
  insert into public.notification_settings (user_id, offers) values (new.id, coalesce((meta ->> 'marketing_consent')::boolean, false));
  insert into public.game_state (user_id) values (new.id);
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6. Public profile card for later friend features. Security definer (the view runs as its owner), so it can show
-- these few columns of any profile while the tables stay own-rows-only. Avatars show only once approved.
create view public.public_profiles with (security_invoker = false) as
select
  p.id,
  p.first_name,
  p.username,
  case when p.avatar_status = 'approved' then p.avatar_path end as avatar_path,
  coalesce(g.level, 1) as level,
  coalesce(g.streak_days, 0) as streak
from public.profiles p
left join public.game_state g on g.user_id = p.id;
revoke all on public.public_profiles from public, anon, authenticated;
grant select on public.public_profiles to authenticated;

-- 7. Avatar files: a private bucket, one folder per user named after their id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Avatars: own folder select" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Avatars: own folder insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Avatars: own folder update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Avatars: own folder delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
