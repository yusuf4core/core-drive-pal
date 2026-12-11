-- Event plans: a plan can work back from a date. goal_type says what for, event_date when, and phase where it is now.
-- The setup (days, equipment, own sport days) and the week it was built for live in details.goal and details.stamp.
-- Sessions are rebuilt every week by the phone with packages/core (goal-plans.ts) and saved with apply_goal_week.
-- RLS on plans already covers the new columns: own rows only.

create type public.event_goal as enum ('hybrid-race', 'functional-fitness', 'boxing-camp');
create type public.plan_phase as enum ('base', 'build', 'peak', 'taper');

alter table public.plans
  add column goal_type public.event_goal,
  add column event_date date,
  add column phase public.plan_phase,
  add constraint plans_event_whole check ((goal_type is null) = (event_date is null) and (goal_type is null) = (phase is null));
comment on column public.plans.goal_type is 'What an event plan trains for. Null for every other plan.';

-- Replaces an event plan's sessions with a new week's, in one go, so a dropped connection never leaves half a plan.
-- Runs as the member, so row level security decides whose plan it may touch.
create function public.apply_goal_week(target_plan uuid, new_phase public.plan_phase, new_summary text, new_details jsonb, new_sessions jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  member uuid := (select auth.uid());
  s jsonb;
  n integer := 0;
  session uuid;
begin
  update public.plans set phase = new_phase, summary = new_summary, details = new_details
  where id = target_plan and user_id = member and goal_type is not null;
  if not found then
    raise exception 'No event plan to update' using errcode = '42501';
  end if;
  delete from public.plan_sessions where plan_id = target_plan;
  for s in select value from jsonb_array_elements(new_sessions) loop
    insert into public.plan_sessions (user_id, plan_id, position, day_id, day_label, title, est_minutes, load)
    values (member, target_plan, n, s ->> 'id', s ->> 'dayLabel', s ->> 'title', (s ->> 'estMinutes')::smallint, (s ->> 'load')::public.session_load)
    returning id into session;
    insert into public.plan_exercises (user_id, session_id, position, exercise_id, name, sets, reps, target_rpe, rest_sec, is_lower)
    select member, session, (e.ordinality - 1)::smallint, e.value ->> 'id', e.value ->> 'name', (e.value ->> 'sets')::smallint, e.value ->> 'reps',
      (e.value ->> 'targetRpe')::numeric, (e.value ->> 'restSec')::smallint, (e.value ->> 'isLower')::boolean
    from jsonb_array_elements(s -> 'exercises') with ordinality as e;
    n := n + 1;
  end loop;
end;
$$;
revoke all on function public.apply_goal_week(uuid, public.plan_phase, text, jsonb, jsonb) from public, anon;
grant execute on function public.apply_goal_week(uuid, public.plan_phase, text, jsonb, jsonb) to authenticated;
