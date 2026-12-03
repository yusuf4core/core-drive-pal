-- Server-side game rules. XP, level, streak, freezes, badges and league XP are worked out by the game-sync edge
-- function from what the member logged (packages/core/src/game-replay.ts). Members can read their game rows but
-- never write them.

-- 1. Game tables: select own rows only.
do $$
declare
  t text;
begin
  foreach t in array array['game_state', 'xp_events', 'user_badges', 'league_members'] loop
    execute format('drop policy "Own rows: insert" on public.%I', t);
    execute format('drop policy "Own rows: update" on public.%I', t);
    execute format('drop policy "Own rows: delete" on public.%I', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
  end loop;
end;
$$;

-- 2. The replay runs each log at the time it was recorded, so members cannot set that time themselves.
-- created_at is stamped by the server on insert and kept on update. Scripts with the secret key may set it.
create or replace function public.server_timestamps() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
  else
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

create trigger food_logs_server_timestamps before insert or update on public.food_logs
  for each row execute function public.server_timestamps();
create trigger water_logs_server_timestamps before insert or update on public.water_logs
  for each row execute function public.server_timestamps();
create trigger workouts_server_timestamps before insert or update on public.workouts
  for each row execute function public.server_timestamps();

-- 3. Writes one replay result for one member in a single transaction. Called by game-sync with the secret key.
-- snapshot: { xp, level, weeklyXp, weekKey, activeDays, streakDays, bestStreak, milestoneDays, streakLastSecuredOn,
--             freezes, freezeEarnProgress, badges: text[], managedBadges: text[], ledger: XpLedgerEntry[] }
create or replace function public.apply_game_sync(target uuid, snapshot jsonb) returns public.game_state
language plpgsql security definer set search_path = '' as $$
declare
  earned text[] := array(select jsonb_array_elements_text(coalesce(snapshot -> 'badges', '[]')));
  managed text[] := array(select jsonb_array_elements_text(coalesce(snapshot -> 'managedBadges', '[]')));
  week text := snapshot ->> 'weekKey';
  tier public.league_tier;
  league uuid;
  result public.game_state;
begin
  -- One sync at a time per member.
  perform pg_advisory_xact_lock(hashtextextended('game-sync:' || target::text, 0));

  insert into public.game_state (user_id) values (target) on conflict (user_id) do nothing;
  update public.game_state set
    xp = (snapshot ->> 'xp')::integer,
    level = (snapshot ->> 'level')::smallint,
    weekly_xp = (snapshot ->> 'weeklyXp')::integer,
    active_days = (snapshot ->> 'activeDays')::integer,
    streak_days = (snapshot ->> 'streakDays')::integer,
    best_streak = (snapshot ->> 'bestStreak')::integer,
    milestone_days = (snapshot ->> 'milestoneDays')::integer,
    streak_last_secured_on = (snapshot ->> 'streakLastSecuredOn')::date,
    freezes = (snapshot ->> 'freezes')::smallint,
    freeze_earn_progress = (snapshot ->> 'freezeEarnProgress')::smallint
  where user_id = target
  returning * into result;

  -- The ledger is rebuilt in full each time.
  delete from public.xp_events where user_id = target;
  insert into public.xp_events (user_id, type, xp, everyday, event_on, week_key, month_key, workout_id, label, occurred_at)
  select
    target,
    (e ->> 'type')::public.xp_event_type,
    (e ->> 'xp')::integer,
    (e ->> 'everyday')::boolean,
    (e ->> 'date')::date,
    e ->> 'weekKey',
    e ->> 'monthKey',
    w.id,
    coalesce(e ->> 'label', ''),
    to_timestamp((e ->> 'at')::double precision / 1000)
  from jsonb_array_elements(coalesce(snapshot -> 'ledger', '[]')) as e
  left join public.workouts w on w.user_id = target and w.id::text = e ->> 'workoutId';

  -- Badges the replay decides: add what is earned, remove what no longer is. Other badges are left alone.
  delete from public.user_badges ub
  using public.badges b
  where ub.badge_id = b.id and ub.user_id = target and b.code = any (managed) and not (b.code = any (earned));
  insert into public.user_badges (user_id, badge_id)
  select target, b.id from public.badges b where b.code = any (earned)
  on conflict (user_id, badge_id) do nothing;

  -- Weekly league XP, in this week's league for the member's tier.
  if week is not null then
    tier := result.league_tier;
    select l.id into league from public.leagues l where l.week_key = week and l.tier = tier order by l.created_at limit 1;
    if league is null then
      insert into public.leagues (tier, week_key, starts_at, ends_at)
      values (tier, week, to_date(week || '-1', 'IYYY-"W"IW-ID'), to_date(week || '-1', 'IYYY-"W"IW-ID') + 7)
      returning id into league;
    end if;
    insert into public.league_members (user_id, league_id, weekly_xp)
    values (target, league, (snapshot ->> 'weeklyXp')::integer)
    on conflict (league_id, user_id) do update set weekly_xp = excluded.weekly_xp;
  end if;

  return result;
end;
$$;
revoke all on function public.apply_game_sync(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.apply_game_sync(uuid, jsonb) to service_role;
