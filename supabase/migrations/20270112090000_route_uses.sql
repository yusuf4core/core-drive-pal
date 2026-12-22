-- Route suggestions (G5): a use counter for the routes edge function, so one member cannot run up the map provider.
--
-- route_uses holds only who asked and when: no start point, no box, no route, nothing about where anyone is. The
-- routes function writes it through claim_route_use, which counts and inserts under one lock (as claim_ai_use does),
-- and clears the member's rows from earlier days as it goes. pg_cron also runs prune_route_uses at 5 past every hour,
-- which deletes every row from an earlier UK day, so no use is kept past about an hour after the UK midnight that
-- ends its day. Members can read their own rows and nothing more. The limits are in packages/core/src/route-suggest.ts (ROUTE_DAILY_CAP,
-- ROUTE_USES_PER_MINUTE). Kept apart from ai_uses so routes never use up the AI coach's 10 a day.

create table public.route_uses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  used_on date not null,
  created_at timestamptz not null default now()
);
create index route_uses_user_day_idx on public.route_uses (user_id, used_on);
create index route_uses_user_created_idx on public.route_uses (user_id, created_at desc);

alter table public.route_uses enable row level security;
revoke all on public.route_uses from anon, authenticated;
grant select on public.route_uses to authenticated;
grant all on public.route_uses to service_role;
create policy "Own: select" on public.route_uses for select to authenticated using (user_id = (select auth.uid()));

-- Takes one use if the member has one: fewer than p_cap today (UK date) and fewer than p_per_minute in the last minute.
-- Returns { ok, id, used } or { ok: false, reason: 'cap' | 'slow', used }. Only the routes function may call it.
create function public.claim_route_use(p_user uuid, p_cap integer, p_per_minute integer)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Europe/London')::date;
  used integer;
  recent integer;
  new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('route_uses:' || p_user::text, 0));
  delete from public.route_uses where user_id = p_user and used_on < today;
  select count(*) into used from public.route_uses where user_id = p_user and used_on = today;
  if used >= p_cap then
    return jsonb_build_object('ok', false, 'reason', 'cap', 'used', used);
  end if;
  select count(*) into recent from public.route_uses where user_id = p_user and created_at > now() - interval '1 minute';
  if recent >= p_per_minute then
    return jsonb_build_object('ok', false, 'reason', 'slow', 'used', used);
  end if;
  insert into public.route_uses (user_id, used_on) values (p_user, today) returning id into new_id;
  return jsonb_build_object('ok', true, 'id', new_id, 'used', used + 1);
end;
$$;
revoke all on function public.claim_route_use(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_route_use(uuid, integer, integer) to service_role;

-- Deletes every use from an earlier UK day, for everyone. Hourly through pg_cron; only service_role may call it.
create function public.prune_route_uses() returns integer
language sql security definer set search_path = '' as $$
  with gone as (
    delete from public.route_uses where used_on < (now() at time zone 'Europe/London')::date returning 1
  )
  select count(*)::integer from gone;
$$;
revoke all on function public.prune_route_uses() from public, anon, authenticated;
grant execute on function public.prune_route_uses() to service_role;
select cron.schedule('route-uses-prune', '5 * * * *', $$select public.prune_route_uses()$$);
