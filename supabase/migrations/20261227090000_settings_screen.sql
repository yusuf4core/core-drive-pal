-- Settings screen. Additive only: new columns with defaults, one new table, one new private bucket.
--
-- 1. App preferences on the account, so they follow the member to a new phone. The phone keeps a copy and applies it
--    at once. units is null until the member picks: the phone then uses its region's defaults.
alter table public.settings
  add column if not exists theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  add column if not exists units jsonb,
  add column if not exists haptics boolean not null default true,
  add column if not exists reduce_animations boolean not null default false,
  add column if not exists shake_to_report boolean not null default true,
  add column if not exists rest_compound_sec integer not null default 150 check (rest_compound_sec between 15 and 600),
  add column if not exists rest_isolation_sec integer not null default 75 check (rest_isolation_sec between 15 and 600),
  add column if not exists auto_start_rest boolean not null default true,
  add column if not exists warmup_sets boolean not null default true,
  add column if not exists bar_weight numeric(5, 2) check (bar_weight is null or bar_weight between 0 and 100);

-- 2. One switch per notification type. Workout reminders, water, streak at risk and news and offers already have
--    columns (session_reminders, fuel, streak_at_risk, offers). Delivery comes with push notifications.
alter table public.notification_settings
  add column if not exists squad_messages boolean not null default true,
  add column if not exists likes_comments boolean not null default true,
  add column if not exists friend_requests boolean not null default true,
  add column if not exists league_results boolean not null default true,
  add column if not exists challenges boolean not null default true;

-- 3. Bug reports and feedback from Help. Members add their own and see only their own. The bug-report edge function
--    emails a summary to support and marks it sent.
create table if not exists public.bug_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('bug', 'idea')),
  body text not null check (char_length(body) between 1 and 4000),
  screenshot_path text check (screenshot_path is null or screenshot_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  app_version text check (char_length(app_version) <= 40),
  build text check (char_length(build) <= 40),
  device text check (char_length(device) <= 80),
  os text check (char_length(os) <= 40),
  screen text check (char_length(screen) <= 200),
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists bug_reports_user_created on public.bug_reports (user_id, created_at desc);
alter table public.bug_reports enable row level security;
create policy "bug_reports_insert_own" on public.bug_reports for insert to authenticated
  with check (user_id = (select auth.uid()) and emailed_at is null);
create policy "bug_reports_select_own" on public.bug_reports for select to authenticated
  using (user_id = (select auth.uid()));

-- Rate limit: 5 reports an hour and 20 a day for each member.
create or replace function public.bug_reports_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.bug_reports where user_id = new.user_id and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.bug_reports where user_id = new.user_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'You’ve sent a lot of reports. Try again later.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger bug_reports_rate_limit before insert on public.bug_reports
  for each row execute function public.bug_reports_rate_limit();

-- Screenshots, private: the member's own folder, read only by them and the team (service role).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bug-screenshots', 'bug-screenshots', false, 4194304, array['image/jpeg'])
on conflict (id) do nothing;
create policy "bug_screenshots_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'bug-screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bug_screenshots_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'bug-screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- A bio is checked like a post before friends can read it; one that is held goes to the moderation queue.
alter table public.held_items drop constraint held_items_kind_check;
alter table public.held_items add constraint held_items_kind_check check (kind in ('message', 'post', 'comment', 'group', 'photo', 'profile'));

-- A bio is saved only by the squad edge function, after its checks. A member's own write keeps the old one.
create function public.profiles_bio_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and new.bio is distinct from old.bio then
    new.bio := old.bio;
  end if;
  return new;
end;
$$;
create trigger profiles_bio_guard before update on public.profiles
  for each row execute function public.profiles_bio_guard();

-- Nutrition: hide calorie and macro figures, and water reminders (delivered once push arrives).
alter table public.settings
  add column if not exists hide_numbers boolean not null default false,
  add column if not exists water_reminders boolean not null default false,
  add column if not exists water_every_hours smallint not null default 2 check (water_every_hours between 1 and 4);
