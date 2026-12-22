-- Recap and Wrapped pushes. Additive: one new column (off by default), one more queue kind, one unique index, new
-- functions and one hourly cron job. No new table, nothing changed in game rows.
--
-- The rules are packages/core/src/recap-push.ts (when, which days, who) and push.ts (switch, quiet hours, daily cap,
-- under 18s, where a tap goes). This queues; the push-send edge function decides and sends, as for every other push.
-- packages/api/tests/recap-push.ts checks the database and core give the same periods and days.

-- 1. The switch: Recap and Wrapped. Off until the member turns it on, which is when the phone asks for permission.
alter table public.notification_settings add column if not exists recaps boolean not null default false;

-- 2. The queue takes a recap push. Its payload is only { type: 'week' | 'month', period }: no figures, no names.
alter table public.notification_queue drop constraint notification_queue_kind_check;
alter table public.notification_queue add constraint notification_queue_kind_check
  check (kind in ('friend_request', 'friend_accepted', 'nudge', 'comment', 'league_result', 'group_invite', 'group_joined', 'group_leader', 'message', 'challenge', 'warning', 'offer', 'test', 'recap'));

-- 3. One push per member per period, however often the job runs. The queue keeps rows for 7 days and a period is
--    queued only on its first 2 days, so the row that says "already queued" is always still there.
create unique index if not exists notification_queue_recap_once
  on public.notification_queue (user_id, (payload ->> 'type'), (payload ->> 'period')) where kind = 'recap';

-- 4. The rules, as recap-push.ts has them.

/* Whether a source is Strava, whatever its case or spacing (activity-sources.ts isStrava). */
create function private.is_strava(source text) returns boolean
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(coalesce(source, ''), '^\s+|\s+$', '', 'g')) = 'strava';
$$;

/* recapPushesDue: Monday for last week and the 1st for last month, from 09:00 UK time, and all of the next day. */
create function private.recap_pushes_due(at timestamptz) returns table (type text, period text)
language sql stable set search_path = '' as $$
  with uk as (select (at at time zone 'Europe/London') as t),
  days as (
    select (uk.t::date - back) as day from uk, generate_series(0, 1) as back
    where back > 0 or extract(hour from uk.t) >= 9
  )
  select x.type, x.period from (
    select 0 as back_order, d.day, 'week'::text as type, to_char(d.day, 'YYYY-MM-DD') as period from days d where extract(isodow from d.day) = 1
    union all
    select 1, d.day, 'month', to_char(d.day - 1, 'YYYY-MM') from days d where extract(day from d.day) = 1
  ) x
  order by x.day desc, x.back_order;
$$;

/*
 * recapPushDays: the days a push looks at. A month is the whole month. A week is the one the recap screen shows on
 * that Monday: recapWeek in core, with the day the week start last changed. With no saved start, the days both starts
 * show (Monday to Saturday).
 */
create function private.recap_push_days(type text, period text, units jsonb, out from_day date, out to_day date)
language plpgsql stable set search_path = '' as $$
declare
  monday date;
  start text := units ->> 'weekStart';
  since text := units ->> 'weekStartSince';
  since_day date;
begin
  if type = 'month' then
    from_day := to_date(period || '-01', 'YYYY-MM-DD');
    to_day := (from_day + interval '1 month')::date - 1;
    return;
  end if;
  monday := to_date(period, 'YYYY-MM-DD');
  if start is null or start not in ('monday', 'sunday') then
    from_day := monday - 7;
    to_day := monday - 2;
    return;
  end if;
  if since ~ '^\d{4}-\d{2}-\d{2}$' then since_day := to_date(since, 'YYYY-MM-DD'); end if;
  -- The start in force on a day: the other one before the day it last changed (week-start.ts startInForce).
  from_day := case when (case when since_day is not null and monday - 8 < since_day then start <> 'sunday' else start = 'sunday' end)
    then monday - 8 else monday - 7 end;
  to_day := case when (case when since_day is not null and monday - 1 < since_day then start <> 'sunday' else start = 'sunday' end)
    then monday - 2 else monday - 1 end;
end;
$$;

/*
 * recapPushWorthIt: something in the days worked out without Strava. Any XP event (Strava never earns XP), or a
 * finished workout that is not a Strava import, on the workout or its cardio session.
 */
create function private.recap_push_worth_it(member uuid, from_day date, to_day date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.xp_events x where x.user_id = member and x.event_on between from_day and to_day)
    or exists (
      select 1 from public.workouts w
      where w.user_id = member and w.finished_at is not null and w.performed_on between from_day and to_day
        and not private.is_strava(w.imported_from)
        and not exists (select 1 from public.cardio_sessions c where c.user_id = member and c.workout_id = w.id and private.is_strava(c.source::text))
    );
$$;

/*
 * Queues the recap pushes due at this moment: one per member with the switch on and something in the period. A member
 * already queued for the period is skipped, so a re-run queues nothing. Quiet hours, the daily cap and the under 18
 * rules are push-send's, at send time, as for every push. Returns how many were queued.
 */
create function private.queue_recap_pushes(at timestamptz default now()) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  due record;
  added integer;
  n integer := 0;
begin
  for due in select * from private.recap_pushes_due(at) loop
    insert into public.notification_queue (user_id, kind, payload)
    select p.id, 'recap', jsonb_build_object('type', due.type, 'period', due.period)
    from public.profiles p
    join public.notification_settings ns on ns.user_id = p.id and ns.recaps
    left join public.settings s on s.user_id = p.id
    cross join lateral private.recap_push_days(due.type, due.period, s.units) d
    where private.recap_push_worth_it(p.id, d.from_day, d.to_day)
      and not exists (select 1 from public.notification_queue q
        where q.user_id = p.id and q.kind = 'recap' and q.payload ->> 'type' = due.type and q.payload ->> 'period' = due.period)
    on conflict (user_id, (payload ->> 'type'), (payload ->> 'period')) where kind = 'recap' do nothing;
    get diagnostics added = row_count;
    n := n + added;
  end loop;
  return n;
end;
$$;

-- 5. For the cron job and the back end tests. service_role only: `at` lets the tests ask about another moment.
create function public.run_recap_pushes(at timestamptz default now()) returns integer
language sql security definer set search_path = '' as $$ select private.queue_recap_pushes(at); $$;

/* What the database would look at for a moment and a saved setting, so the tests can check it agrees with core. */
create function public.recap_push_plan(at timestamptz, units jsonb default null)
returns table (type text, period text, from_day date, to_day date)
language sql stable security definer set search_path = '' as $$
  select r.type, r.period, d.from_day, d.to_day
  from private.recap_pushes_due(at) r cross join lateral private.recap_push_days(r.type, r.period, units) d;
$$;

revoke all on function private.is_strava(text), private.recap_pushes_due(timestamptz), private.recap_push_days(text, text, jsonb),
  private.recap_push_worth_it(uuid, date, date), private.queue_recap_pushes(timestamptz) from public, anon, authenticated;
grant execute on function private.is_strava(text), private.recap_pushes_due(timestamptz), private.recap_push_days(text, text, jsonb),
  private.recap_push_worth_it(uuid, date, date), private.queue_recap_pushes(timestamptz) to service_role;
revoke all on function public.run_recap_pushes(timestamptz), public.recap_push_plan(timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.run_recap_pushes(timestamptz), public.recap_push_plan(timestamptz, jsonb) to service_role;

-- 6. Every hour at 20 past. It queues only on a Monday or the 1st (from 09:00 UK) and the day after each.
select cron.schedule('recap-pushes', '20 * * * *', $$select public.run_recap_pushes()$$);
