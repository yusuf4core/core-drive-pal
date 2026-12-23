-- Coach pushes: the morning plan, workout reminders and streak at risk. Additive: new columns (every switch off by
-- default), one more queue kind, one unique index, new functions and one cron job every 15 minutes. No new table,
-- nothing changed in game rows.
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
--    'recap' is listed too, so this and the recap pushes migration (PR #107) agree whichever is applied last.
alter table public.notification_queue drop constraint notification_queue_kind_check;
alter table public.notification_queue add constraint notification_queue_kind_check
  check (kind in ('friend_request', 'friend_accepted', 'nudge', 'comment', 'league_result', 'group_invite', 'group_joined', 'group_leader', 'message', 'challenge', 'warning', 'offer', 'test', 'recap', 'coach'));

-- 3. One of each type per member per day, however often the job runs.
create unique index if not exists notification_queue_coach_once
  on public.notification_queue (user_id, (payload ->> 'type'), (payload ->> 'day')) where kind = 'coach';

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
    and streak_days >= 2 and secured is not null and secured::date < d::date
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
 * What the rule needs to know about a member at a moment, from their rows. In their own time zone (profiles.time_zone):
 * - session: the active plan's first session on today's weekday not already done this week (finished workouts from
 *   the plan or its programme since the week began, by the member's week start, matched by plan day). When today's was
 *   done early, the earliest earlier session still to do this week moves to today instead, as the Train week does.
 *   None once the week's sessions are all done;
 * - sessionDone: a workout finished today, or cardio logged today; live: a workout not finished, started in the last
 *   12 hours, or a GPS session the phone says is running (coach_paused_until);
 * - the streak as game-sync last wrote it, the local date of that write (syncedOn), and the coach pushes already
 *   queued today, with the local time of each.
 */
create function private.coach_push_facts(member uuid, at timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (
    select p.id, p.age_band <> '18+' as minor, (at at time zone p.time_zone) as lt, p.time_zone as tz,
      coalesce((select s.units ->> 'weekStart' from public.settings s where s.user_id = p.id) = 'sunday', false) as sunday
    from public.profiles p where p.id = member
  ), day as (
    select me.*, me.lt::date as today, to_char(me.lt, 'HH24:MI') as now_time,
      me.lt::date - case when me.sunday then extract(dow from me.lt::date)::integer else extract(isodow from me.lt::date)::integer - 1 end as week_from
    from me
  ), plan as (
    select pl.id, pl.programme_id from public.plans pl, day where pl.user_id = day.id and pl.is_active limit 1
  ), done as (
    select w.day_id from public.workouts w, plan, day
    where w.user_id = day.id and w.finished_at is not null and w.performed_on between day.week_from and day.today
      and (w.plan_id = plan.id or w.programme_id = plan.programme_id)
  ), sessions as (
    -- Each plan session with its day of the week counted from the member's week start (0 is the first day).
    select ps.day_id, ps.est_minutes, ps.position,
      (array_position(array['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], ps.day_label::text) - case when day.sunday then 7 else 1 end + 7) % 7 as week_day,
      day.today - day.week_from as today_day,
      exists (select 1 from done where done.day_id = ps.day_id) as is_done
    from public.plan_sessions ps, plan, day where ps.plan_id = plan.id
  ), today_session as (
    select s.day_id, s.est_minutes from sessions s
    where (select count(*) from done) < (select count(*) from sessions) and not s.is_done
      and (s.week_day = s.today_day
        or (s.week_day < s.today_day
          and not exists (select 1 from sessions t where t.week_day = t.today_day and not t.is_done)
          and exists (select 1 from sessions t where t.week_day = t.today_day)))
    order by s.week_day = s.today_day desc, s.week_day, s.position limit 1
  )
  select jsonb_build_object(
    'minor', day.minor,
    'switches', jsonb_build_object('digest', coalesce(ns.coach_digest, false), 'session', coalesce(ns.coach_session, false),
      'streak', coalesce(ns.coach_streak, false), 'sessionTime', to_char(ns.coach_session_time, 'HH24:MI')),
    'slot', (select s.training_time_slot::text from public.settings s where s.user_id = day.id),
    'quietHours', coalesce(ns.quiet_hours_enabled, true),
    'quietStart', coalesce(to_char(ns.quiet_hours_start, 'HH24:MI'), '22:00'),
    'quietEnd', coalesce(to_char(ns.quiet_hours_end, 'HH24:MI'), '07:00'),
    'date', to_char(day.today, 'YYYY-MM-DD'),
    'time', day.now_time,
    'hasPlan', exists (select 1 from plan),
    'session', (select jsonb_build_object('dayId', ts.day_id, 'minutes', ts.est_minutes) from today_session ts),
    'sessionDone', exists (select 1 from public.workouts w where w.user_id = day.id and w.finished_at is not null and w.performed_on = day.today)
      or exists (select 1 from public.cardio_sessions cs where cs.user_id = day.id and cs.performed_on = day.today),
    'live', exists (select 1 from public.workouts w where w.user_id = day.id and w.finished_at is null
        and coalesce(w.started_at, w.created_at) between at - interval '12 hours' and at)
      or coalesce(ns.coach_paused_until > at, false),
    'streakDays', coalesce(g.streak_days, 0),
    'securedOn', to_char(g.streak_last_secured_on, 'YYYY-MM-DD'),
    'freezes', coalesce(g.freezes, 0),
    'syncedOn', to_char((g.updated_at at time zone day.tz)::date, 'YYYY-MM-DD'),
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

revoke all on function private.coach_minutes(text), private.coach_day_part(text), private.coach_in_quiet(text, text, text),
  private.coach_push_due(jsonb), private.coach_push_facts(uuid, timestamptz), private.queue_coach_pushes(timestamptz) from public, anon, authenticated;
grant execute on function private.coach_minutes(text), private.coach_day_part(text), private.coach_in_quiet(text, text, text),
  private.coach_push_due(jsonb), private.coach_push_facts(uuid, timestamptz), private.queue_coach_pushes(timestamptz) to service_role;
revoke all on function public.run_coach_pushes(timestamptz), public.coach_push_plan(jsonb), public.coach_push_facts(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.run_coach_pushes(timestamptz), public.coach_push_plan(jsonb), public.coach_push_facts(uuid, timestamptz) to service_role;

-- 6. Every 15 minutes, so a reminder comes within a quarter of an hour of its time.
select cron.schedule('coach-pushes', '*/15 * * * *', $$select public.run_coach_pushes()$$);
