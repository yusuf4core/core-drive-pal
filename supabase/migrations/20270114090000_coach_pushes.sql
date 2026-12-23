-- Coach pushes: the morning plan, workout reminders and streak at risk. Additive: new columns (every switch off by
-- default, and game_state.synced_at), one more queue kind, one unique index, new functions, apply_game_sync stamping
-- synced_at, and one cron job every 15 minutes. No new table.
--
-- The rules are packages/core/src/coach-push.ts (coachPushDue: when, what, at most one per part of the day and 2 a
-- day) and push.ts (the switch again at send time, quiet hours, the daily cap of 10, where a tap goes). This queues;
-- the push-send edge function decides and sends, as for every other push. packages/api/tests/coach-push.ts checks the
-- rule below gives what coachPushDue gives over a grid of members and moments, and that the job queues the right
-- members once.

-- 1. The switches, off until the member turns each on (which is when the phone asks for permission). The time the
--    member picked for workout reminders (null: the time they usually train, settings.training_time_slot). And a
--    pause the phone sets while a GPS session runs, which the server cannot otherwise see.
alter table public.notification_settings
  add column if not exists coach_digest boolean not null default false,
  add column if not exists coach_session boolean not null default false,
  add column if not exists coach_streak boolean not null default false,
  add column if not exists coach_session_time time,
  add column if not exists coach_paused_until timestamptz;

-- 2. The queue takes a coach push. Its payload is { type: 'digest' | 'session' | 'streak', day, ... }: a rest-day
--    flag, the plan day's id, a session length in minutes or the streak's days. No names, food, weight or health data.
--    'recap' is listed too, for the recap pushes migration (PR #107), which must list 'coach' in its own copy of this
--    check: that migration recreates it, so whichever of the two is applied last decides the list.
alter table public.notification_queue drop constraint notification_queue_kind_check;
alter table public.notification_queue add constraint notification_queue_kind_check
  check (kind in ('friend_request', 'friend_accepted', 'nudge', 'comment', 'league_result', 'group_invite', 'group_joined', 'group_leader', 'message', 'challenge', 'warning', 'offer', 'test', 'recap', 'coach'));

-- 3. One of each type per member per day, however often the job runs.
create unique index if not exists notification_queue_coach_once
  on public.notification_queue (user_id, (payload ->> 'type'), (payload ->> 'day')) where kind = 'coach';

-- 3b. When game-sync last ran for the member. Streak at risk trusts the streak only as of a sync: a sync settles every
--     day before it (a freeze used, or the streak ended). updated_at cannot say this, as every update of the row moves
--     it, the Monday league move (run_league_week) included. Only apply_game_sync below writes synced_at. Existing rows
--     start null, which means no sync recorded: no streak push until their next sync (coach-push.ts streakAtRisk).
alter table public.game_state add column if not exists synced_at timestamptz;

-- game-sync saves as before (20261217110000_leagues.sql), and stamps synced_at.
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
    freeze_earn_progress = (snapshot ->> 'freezeEarnProgress')::smallint,
    synced_at = now()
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

-- 4. The rule, as coach-push.ts has it. Times are compared as minutes after midnight.

create function private.coach_minutes(t text) returns integer
language sql immutable set search_path = '' as $$
  select case when t ~ '^([01][0-9]|2[0-3]):[0-5][0-9]' then substr(t, 1, 2)::integer * 60 + substr(t, 4, 2)::integer end;
$$;

/* dayPart: night before 05:00, morning to 12:00, afternoon to 17:00, evening to midnight. */
create function private.coach_day_part(t text) returns text
language sql immutable set search_path = '' as $$
  select case
    when private.coach_minutes(t) < 300 then 'night'
    when private.coach_minutes(t) < 720 then 'morning'
    when private.coach_minutes(t) < 1020 then 'afternoon'
    else 'evening' end;
$$;

/* Quiet hours, which may run past midnight (preferences.ts inQuietHours). */
create function private.coach_in_quiet(t text, quiet_start text, quiet_end text) returns boolean
language sql immutable set search_path = '' as $$
  select case
    when private.coach_minutes(quiet_start) = private.coach_minutes(quiet_end) then false
    when private.coach_minutes(quiet_start) < private.coach_minutes(quiet_end)
      then private.coach_minutes(t) >= private.coach_minutes(quiet_start) and private.coach_minutes(t) < private.coach_minutes(quiet_end)
    else private.coach_minutes(t) >= private.coach_minutes(quiet_start) or private.coach_minutes(t) < private.coach_minutes(quiet_end) end;
$$;

/*
 * coachPushDue: the coach push to queue for one member now, or null. f is the facts coach-push.ts CoachFacts names:
 * { minor, switches: { digest, session, streak, sessionTime }, slot, quietHours, quietStart, quietEnd, date, time,
 *   hasPlan, session: { dayId, minutes } | null, sessionDone, live, streakDays, securedOn, freezes, syncedOn,
 *   queued: [{ type, time }] }
 */
create function private.coach_push_due(f jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  t text := f ->> 'time';
  d text := f ->> 'date';
  sw jsonb := coalesce(f -> 'switches', '{}');
  queued jsonb := case when jsonb_typeof(f -> 'queued') = 'array' then f -> 'queued' else '[]' end;
  has_session boolean := jsonb_typeof(f -> 'session') = 'object';
  done_today boolean := coalesce((f ->> 'sessionDone')::boolean, false);
  minor boolean := coalesce((f ->> 'minor')::boolean, false);
  part text;
  now_min integer;
  at_min integer;
  m numeric;
  length_part jsonb := '{}';
  reminder_due boolean;
  streak_days integer := coalesce((f ->> 'streakDays')::integer, 0);
  secured text := f ->> 'securedOn';
  freezes integer := coalesce((f ->> 'freezes')::integer, 0);
begin
  if coalesce((f ->> 'live')::boolean, false) then return null; end if;
  if coalesce((f ->> 'quietHours')::boolean, false) and private.coach_in_quiet(t, f ->> 'quietStart', f ->> 'quietEnd') then return null; end if;
  part := private.coach_day_part(t);
  if part = 'night' then return null; end if;
  if jsonb_array_length(queued) >= 2 then return null; end if;
  if exists (select 1 from jsonb_array_elements(queued) q where private.coach_day_part(q ->> 'time') = part) then return null; end if;
  now_min := private.coach_minutes(t);

  -- reminderTime: the time picked, else the usual time from onboarding, else 18:30.
  at_min := private.coach_minutes(coalesce(
    case when sw ->> 'sessionTime' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then sw ->> 'sessionTime' end,
    case f ->> 'slot' when 'morning' then '07:30' when 'after-work' then '17:00' when 'evening' then '18:30' end,
    '18:30'));
  if has_session then
    m := (f -> 'session' ->> 'minutes')::numeric;
    if m >= 5 and m <= 240 and not (minor and m > 60) then length_part := jsonb_build_object('minutes', round(m)); end if;
  end if;

  reminder_due := coalesce((sw ->> 'session')::boolean, false) and has_session and not done_today
    and not exists (select 1 from jsonb_array_elements(queued) q where q ->> 'type' = 'session');
  if reminder_due and now_min >= at_min and now_min < least(at_min + 120, 1440) then
    return jsonb_build_object('type', 'session', 'day', d, 'dayId', f -> 'session' ->> 'dayId') || length_part;
  end if;

  if coalesce((sw ->> 'streak')::boolean, false)
    and not exists (select 1 from jsonb_array_elements(queued) q where q ->> 'type' = 'streak')
    and now_min >= 1140 and now_min < 1290
    and streak_days >= 2 and secured is not null and secured::date < d::date and f ->> 'syncedOn' is not null
    and (d::date - secured::date <= 1 + greatest(0, freezes) or f ->> 'syncedOn' = d) then
    return jsonb_build_object('type', 'streak', 'day', d, 'streak', streak_days);
  end if;

  if coalesce((sw ->> 'digest')::boolean, false) and coalesce((f ->> 'hasPlan')::boolean, false)
    and not exists (select 1 from jsonb_array_elements(queued) q where q ->> 'type' = 'digest')
    and not done_today and now_min >= 480 and now_min < 660 then
    if reminder_due and at_min > now_min and at_min - now_min <= 120 then return null; end if;
    if has_session then
      return jsonb_build_object('type', 'digest', 'day', d, 'rest', false, 'dayId', f -> 'session' ->> 'dayId') || length_part;
    end if;
    return jsonb_build_object('type', 'digest', 'day', d, 'rest', true);
  end if;
  return null;
end;
$$;

/*
 * The built-in exercises that make a session cardio (cardio-entry.ts isCardioDay over exercises.ts). The member's own
 * exercises count when their kind is time or distance (custom-exercises.ts). packages/api/tests/coach-cardio-ids.test.ts
 * fails when this list and core's differ.
 */
create function private.coach_cardio_exercise_ids() returns text[]
language sql immutable set search_path = '' as $$
  select array[
    '90-90-hip-switch', 'ankle-knee-to-wall', 'assault-bike-intervals', 'band-shoulder-dislocate', 'bike-calories',
    'box-jump', 'burpee', 'cat-cow', 'childs-pose-lat', 'couch-stretch', 'downward-dog', 'front-plank',
    'hike-minutes', 'hill-sprints', 'hollow-body-hold', 'mobility-flow', 'pigeon-stretch', 'ride-minutes',
    'row-calories', 'row-distance', 'row-minutes', 'rowing-erg', 'run-distance', 'run-minutes', 'run-thresh',
    'run-z2', 'shuttle-run', 'side-plank', 'ski-distance', 'ski-erg', 'skipping-rope', 'sled-push', 'sport-boxing',
    'sport-class', 'sport-other', 'sport-ride', 'sport-run', 'sport-swim', 'sport-team', 'sport-walk', 'swim-minutes',
    'tempo-run', 'thoracic-open-book', 'walk-minutes', 'worlds-greatest-stretch', 'zone2-bike'
  ]::text[];
$$;

/*
 * Today's session, exactly as Today and Train show it: week-schedule.ts weekSchedule's first session whose status is
 * "today" (coach-session.ts coachTodaySession). So a push never names a session Train shows as missed, and never calls
 * a training day a rest day. Step for step as weekSchedule:
 * - the week runs Monday to Sunday, or Sunday to Saturday (week-start.ts weekWindow, with the day the start last changed);
 * - a session is done when a finished workout of this plan (its programme id) for that plan day is in this week, on any
 *   day, the latest one counting;
 * - when one was done earlier in the week than its day, the sessions still ahead move forward into the free plan days,
 *   in order, never two that train the same muscles on days next to each other (sessionFocus, clash);
 * - a missed earlier session never moves.
 * days: the plan's sessions in plan order, [{ dayId, label, minutes, exercises: [{ id, lower }] }]. workouts: finished
 * workouts, [{ dayId, date, programmeId }]. custom_cardio: the member's own exercise ids that are cardio.
 * packages/api/tests/coach-push.ts runs this and weekSchedule over a grid and needs every answer to match.
 */
create function private.coach_week_session(days jsonb, workouts jsonb, programme text, today date, week_start text, week_start_since text, custom_cardio text[])
returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  sunday boolean := week_start = 'sunday';
  n integer := case when jsonb_typeof(days) = 'array' then jsonb_array_length(days) else 0 end;
  logged jsonb := case when jsonb_typeof(workouts) = 'array' then workouts else '[]' end;
  cardio_ids text[] := private.coach_cardio_exercise_ids() || coalesce(custom_cardio, '{}');
  week_key date;
  first_day date;
  count_from date;
  today_at integer;
  done_today boolean;
  ids text[] := '{}';
  planned integer[] := '{}';
  focus text[] := '{}';
  done_at integer[] := '{}';
  ord integer[];
  slots integer[];
  t_at integer[] := '{}';
  t_focus text[] := '{}';
  used integer[] := '{}';
  assigned jsonb := '{}';
  one jsonb;
  wd integer;
  ex_n integer;
  ex_lower integer;
  ex_cardio integer;
  last_done date;
  k integer;
  s integer;
  pick integer;
begin
  if n = 0 or today is null then return null; end if;

  -- weekWindow: the week is named by its Monday (for a Sunday start, the Monday after its Sunday). Workouts count from
  -- the week's first day, or from the Sunday before the Monday when that Sunday fell under a Sunday start.
  week_key := case when sunday then today + 1 else today end;
  week_key := week_key - (extract(isodow from week_key)::integer - 1);
  first_day := case when sunday then week_key - 1 else week_key end;
  count_from := case when (case when week_start_since is not null and to_char(week_key - 1, 'YYYY-MM-DD') < week_start_since collate "C" then not sunday else sunday end)
    then week_key - 1 else week_key end;
  today_at := today - first_day + 1;
  done_today := exists (select 1 from jsonb_array_elements(logged) w where w ->> 'programmeId' = programme and w ->> 'date' = to_char(today, 'YYYY-MM-DD'));

  for k in 0 .. n - 1 loop
    one := days -> k;
    ids := array_append(ids, one ->> 'dayId');
    wd := coalesce(array_position(array['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], one ->> 'label'), 1);
    planned := array_append(planned, case when sunday then (wd % 7) + 1 else wd end);
    -- sessionFocus: cardio when every exercise is; none: full body; else by the share that trains the legs.
    select count(*)::integer, (count(*) filter (where coalesce((e ->> 'lower')::boolean, false)))::integer, (count(*) filter (where e ->> 'id' = any (cardio_ids)))::integer
      into ex_n, ex_lower, ex_cardio
      from jsonb_array_elements(case when jsonb_typeof(one -> 'exercises') = 'array' then one -> 'exercises' else '[]' end) e;
    focus := array_append(focus, case
      when ex_n > 0 and ex_cardio = ex_n then 'cardio'
      when ex_n = 0 then 'full'
      when 3 * ex_lower >= 2 * ex_n then 'lower'
      when 3 * ex_lower <= ex_n then 'upper'
      else 'full' end);
    select max(w ->> 'date') into last_done from jsonb_array_elements(logged) w
      where w ->> 'programmeId' = programme and w ->> 'dayId' = one ->> 'dayId'
        and w ->> 'date' >= to_char(count_from, 'YYYY-MM-DD') collate "C" and w ->> 'date' <= to_char(today, 'YYYY-MM-DD') collate "C";
    done_at := array_append(done_at, case when last_done is null then null else last_done - first_day + 1 end);
  end loop;

  -- Plan order by planned day, ties kept in plan order.
  ord := array(select g from generate_series(1, n) g order by planned[g], g);

  if exists (select 1 from generate_series(1, n) g where done_at[g] < planned[g])
    and exists (select 1 from generate_series(1, n) g where done_at[g] is null and planned[g] >= today_at) then
    slots := array(select distinct p from unnest(planned) p where p > today_at or (p = today_at and not done_today) order by p);
    for k in 1 .. n loop
      if done_at[k] is not null then
        t_at := array_append(t_at, done_at[k]);
        t_focus := array_append(t_focus, focus[k]);
        used := array_append(used, done_at[k]);
      end if;
    end loop;
    foreach k in array ord loop
      continue when done_at[k] is not null or planned[k] < today_at;
      pick := null;
      foreach s in array slots loop
        if s <= planned[k] and not (s = any (used)) and not exists (
          select 1 from generate_subscripts(t_at, 1) j
          where abs(t_at[j] - s) < 2 and t_focus[j] <> 'cardio' and focus[k] <> 'cardio' and (t_focus[j] = focus[k] or t_focus[j] = 'full' or focus[k] = 'full')
        ) then
          pick := s;
          exit;
        end if;
      end loop;
      if pick is null then
        if planned[k] = any (used) then
          pick := coalesce((select u.x from unnest(slots) with ordinality u(x, o) where not (u.x = any (used)) order by u.o limit 1), planned[k]);
        else
          pick := planned[k];
        end if;
      end if;
      assigned := assigned || jsonb_build_object(ids[k], pick);
      used := array_append(used, pick);
      t_at := array_append(t_at, pick);
      t_focus := array_append(t_focus, focus[k]);
    end loop;
  end if;

  foreach k in array ord loop
    if done_at[k] is null and coalesce((assigned ->> ids[k])::integer, planned[k]) = today_at then
      return jsonb_build_object('dayId', ids[k], 'minutes', (days -> (k - 1)) -> 'minutes');
    end if;
  end loop;
  return null;
end;
$$;

/*
 * What the rule needs to know about a member at a moment, from their rows. In their own time zone (profiles.time_zone):
 * - session: today's session as Today and Train show it (coach_week_session above), from the active plan, its
 *   sessions and exercises, the member's finished workouts and their week start (settings.units);
 * - sessionDone: a workout finished today, or cardio logged today; live: a workout not finished, started in the last
 *   12 hours, or a GPS session the phone says is running (coach_paused_until);
 * - the streak as game-sync last wrote it, the local date game-sync last ran (synced_at, never updated_at: syncedOn,
 *   null when none is recorded), and the coach pushes already queued today, with the local time of each.
 */
create function private.coach_push_facts(member uuid, at timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  with day as (
    select p.id, p.age_band <> '18+' as minor, (at at time zone p.time_zone)::date as today, to_char(at at time zone p.time_zone, 'HH24:MI') as now_time,
      p.time_zone as tz, s.units, s.training_time_slot::text as slot
    from public.profiles p left join public.settings s on s.user_id = p.id where p.id = member
  ), plan as (
    select pl.id, pl.programme_id from public.plans pl, day where pl.user_id = day.id and pl.is_active limit 1
  )
  select jsonb_build_object(
    'minor', day.minor,
    'switches', jsonb_build_object('digest', coalesce(ns.coach_digest, false), 'session', coalesce(ns.coach_session, false),
      'streak', coalesce(ns.coach_streak, false), 'sessionTime', to_char(ns.coach_session_time, 'HH24:MI')),
    'slot', day.slot,
    'quietHours', coalesce(ns.quiet_hours_enabled, true),
    'quietStart', coalesce(to_char(ns.quiet_hours_start, 'HH24:MI'), '22:00'),
    'quietEnd', coalesce(to_char(ns.quiet_hours_end, 'HH24:MI'), '07:00'),
    'date', to_char(day.today, 'YYYY-MM-DD'),
    'time', day.now_time,
    'hasPlan', exists (select 1 from plan),
    'session', (select private.coach_week_session(
        (select jsonb_agg(jsonb_build_object('dayId', ps.day_id, 'label', ps.day_label, 'minutes', ps.est_minutes,
            'exercises', coalesce((select jsonb_agg(jsonb_build_object('id', pe.exercise_id, 'lower', pe.is_lower)) from public.plan_exercises pe where pe.session_id = ps.id), '[]'))
            order by ps.position)
          from public.plan_sessions ps where ps.plan_id = plan.id),
        -- A week is at most 8 days back, counting the Sunday before it.
        (select jsonb_agg(jsonb_build_object('dayId', w.day_id, 'date', to_char(w.performed_on, 'YYYY-MM-DD'), 'programmeId', w.programme_id))
          from public.workouts w where w.user_id = day.id and w.finished_at is not null and w.performed_on between day.today - 8 and day.today),
        plan.programme_id, day.today, day.units ->> 'weekStart',
        case when day.units ->> 'weekStartSince' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then day.units ->> 'weekStartSince' end,
        array(select 'custom-' || ce.id::text from public.custom_exercises ce where ce.user_id = day.id and ce.kind in ('time', 'distance')))
      from plan),
    'sessionDone', exists (select 1 from public.workouts w where w.user_id = day.id and w.finished_at is not null and w.performed_on = day.today)
      or exists (select 1 from public.cardio_sessions cs where cs.user_id = day.id and cs.performed_on = day.today),
    'live', exists (select 1 from public.workouts w where w.user_id = day.id and w.finished_at is null
        and coalesce(w.started_at, w.created_at) between at - interval '12 hours' and at)
      or coalesce(ns.coach_paused_until > at, false),
    'streakDays', coalesce(g.streak_days, 0),
    'securedOn', to_char(g.streak_last_secured_on, 'YYYY-MM-DD'),
    'freezes', coalesce(g.freezes, 0),
    'syncedOn', to_char((g.synced_at at time zone day.tz)::date, 'YYYY-MM-DD'),
    'queued', coalesce((select jsonb_agg(jsonb_build_object('type', q.payload ->> 'type', 'time', to_char(q.created_at at time zone day.tz, 'HH24:MI')) order by q.created_at)
      from public.notification_queue q where q.user_id = day.id and q.kind = 'coach' and q.payload ->> 'day' = to_char(day.today, 'YYYY-MM-DD')), '[]')
  )
  from day
  left join public.notification_settings ns on ns.user_id = day.id
  left join public.game_state g on g.user_id = day.id;
$$;

/*
 * Queues the coach pushes due at this moment, for members with a switch on and a phone. A push already queued for the
 * day is skipped, so a re-run queues nothing. The row is dated `at`, so the day's limits count it in its part of the
 * day. Quiet hours (again), the daily cap and the switch (again) are push-send's, at send time. Returns how many.
 */
create function private.queue_coach_pushes(at timestamptz default now()) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  insert into public.notification_queue (user_id, kind, payload, created_at)
  select x.user_id, 'coach', x.push, at
  from (
    select ns.user_id, private.coach_push_due(private.coach_push_facts(ns.user_id, at)) as push
    from public.notification_settings ns
    join public.profiles p on p.id = ns.user_id
    where (ns.coach_digest or ns.coach_session or ns.coach_streak)
      -- Nothing can be due outside 07:00 to 23:00 local (coach-push.ts COACH_ACTIVE_FROM/UNTIL), so no facts are
      -- gathered for members whose local time is outside them: an idle run costs little.
      and to_char(at at time zone p.time_zone, 'HH24:MI') >= '07:00' and to_char(at at time zone p.time_zone, 'HH24:MI') < '23:00'
      and exists (select 1 from public.devices dv where dv.user_id = ns.user_id)
  ) x
  where x.push is not null
  on conflict (user_id, (payload ->> 'type'), (payload ->> 'day')) where kind = 'coach' do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- 5. For the cron job and the back end tests. service_role only: `at` lets the tests ask about another moment.
create function public.run_coach_pushes(at timestamptz default now()) returns integer
language sql security definer set search_path = '' as $$ select private.queue_coach_pushes(at); $$;

/* The rule alone, for facts the test makes up, so it can check it agrees with coach-push.ts coachPushDue. */
create function public.coach_push_plan(facts jsonb) returns jsonb
language sql immutable security definer set search_path = '' as $$ select private.coach_push_due(facts); $$;

/* The facts the job would gather for a member at a moment. */
create function public.coach_push_facts(member uuid, at timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$ select private.coach_push_facts(member, at); $$;

/* Today's session alone, for made-up plans and workouts, so the test can check it agrees with weekSchedule. */
create function public.coach_week_session(days jsonb, workouts jsonb, programme text, at timestamptz, time_zone text, week_start text, week_start_since text, custom_cardio text[])
returns jsonb
language sql immutable security definer set search_path = '' as $$
  select private.coach_week_session(days, workouts, programme, (at at time zone time_zone)::date, week_start, week_start_since, custom_cardio);
$$;

revoke all on function private.coach_minutes(text), private.coach_day_part(text), private.coach_in_quiet(text, text, text),
  private.coach_push_due(jsonb), private.coach_cardio_exercise_ids(), private.coach_week_session(jsonb, jsonb, text, date, text, text, text[]),
  private.coach_push_facts(uuid, timestamptz), private.queue_coach_pushes(timestamptz) from public, anon, authenticated;
grant execute on function private.coach_minutes(text), private.coach_day_part(text), private.coach_in_quiet(text, text, text),
  private.coach_push_due(jsonb), private.coach_cardio_exercise_ids(), private.coach_week_session(jsonb, jsonb, text, date, text, text, text[]),
  private.coach_push_facts(uuid, timestamptz), private.queue_coach_pushes(timestamptz) to service_role;
revoke all on function public.run_coach_pushes(timestamptz), public.coach_push_plan(jsonb), public.coach_push_facts(uuid, timestamptz),
  public.coach_week_session(jsonb, jsonb, text, timestamptz, text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.run_coach_pushes(timestamptz), public.coach_push_plan(jsonb), public.coach_push_facts(uuid, timestamptz),
  public.coach_week_session(jsonb, jsonb, text, timestamptz, text, text, text, text[]) to service_role;

-- 6. Every 15 minutes, so a reminder comes within a quarter of an hour of its time.
select cron.schedule('coach-pushes', '*/15 * * * *', $$select public.run_coach_pushes()$$);
