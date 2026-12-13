-- Plan engine (docs/PLAN_ENGINE.md).
-- 1. The Lose fat goal: 15 to 20% deficit, never offered under 18 (the app, packages/core plan-engine.ts).
-- 2. A weekly rebuild for any plan the engine made. Event weeks change as the phases move on, and every plan
--    steps on a week (and into a deload). The engine's answers are kept in plans.preferences ("engine"), so the
--    phone rebuilds the week with packages/core and saves it here in one go, as apply_goal_week does for the
--    three goal-plan events. Runs as the member, so row level security decides whose plan it may touch.

alter type public.goal_type add value if not exists 'lose';

create function public.apply_plan_week(target_plan uuid, new_summary text, new_details jsonb, new_sessions jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  member uuid := (select auth.uid());
  s jsonb;
  n integer := 0;
  session uuid;
begin
  update public.plans set summary = new_summary, details = new_details
  where id = target_plan and user_id = member and source = 'generated' and goal_type is null;
  if not found then
    raise exception 'No generated plan to update' using errcode = '42501';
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
revoke all on function public.apply_plan_week(uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.apply_plan_week(uuid, text, jsonb, jsonb) to authenticated;

-- A best lift may be typed in for an alternative (leg press for the squat, lat pulldown for the pull-up). The row
-- keeps what was typed and which alternative it was; packages/core converts it by a stated estimate (LIFT_SWAPS).
alter table public.known_lifts add column exercise_id text
  check (exercise_id is null or exercise_id ~ '^[a-z0-9-]{1,40}$');
