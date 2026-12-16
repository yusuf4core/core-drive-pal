/*
 * Strava's API Agreement: a member's Strava data is shown only to that member. together_session sent every member's
 * Strava time, distance and source to everyone in the session. Now another member's Strava workout comes back with no
 * time or distance and source 'Logged'; only the member gets their own. Same signature, so grants are kept.
 */
create or replace function public.together_session(s uuid)
returns table (
  user_id uuid, first_name text, avatar text, activity text, me boolean, host boolean, left_at timestamptz,
  exercise text, sets integer, weight text, elapsed_sec integer, distance_m integer, finished boolean,
  workout_id uuid, workout_sec integer, workout_m integer, source text
)
language sql stable security definer set search_path = '' as $$
  select m.user_id, private.first_name(m.user_id), private.avatar(m.user_id), m.activity, m.user_id = auth.uid(), m.user_id = t.host_id,
    m.left_at, m.exercise, m.sets, m.weight, m.elapsed_sec, m.distance_m, m.finished_at is not null,
    w.id,
    case when hidden then null when c.id is not null then c.duration_sec when w.finished_at is not null then w.duration_min * 60 end,
    case when hidden then null when c.id is not null then round(c.distance_km * 1000)::int end,
    case when hidden then 'Logged' else c.source::text end
  from public.together_members m
  join public.together_sessions t on t.id = m.session_id
  left join public.workouts w on w.id = m.workout_id and w.user_id = m.user_id
  left join lateral (select * from public.cardio_sessions x where x.workout_id = w.id order by x.created_at desc limit 1) c on true
  cross join lateral (
    select m.user_id <> auth.uid() and (lower(coalesce(w.imported_from, '')) = 'strava' or c.source::text = 'Strava') as hidden
  ) h
  where m.session_id = s and not m.removed and private.in_together(auth.uid(), s)
    and (m.user_id = auth.uid() or not private.blocked(auth.uid(), m.user_id))
  order by m.joined_at;
$$;
