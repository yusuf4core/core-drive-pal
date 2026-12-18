-- The AI coach and AI logging (Describe a meal, meal photos, describe a workout). Additive only.
-- 1. Consent: a new kind of answer in consents, dated like the others. No row means no consent: the AI stays off.
-- 2. ai_uses: one row per AI use, for the daily cap (10 a day, UK date) and the per-minute limit. Only the coach edge
--    function writes it, through claim_ai_use, which counts and inserts under one lock so two requests cannot both
--    take the last use. Members read their own rows (the "uses left" counter).
-- 3. coach_messages: the chat history, written only by the coach function, so the model never sees a reply the member
--    wrote. Members read and delete their own; the only thing they can change is which plan changes they applied.
-- The rules (the cap, the minute limit, the UK day) are in packages/core/src/coach.ts.

alter type public.consent_kind add value if not exists 'ai_coach';

create table public.ai_uses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('coach', 'describe_meal', 'describe_workout', 'photo_meal')),
  used_on date not null,
  created_at timestamptz not null default now()
);
create index ai_uses_user_day_idx on public.ai_uses (user_id, used_on);
create index ai_uses_user_created_idx on public.ai_uses (user_id, created_at desc);

alter table public.ai_uses enable row level security;
revoke all on public.ai_uses from anon, authenticated;
grant select on public.ai_uses to authenticated;
grant all on public.ai_uses to service_role;
create policy "Own: select" on public.ai_uses for select to authenticated using (user_id = (select auth.uid()));

create table public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('member', 'coach')),
  body text not null check (char_length(body) <= 8000),
  -- Plan changes the coach suggested with this reply (packages/core/src/coach.ts PlanChange), and the indexes applied.
  plan_changes jsonb not null default '[]',
  applied jsonb not null default '[]',
  -- Which help to show with it: 'eating' or 'self-harm'.
  support text check (support in ('eating', 'self-harm')),
  created_at timestamptz not null default now()
);
create index coach_messages_user_created_idx on public.coach_messages (user_id, created_at desc);

alter table public.coach_messages enable row level security;
revoke all on public.coach_messages from anon, authenticated;
grant select, delete on public.coach_messages to authenticated;
grant update (applied) on public.coach_messages to authenticated;
grant all on public.coach_messages to service_role;
create policy "Own: select" on public.coach_messages for select to authenticated using (user_id = (select auth.uid()));
create policy "Own: delete" on public.coach_messages for delete to authenticated using (user_id = (select auth.uid()));
create policy "Own: mark applied" on public.coach_messages for update to authenticated
  using (user_id = (select auth.uid()) and role = 'coach') with check (user_id = (select auth.uid()) and role = 'coach');

-- Takes one use if the member has one: fewer than p_cap today (UK date) and fewer than p_per_minute in the last minute.
-- Returns { ok, id, used } or { ok: false, reason: 'cap' | 'slow', used }. Only the coach function may call it.
create function public.claim_ai_use(p_user uuid, p_kind text, p_cap integer, p_per_minute integer)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Europe/London')::date;
  used integer;
  recent integer;
  new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('ai_uses:' || p_user::text, 0));
  select count(*) into used from public.ai_uses where user_id = p_user and used_on = today;
  if used >= p_cap then
    return jsonb_build_object('ok', false, 'reason', 'cap', 'used', used);
  end if;
  select count(*) into recent from public.ai_uses where user_id = p_user and created_at > now() - interval '1 minute';
  if recent >= p_per_minute then
    return jsonb_build_object('ok', false, 'reason', 'slow', 'used', used);
  end if;
  insert into public.ai_uses (user_id, kind, used_on) values (p_user, p_kind, today) returning id into new_id;
  return jsonb_build_object('ok', true, 'id', new_id, 'used', used + 1);
end;
$$;
revoke all on function public.claim_ai_use(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_ai_use(uuid, text, integer, integer) to service_role;
