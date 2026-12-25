-- Strava deauthorise: when the sweep may look at a mark, a refresh mark on the tokens, the removal in one fenced
-- transaction, a budget for checks, activity reads and removals, a queue of activity events past those limits, and an
-- hourly sweep. Additive: four columns, two server-only tables, four functions and one cron job. The only change to
-- existing rows: every stored token gets the refresh mark (the new column's default).
--
-- The connections edge function marks a member's Strava connection (last_error) when a deauthorise event arrives:
-- 'deauthorise_check' (claimed, not yet answered), 'deauthorise_refused' (Strava refused once), 'deauthorise_recheck'
-- (Strava accepted; looked at once more before the mark is cleared), then 'deauthorised' (refused twice, at least ten
-- minutes apart, the second time by the sweep) while the removal runs. The rules are packages/core/src/strava-deauthorise.ts.

-- 1. From when the sweep may look at the mark. Also the claim: a run writes it (with the mark) only over the value it
--    read, so two runs never ask Strava about one connection at once. Null with a mark: due now.
alter table public.health_connections add column deauthorise_after timestamptz;

-- 1b. The refresh mark. A call of ours (a refresh, or a sign-in's code exchange) may make Strava stop accepting the
--     stored refresh token, so if its answer never reaches us (a timeout, a body we cannot read), our save of it fails,
--     or the run stops first, the stored token is dead at Strava exactly as a revoked grant's is. Before every refresh
--     the connections function sets refresh_unsure_at (if clear), refresh_attempt (this send) and refresh_sent_at
--     (when), and the sign-in return sets all three before it sends a code to Strava. The mark is unset only if every
--     such call of ours has finished with its answer acted on, so only the function clears it: on a saved pair whose
--     send was the first since the last clear, or whose latest earlier mark is at least 15 minutes old, or on a
--     refusal of the token's first send. Nothing else clears it: there is no trigger, a sign-in sets it, and every new
--     row starts with it set (the default), so code that does not know the mark (the function on main before its
--     deploy) can never leave a token unmarked. While it is set, a refusal never counts towards a removal (liveToken in
--     packages/core/src/strava-deauthorise.ts). Server only, like the rest of the table.
--
--     Adding the column with its default also marks every token stored before this migration, with no send time
--     (unknown): old code refreshed them with no mark, so one could already be a token we lost. Its next refresh
--     records a send time but cannot clear it; a working refresh at least 15 minutes after that one clears it. A
--     refusal meanwhile is unsure, never a removal.
alter table public.health_tokens add column refresh_unsure_at timestamptz default now();
alter table public.health_tokens add column refresh_attempt uuid;
alter table public.health_tokens add column refresh_sent_at timestamptz;

-- 2. The removal: the connection's Strava data, then its tokens, then the connection, in one transaction, and only
--    while that same connection is still marked 'deauthorised'. The row is locked first, so a reconnect (whose upsert
--    clears the mark) waits for this to finish or finds it already gone, and a removal never deletes rows a new
--    connection imports. Strava runs read through Health Connect (cardio external id 'hc:...') belong to that
--    connection and stay. Anything of the connection's still there afterwards (a sync of the old grant writing at the
--    same moment) undoes the whole step, so it is tried again later. Returns whether it removed anything.
create function public.strava_finish_removal(p_user uuid, p_connection uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.health_connections c
    where c.id = p_connection and c.user_id = p_user and c.provider = 'strava' and c.last_error = 'deauthorised'
    for update;
  if not found then return false; end if;
  delete from public.workouts w
    where w.user_id = p_user and w.imported_from = 'Strava'
      and not exists (select 1 from public.cardio_sessions h
        where h.workout_id = w.id and h.user_id = p_user and h.source = 'Strava' and h.external_id like 'hc:%');
  delete from public.cardio_sessions s
    where s.user_id = p_user and s.source = 'Strava' and (s.external_id is null or s.external_id not like 'hc:%');
  if exists (select 1 from public.workouts w
      where w.user_id = p_user and w.imported_from = 'Strava'
        and not exists (select 1 from public.cardio_sessions h
          where h.workout_id = w.id and h.user_id = p_user and h.source = 'Strava' and h.external_id like 'hc:%'))
    or exists (select 1 from public.cardio_sessions s
      where s.user_id = p_user and s.source = 'Strava' and (s.external_id is null or s.external_id not like 'hc:%')) then
    raise exception 'Strava data still held after the delete';
  end if;
  delete from public.health_tokens t where t.user_id = p_user and t.provider = 'strava';
  delete from public.health_connections c where c.id = p_connection;
  return true;
end;
$$;
revoke all on function public.strava_finish_removal(uuid, uuid) from public, anon, authenticated;
grant execute on function public.strava_finish_removal(uuid, uuid) to service_role;

-- 3. The budget: checks with Strava, and activity reads (live events and the sweep's catch-up), an hour, a day and per
--    member (so forged events cannot use up the app's Strava rate limit), and confirmed removals an hour (the brake:
--    past the limit, every removal is held for p_hold_seconds, marks kept, so a Strava incident refusing everyone
--    cannot empty the database). Server only: no policies and no grants to members. Holds a pool name ('live', or a
--    test run's), a kind, a time and, for activity reads, the connection's id; rows go after 2 days, or with the
--    connection.
create table public.strava_deauthorise_budget (
  id bigint generated always as identity primary key,
  pool text not null check (length(pool) between 1 and 80),
  kind text not null check (kind in ('check_webhook', 'check_sweep', 'activity_event', 'activity_catchup', 'removal', 'brake')),
  connection_id uuid references public.health_connections (id) on delete cascade,
  at timestamptz not null default now()
);
create index strava_deauthorise_budget_recent on public.strava_deauthorise_budget (pool, kind, at);
create index strava_deauthorise_budget_connection on public.strava_deauthorise_budget (connection_id, kind, at) where connection_id is not null;
alter table public.strava_deauthorise_budget enable row level security;
revoke all on public.strava_deauthorise_budget from public, anon, authenticated;

-- Takes one from the pool's allowance: p_limit an hour, and if given p_day_limit in any 24 hours and
-- p_connection_limit an hour for one connection. 'yes' (taken), 'capped' (none left), 'capped_member' (none left for
-- this connection), 'braked' (the brake is holding removals) or 'tripped' (this removal was one too many: the brake
-- now holds). One caller at a time per pool.
create function public.strava_deauthorise_allow(p_pool text, p_kind text, p_limit integer, p_hold_seconds integer default 0,
  p_day_limit integer default null, p_connection uuid default null, p_connection_limit integer default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  used integer;
begin
  if p_kind not in ('check_webhook', 'check_sweep', 'activity_event', 'activity_catchup', 'removal') then raise exception 'Unknown kind'; end if;
  perform pg_advisory_xact_lock(hashtextextended('strava_deauthorise:' || p_pool, 0));
  delete from public.strava_deauthorise_budget b where b.at < now() - interval '2 days';
  if p_kind = 'removal' and exists (select 1 from public.strava_deauthorise_budget b
      where b.pool = p_pool and b.kind = 'brake' and b.at > now() - make_interval(secs => p_hold_seconds)) then
    return 'braked';
  end if;
  if p_connection is not null and p_connection_limit is not null then
    select count(*) into used from public.strava_deauthorise_budget b
      where b.connection_id = p_connection and b.pool = p_pool and b.kind = p_kind and b.at > now() - interval '1 hour';
    if used >= p_connection_limit then return 'capped_member'; end if;
  end if;
  select count(*) into used from public.strava_deauthorise_budget b
    where b.pool = p_pool and b.kind = p_kind and b.at > now() - interval '1 hour';
  if used >= p_limit then
    if p_kind = 'removal' then
      insert into public.strava_deauthorise_budget (pool, kind) values (p_pool, 'brake');
      return 'tripped';
    end if;
    return 'capped';
  end if;
  if p_day_limit is not null then
    select count(*) into used from public.strava_deauthorise_budget b
      where b.pool = p_pool and b.kind = p_kind and b.at > now() - interval '1 day';
    if used >= p_day_limit then return 'capped'; end if;
  end if;
  insert into public.strava_deauthorise_budget (pool, kind, connection_id) values (p_pool, p_kind, p_connection);
  return 'yes';
end;
$$;
revoke all on function public.strava_deauthorise_allow(text, text, integer, integer, integer, uuid, integer) from public, anon, authenticated;
grant execute on function public.strava_deauthorise_allow(text, text, integer, integer, integer, uuid, integer) to service_role;

-- 3b. Activity events that read nothing because a limit was reached, kept to be read later by the hourly sweep (or
--     taken off by the member's own sync when it brings the activity in). One row per activity, so repeats of one id
--     take no more room; strava_queue_missed below keeps at most p_limit (30) for a member. Server only: no policies,
--     no grants to members. Holds only Strava's activity id, the connection's id, a time and a count of tries; goes
--     with the connection.
create table public.strava_missed_activities (
  connection_id uuid not null references public.health_connections (id) on delete cascade,
  activity_id text not null check (activity_id ~ '^[0-9]{1,20}$'),
  at timestamptz not null default now(),
  tries smallint not null default 0,
  primary key (connection_id, activity_id)
);
create index strava_missed_activities_at on public.strava_missed_activities (at);
alter table public.strava_missed_activities enable row level security;
revoke all on public.strava_missed_activities from public, anon, authenticated;

-- Queues one activity for a connection, unless it already holds p_limit. One caller at a time per connection, so
-- events at once can never pass the limit. Returns whether the activity is on the queue (a repeat already is).
create function public.strava_queue_missed(p_connection uuid, p_activity text, p_limit integer)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('strava_missed:' || p_connection::text, 0));
  if exists (select 1 from public.strava_missed_activities m where m.connection_id = p_connection and m.activity_id = p_activity) then
    return true;
  end if;
  if (select count(*) from public.strava_missed_activities m where m.connection_id = p_connection) >= p_limit then
    return false;
  end if;
  insert into public.strava_missed_activities (connection_id, activity_id) values (p_connection, p_activity);
  return true;
end;
$$;
revoke all on function public.strava_queue_missed(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.strava_queue_missed(uuid, text, integer) to service_role;

-- 4. Every hour, pg_cron asks the connections function to sweep marked Strava connections, but only when one is due
--    (deauthorise_after passed, or none). The address and the shared secret are in Vault, put there by
--    `bun run strava:cron` (never in git). Until then this does nothing.
create extension if not exists pg_net with schema extensions;

create function private.strava_sweep_tick() returns void
language plpgsql security definer set search_path = '' as $$
declare
  target text;
  secret text;
begin
  select decrypted_secret into target from vault.decrypted_secrets where name = 'strava_sweep_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'strava_sweep_secret';
  if target is null or secret is null then return; end if;
  if not exists (select 1 from public.health_connections c
    where c.provider = 'strava'
      and c.last_error in ('deauthorised', 'deauthorise_check', 'deauthorise_refused', 'deauthorise_recheck')
      and (c.deauthorise_after is null or c.deauthorise_after <= now()))
    and not exists (select 1 from public.strava_missed_activities m
      join public.health_connections c on c.id = m.connection_id
      where c.status = 'connected') then
    return;
  end if;
  perform net.http_post(url := target, body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sweep-secret', secret), timeout_milliseconds := 120000);
end;
$$;
revoke all on function private.strava_sweep_tick() from public, anon, authenticated;

select cron.schedule('strava-sweep', '23 * * * *', $$select private.strava_sweep_tick()$$);
