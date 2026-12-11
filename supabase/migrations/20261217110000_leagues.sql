-- Weekly leagues of up to 30, matched by level. The rules are packages/core/src/league-week.ts, with the tests.
-- packages/api/tests/leagues.ts checks that the functions here do the same.

alter table public.leagues add column closed_at timestamptz;
-- Leagues from before this were never ranked. They stay as they were.
update public.leagues set closed_at = now() where ends_at <= now();
-- When a member reached their XP: earlier wins a tie.
alter table public.league_members add column reached_at timestamptz not null default now();

insert into public.badges (code, name, family, how) values
  ('league-winner', 'League winner', 'Social', 'Finish first in your weekly league'),
  ('league-promoted', 'Moving up', 'Social', 'Get promoted to a higher league'),
  ('league-gold', 'Gold league', 'Social', 'Reach the Gold league'),
  ('league-diamond', 'Diamond league', 'Social', 'Reach the Diamond league')
on conflict (code) do nothing;

/* Monday 00:00 in the UK at the start of an ISO week. */
create function private.uk_week_start(week text) returns timestamptz
language sql stable set search_path = '' as $$
  select (to_date(week || '-1', 'IYYY-"W"IW-ID'))::timestamp at time zone 'Europe/London';
$$;

/* A league for a tier and week with a place free, closest in level, or a new one. Call with the week locked. */
create function private.open_league(v_week text, v_tier public.league_tier, v_level integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  found_id uuid;
begin
  select l.id into found_id
  from public.leagues l
  left join public.league_members m on m.league_id = l.id
  left join public.game_state g on g.user_id = m.user_id
  where l.week_key = v_week and l.tier = v_tier and l.closed_at is null
  group by l.id, l.created_at
  having count(m.id) < 30
  order by abs(coalesce(avg(g.level), v_level) - v_level), l.created_at
  limit 1;
  if found_id is null then
    insert into public.leagues (tier, week_key, starts_at, ends_at)
    values (v_tier, v_week, private.uk_week_start(v_week), private.uk_week_start(to_char(to_date(v_week || '-1', 'IYYY-"W"IW-ID') + 7, 'IYYY-"W"IW')))
    returning id into found_id;
  end if;
  return found_id;
end;
$$;

/* Ranks a league that has ended, moves members up and down, and gives out badges. Safe to call twice. */
create function private.close_league(v_league uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  l public.leagues;
  n integer;
  up integer;
  down integer;
  tiers public.league_tier[] := enum_range(null::public.league_tier);
  at_tier integer;
  r record;
  v_outcome public.league_outcome;
  v_to public.league_tier;
begin
  select * into l from public.leagues where id = v_league and closed_at is null for update;
  if not found then return false; end if;
  select count(*) into n from public.league_members where league_id = v_league;
  if n >= 20 then up := 7; down := 5;
  elsif n < 2 then up := 0; down := 0;
  else up := greatest(1, round(n * 7 / 30.0)); down := floor(n * 5 / 30.0);
  end if;
  at_tier := array_position(tiers, l.tier);

  for r in
    select m.id, m.user_id, m.weekly_xp, m.created_at, row_number() over (order by m.weekly_xp desc, m.reached_at, m.created_at, m.user_id) as place
    from public.league_members m where m.league_id = v_league
  loop
    v_outcome := 'stayed';
    v_to := l.tier;
    if r.place <= up and r.weekly_xp > 0 and at_tier < array_length(tiers, 1) then
      v_outcome := 'promoted';
      v_to := tiers[at_tier + 1];
    elsif r.place > n - down and r.created_at <= l.starts_at and at_tier > 1 then
      v_outcome := 'demoted';
      v_to := tiers[at_tier - 1];
    end if;
    update public.league_members set rank = r.place, outcome = v_outcome where id = r.id;
    if v_outcome <> 'stayed' then update public.game_state set league_tier = v_to where user_id = r.user_id; end if;

    -- Winning and moving up can be earned again and again. Reaching a league counts once.
    insert into public.user_badges (user_id, badge_id)
    select r.user_id, b.id from public.badges b
    where (b.code = 'league-winner' and r.place = 1 and r.weekly_xp > 0 and n > 1) or (b.code = 'league-promoted' and v_outcome = 'promoted')
    on conflict (user_id, badge_id) do update set count = public.user_badges.count + 1, last_earned_at = now();
    if v_outcome = 'promoted' then
      insert into public.user_badges (user_id, badge_id) select r.user_id, b.id from public.badges b where b.code = 'league-' || lower(v_to::text)
      on conflict (user_id, badge_id) do nothing;
    end if;
    perform private.queue_notification(r.user_id, 'league_result', jsonb_build_object('rank', r.place, 'outcome', v_outcome, 'tier', v_to));
  end loop;

  update public.leagues set closed_at = now() where id = v_league;
  return true;
end;
$$;

/* This week's leagues for members who earned XP last week: each tier by level, in even groups of up to 30. */
create function private.start_league_week(v_week text, v_last text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_tier public.league_tier;
  g integer;
  groups integer;
  v_league uuid;
begin
  create temporary table if not exists league_start (user_id uuid, level integer, tier public.league_tier, grp integer) on commit drop;
  truncate league_start;
  insert into pg_temp.league_start (user_id, level, tier)
  select distinct on (m.user_id) m.user_id, s.level, s.league_tier
  from public.league_members m
  join public.leagues l on l.id = m.league_id and l.week_key = v_last
  join public.game_state s on s.user_id = m.user_id
  join public.settings o on o.user_id = m.user_id and o.leagues and o.squad_on
  where m.weekly_xp > 0
    and not exists (select 1 from public.league_members m2 join public.leagues l2 on l2.id = m2.league_id where m2.user_id = m.user_id and l2.week_key = v_week);

  for v_tier, groups in select t.tier, ceil(count(*) / 30.0)::integer from pg_temp.league_start t group by t.tier loop
    update pg_temp.league_start t set grp = x.grp
    from (select y.user_id, ntile(groups) over (order by y.level desc, y.user_id) as grp from pg_temp.league_start y where y.tier = v_tier) x where x.user_id = t.user_id;
    for g in 1..groups loop
      -- A league made early, by a member who logged before this ran, is filled first when they all fit.
      select l.id into v_league from public.leagues l left join public.league_members m on m.league_id = l.id
      where l.week_key = v_week and l.tier = v_tier and l.closed_at is null
      group by l.id having count(m.id) + (select count(*) from pg_temp.league_start t where t.tier = v_tier and t.grp = g) <= 30 order by l.created_at limit 1;
      if v_league is null then
        insert into public.leagues (tier, week_key, starts_at, ends_at)
        values (v_tier, v_week, private.uk_week_start(v_week), private.uk_week_start(to_char(to_date(v_week || '-1', 'IYYY-"W"IW-ID') + 7, 'IYYY-"W"IW')))
        returning id into v_league;
      end if;
      -- In from the start of the week, whenever this ran.
      insert into public.league_members (user_id, league_id, created_at)
      select t.user_id, v_league, private.uk_week_start(v_week) from pg_temp.league_start t where t.tier = v_tier and t.grp = g
      on conflict (league_id, user_id) do nothing;
    end loop;
  end loop;
end;
$$;

/* Closes every league that has ended and starts the new week. pg_cron runs it hourly; a sync runs it too, so a missed run
   is caught up by the first member to log. */
create function private.run_league_week(force_start boolean default false) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  closed integer := 0;
begin
  if not force_start and not exists (select 1 from public.leagues where closed_at is null and ends_at <= now()) then return 0; end if;
  perform pg_advisory_xact_lock(hashtextextended('league-week', 0));
  for v_id in select id from public.leagues where closed_at is null and ends_at <= now() order by ends_at loop
    if private.close_league(v_id) then closed := closed + 1; end if;
  end loop;
  perform private.start_league_week(private.uk_week(now()), private.uk_week(now() - interval '7 days'));
  delete from public.notification_queue where created_at < now() - interval '7 days';
  return closed;
end;
$$;

-- For the cron job and for tests, with the secret key. Never for members.
create function public.run_league_week() returns integer
language sql security definer set search_path = '' as $$ select private.run_league_week(true); $$;
revoke all on function public.run_league_week() from public, anon, authenticated;
grant execute on function public.run_league_week() to service_role;

/* Saves a member's weekly XP in their league, finding them one the first time they earn XP in a week. */
create function private.save_league_xp(target uuid, v_week text, v_xp integer, v_state public.game_state) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.league_members;
  v_closed timestamptz;
begin
  -- A sync that began before midnight must not write to a week that has been decided.
  if v_week is distinct from private.uk_week(now()) then return; end if;
  if not exists (select 1 from public.settings s where s.user_id = target and s.leagues and s.squad_on) then return; end if;
  select m.*, l.closed_at into v_member from public.league_members m join public.leagues l on l.id = m.league_id where m.user_id = target and l.week_key = v_week limit 1;
  if found then
    update public.league_members m set weekly_xp = v_xp, reached_at = case when v_xp > m.weekly_xp then now() else m.reached_at end
    from public.leagues l where m.id = v_member.id and l.id = m.league_id and l.closed_at is null;
    return;
  end if;
  -- Nobody joins on 0 XP.
  if v_xp <= 0 then return; end if;
  perform pg_advisory_xact_lock(hashtextextended('league:' || v_week || v_state.league_tier::text, 0));
  insert into public.league_members (user_id, league_id, weekly_xp) values (target, private.open_league(v_week, v_state.league_tier, v_state.level), v_xp)
  on conflict (league_id, user_id) do update set weekly_xp = excluded.weekly_xp;
end;
$$;

-- Turning leagues or Squad off takes a member out of this week's.
create function private.leave_leagues() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not (new.leagues and new.squad_on) and (old.leagues and old.squad_on) then
    delete from public.league_members m using public.leagues l where l.id = m.league_id and l.closed_at is null and m.user_id = new.user_id;
  end if;
  return null;
end;
$$;
create trigger settings_leave_leagues after update on public.settings for each row execute function private.leave_leagues();

/* This week's league. A member who is not a friend is “Member” unless they chose to show their name. */
create function public.my_league() returns table (tier public.league_tier, starts_at timestamptz, ends_at timestamptz, size integer, member_key text, user_id uuid, first_name text, avatar_path text, weekly_xp integer, reached_at timestamptz, joined_at timestamptz, rank integer, is_me boolean, is_friend boolean)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select l.* from public.league_members m join public.leagues l on l.id = m.league_id
    where m.user_id = auth.uid() and l.closed_at is null and l.week_key = private.uk_week() limit 1
  ), ranked as (
    select m.*, row_number() over (order by m.weekly_xp desc, m.reached_at, m.created_at, m.user_id)::integer as place, count(*) over ()::integer as n,
      m.user_id = auth.uid() as me, private.friends(auth.uid(), m.user_id) as friend
    from public.league_members m join mine on mine.id = m.league_id
  )
  select mine.tier, mine.starts_at, mine.ends_at, r.n, md5(r.id::text), case when r.me or r.friend then r.user_id end,
    case when r.me or r.friend or (select s.league_name and s.squad_on from public.settings s where s.user_id = r.user_id) then private.first_name(r.user_id) end,
    case when r.me or r.friend then private.avatar(r.user_id) end,
    r.weekly_xp, r.reached_at, r.created_at, r.place, r.me, r.friend
  from ranked r cross join mine
  where r.me or not private.blocked(auth.uid(), r.user_id)
  order by r.place;
$$;

/* How the member's last finished league went. */
create function public.my_last_league() returns table (week_key text, tier public.league_tier, rank smallint, outcome public.league_outcome)
language sql stable security definer set search_path = '' as $$
  select l.week_key, l.tier, m.rank, m.outcome from public.league_members m join public.leagues l on l.id = m.league_id
  where m.user_id = auth.uid() and m.outcome is not null order by l.ends_at desc limit 1;
$$;
revoke all on function public.my_league(), public.my_last_league() from public, anon;
grant execute on function public.my_league(), public.my_last_league() to authenticated;

-- game-sync saves as before, with the league found by the functions above.
create or replace function public.apply_game_sync(target uuid, snapshot jsonb) returns public.game_state
language plpgsql security definer set search_path = '' as $$
declare
  v_earned text[] := array(select jsonb_array_elements_text(coalesce(snapshot -> 'badges', '[]')));
  v_week text := snapshot ->> 'weekKey';
  v_result public.game_state;
begin
  -- Last week's leagues are settled before anything here counts towards this week, if the hourly job has not yet.
  perform private.run_league_week();

  -- One sync at a time per member.
  perform pg_advisory_xact_lock(hashtextextended('game-sync:' || target::text, 0));

  insert into public.game_state (user_id) values (target) on conflict (user_id) do nothing;
  update public.game_state set
    xp = (snapshot ->> 'xp')::integer,
    level = (snapshot ->> 'level')::smallint,
    weekly_xp = (snapshot ->> 'weeklyXp')::integer,
    week_key = v_week,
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

  -- 3. Weekly league XP.
  perform private.save_league_xp(target, v_week, (snapshot ->> 'weeklyXp')::integer, v_result);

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

revoke all on function private.uk_week_start(text), private.open_league(text, public.league_tier, integer), private.close_league(uuid), private.start_league_week(text, text),
  private.run_league_week(boolean), private.save_league_xp(uuid, text, integer, public.game_state), private.leave_leagues() from public, anon, authenticated;
