-- Forward-only scoring. Each XP event keeps the award it came from (event_key) and the rules that scored it
-- (scoring_version), so a later change of rules applies only to XP earned after it (packages/core/src/scoring.ts).
-- Push this before deploying game-sync, which reads both columns. The game-sync already live keeps working after it.
alter table public.xp_events add column event_key text;
alter table public.xp_events add column scoring_version smallint not null default 1 check (scoring_version >= 1);
alter table public.xp_events add constraint xp_events_event_key unique (user_id, event_key);

create or replace function public.apply_game_sync(target uuid, snapshot jsonb) returns public.game_state
language plpgsql security definer set search_path = '' as $$
declare
  v_earned text[] := array(select jsonb_array_elements_text(coalesce(snapshot -> 'badges', '[]')));
  v_week text := snapshot ->> 'weekKey';
  v_tier public.league_tier;
  v_league uuid;
  v_result public.game_state;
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
  returning * into v_result;

  -- 1. The ledger: the events already earned, which game-sync sends back as they were, and any new ones.
  delete from public.xp_events where user_id = target;
  insert into public.xp_events (user_id, type, xp, everyday, event_on, week_key, month_key, workout_id, label, occurred_at, event_key, scoring_version)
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
    to_timestamp((e ->> 'at')::double precision / 1000),
    e ->> 'id',
    coalesce((e ->> 'scoringVersion')::smallint, 1)
  from jsonb_array_elements(coalesce(snapshot -> 'ledger', '[]')) as e
  left join public.workouts w on w.user_id = target and w.id::text = e ->> 'workoutId';

  -- 2. Badges: add what is earned. A badge is never taken back.
  insert into public.user_badges (user_id, badge_id)
  select target, b.id from public.badges b where b.code = any (v_earned)
  on conflict (user_id, badge_id) do nothing;

  -- 3. Weekly league XP, in this week's league for the member's tier.
  if v_week is not null then
    v_tier := v_result.league_tier;
    select l.id into v_league from public.leagues l where l.week_key = v_week and l.tier = v_tier order by l.created_at limit 1;
    if v_league is null then
      insert into public.leagues (tier, week_key, starts_at, ends_at)
      values (v_tier, v_week, to_date(v_week || '-1', 'IYYY-"W"IW-ID'), to_date(v_week || '-1', 'IYYY-"W"IW-ID') + 7)
      returning id into v_league;
    end if;
    insert into public.league_members (user_id, league_id, weekly_xp)
    values (target, v_league, (snapshot ->> 'weeklyXp')::integer)
    on conflict (league_id, user_id) do update set weekly_xp = excluded.weekly_xp;
  end if;

  -- 4. Muscle levels, one row per region.
  if snapshot ? 'muscleLevels' then
    insert into public.muscle_levels (user_id, region, level, score, basis, status, updated_at)
    select target, (m ->> 'region')::public.muscle_region, m ->> 'level', least(4, greatest(0, (m ->> 'score')::numeric)), m ->> 'basis', m ->> 'status', now()
    from jsonb_array_elements(snapshot -> 'muscleLevels') as m
    on conflict (user_id, region) do update set level = excluded.level, score = excluded.score, basis = excluded.basis, status = excluded.status, updated_at = excluded.updated_at;
  end if;

  return v_result;
end;
$$;
revoke all on function public.apply_game_sync(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.apply_game_sync(uuid, jsonb) to service_role;
