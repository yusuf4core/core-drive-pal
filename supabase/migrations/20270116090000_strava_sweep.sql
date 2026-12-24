-- Strava deauthorise: when the sweep may look at a mark, a refresh mark on the tokens, the removal in one fenced
-- transaction, a budget for checks, activity reads and removals, and an hourly sweep. Additive: three columns, one
-- server-only table, one trigger, four functions and one cron job, and existing Strava tokens marked as unsure once.
--
-- The connections edge function marks a member's Strava connection (last_error) when a deauthorise event arrives:
-- 'deauthorise_check' (claimed, not yet answered), 'deauthorise_refused' (Strava refused once), 'deauthorise_recheck'
-- (Strava accepted; looked at once more before the mark is cleared), then 'deauthorised' (refused twice, at least ten
-- minutes apart, the second time by the sweep) while the removal runs. The rules are packages/core/src/strava-deauthorise.ts.

-- 1. From when the sweep may look at the mark. Also the claim: a run writes it (with the mark) only over the value it
--    read, so two runs never ask Strava about one connection at once. Null with a mark: due now.
alter table public.health_connections add column deauthorise_after timestamptz;

-- 1b. The refresh mark. Strava invalidates a refresh token once it has handed out a new one, so if that answer never
--     reaches us (a timeout, a body we cannot read), our save of it fails, or the run stops first, the stored token is
--     dead at Strava exactly as a revoked grant's is. Before every refresh the connections function sets
--     refresh_unsure_at (if clear) and refresh_attempt (this send), and only a saved new pair, a sign-in, or a refusal of
--     the token's first send clears them. While it is set, a refusal never counts towards a removal (liveToken in
--     packages/core/src/strava-deauthorise.ts). Server only, like the rest of the table.
alter table public.health_tokens add column refresh_unsure_at timestamptz;
alter table public.health_tokens add column refresh_attempt uuid;

-- Any write that changes the refresh token (a saved refresh, a sign-in) clears the mark: it belonged to the old token.
create function private.health_tokens_refresh_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.refresh_token is distinct from old.refresh_token then
    new.refresh_unsure_at := null;
    new.refresh_attempt := null;
  end if;
  return new;
end;
$$;
revoke all on function private.health_tokens_refresh_changed() from public, anon, authenticated;
create trigger health_tokens_refresh_changed before update on public.health_tokens
  for each row execute function private.health_tokens_refresh_changed();

-- Strava tokens stored before this migration were refreshed with no mark, so one of them could already be a token we
-- lost. Each is marked once: its next refresh either works (and clears it) or is refused as unsure, never a removal.
update public.health_tokens set refresh_unsure_at = now() where provider = 'strava';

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

-- 3. The budget: checks with Strava and activity events' reads an hour (so forged events cannot use up the app's
--    Strava rate limit), and
--    confirmed removals an hour (the brake: past the limit, every removal is held for p_hold_seconds, marks kept, so a
--    Strava incident refusing everyone cannot empty the database). Server only: no policies and no grants to members.
--    Holds no personal data: a pool name ('live', or a test run's), a kind and a time.
create table public.strava_deauthorise_budget (
  id bigint generated always as identity primary key,
  pool text not null check (length(pool) between 1 and 80),
  kind text not null check (kind in ('check_webhook', 'check_sweep', 'activity_event', 'removal', 'brake')),
  at timestamptz not null default now()
);
create index strava_deauthorise_budget_recent on public.strava_deauthorise_budget (pool, kind, at);
alter table public.strava_deauthorise_budget enable row level security;
revoke all on public.strava_deauthorise_budget from public, anon, authenticated;

-- Takes one from the pool's hourly allowance. 'yes' (taken), 'capped' (none left this hour), 'braked' (the brake is
-- holding removals) or 'tripped' (this removal was one too many: the brake now holds). One caller at a time per pool.
create function public.strava_deauthorise_allow(p_pool text, p_kind text, p_limit integer, p_hold_seconds integer default 0)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  used integer;
begin
  if p_kind not in ('check_webhook', 'check_sweep', 'activity_event', 'removal') then raise exception 'Unknown kind'; end if;
  perform pg_advisory_xact_lock(hashtextextended('strava_deauthorise:' || p_pool, 0));
  delete from public.strava_deauthorise_budget b where b.at < now() - interval '2 days';
  if p_kind = 'removal' and exists (select 1 from public.strava_deauthorise_budget b
      where b.pool = p_pool and b.kind = 'brake' and b.at > now() - make_interval(secs => p_hold_seconds)) then
    return 'braked';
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
  insert into public.strava_deauthorise_budget (pool, kind) values (p_pool, p_kind);
  return 'yes';
end;
$$;
revoke all on function public.strava_deauthorise_allow(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.strava_deauthorise_allow(text, text, integer, integer) to service_role;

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
      and (c.deauthorise_after is null or c.deauthorise_after <= now())) then
    return;
  end if;
  perform net.http_post(url := target, body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sweep-secret', secret), timeout_milliseconds := 120000);
end;
$$;
revoke all on function private.strava_sweep_tick() from public, anon, authenticated;

select cron.schedule('strava-sweep', '23 * * * *', $$select private.strava_sweep_tick()$$);
