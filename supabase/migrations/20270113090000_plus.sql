-- 4Core Plus, stage 1: who has Plus, and the AI coach's daily cap from it. Additive, plus a replaced function.
-- 1. plus_entitlements: one row per member who has ever had Plus. Only what the app needs: active or not, which
--    product, when the paid-for time ends (the grace period's end during a billing issue), whether it will renew (so
--    a phone on the other store can say “Plus ends on” after a cancel), which store, and the time of the RevenueCat
--    event the row reflects
--    (updated_at), so events that arrive twice or out of order never undo a newer one. No receipts, no payment details.
--    Members read their own row and can never write it. Only the revenuecat edge function writes it, through
--    apply_plus_event.
-- 2. ai_daily_cap: 40 a day for an adult with active Plus, else 10. Under 18 is always 10, whatever the row says.
--    The same rule as plusAccess in packages/core/src/plus.ts (plus.test.mjs reads the figures from this file).
-- 3. claim_ai_use takes its cap from ai_daily_cap, on the server. The p_cap argument stays so the coach function
--    deployed before this migration keeps working, but it is ignored: nothing a caller sends can raise the cap.
--    The per-minute limit is unchanged.

create table public.plus_entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active boolean not null default false,
  product text check (product is null or char_length(product) <= 100),
  period_end timestamptz,
  store text check (store is null or store in ('play_store', 'app_store', 'promotional', 'other')),
  will_renew boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.plus_entitlements enable row level security;
revoke all on public.plus_entitlements from anon, authenticated;
grant select on public.plus_entitlements to authenticated;
grant all on public.plus_entitlements to service_role;
create policy "Own: select" on public.plus_entitlements for select to authenticated using (user_id = (select auth.uid()));

-- Writes one RevenueCat event's result, only if it is newer than what the row holds. Returns 'applied', 'older'
-- (a repeat or an out-of-order event: nothing changed) or 'unknown' (no such member). Only the webhook may call it.
create function public.apply_plus_event(p_user uuid, p_active boolean, p_product text, p_period_end timestamptz, p_store text, p_event_at timestamptz, p_will_renew boolean default true)
returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from auth.users where id = p_user) then
    return 'unknown';
  end if;
  insert into public.plus_entitlements as e (user_id, active, product, period_end, store, will_renew, updated_at)
  values (p_user, p_active, p_product, p_period_end, p_store, coalesce(p_will_renew, true), p_event_at)
  on conflict (user_id) do update
    set active = excluded.active, product = excluded.product, period_end = excluded.period_end, store = excluded.store,
        will_renew = excluded.will_renew, updated_at = excluded.updated_at
    where e.updated_at < excluded.updated_at;
  if found then
    return 'applied';
  end if;
  return 'older';
end;
$$;
revoke all on function public.apply_plus_event(uuid, boolean, text, timestamptz, text, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.apply_plus_event(uuid, boolean, text, timestamptz, text, timestamptz, boolean) to service_role;

-- AI uses a day for a member: 40 with active Plus at 18 or over (UK date), else 10.
create function public.ai_daily_cap(p_user uuid)
returns integer
language sql stable security definer set search_path = '' as $$
  select case when exists (
    select 1
    from public.plus_entitlements e
    join public.profiles p on p.id = e.user_id
    where e.user_id = p_user
      and e.active
      and (e.period_end is null or e.period_end > now())
      and p.date_of_birth <= ((now() at time zone 'Europe/London')::date - interval '18 years')
  ) then 40 else 10 end;
$$;
revoke all on function public.ai_daily_cap(uuid) from public, anon, authenticated;
grant execute on function public.ai_daily_cap(uuid) to service_role;

-- As before, but the cap is the member's own from ai_daily_cap; p_cap is ignored. Returns the cap with the result.
create or replace function public.claim_ai_use(p_user uuid, p_kind text, p_cap integer, p_per_minute integer)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Europe/London')::date;
  cap integer := public.ai_daily_cap(p_user);
  used integer;
  recent integer;
  new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('ai_uses:' || p_user::text, 0));
  select count(*) into used from public.ai_uses where user_id = p_user and used_on = today;
  if used >= cap then
    return jsonb_build_object('ok', false, 'reason', 'cap', 'used', used, 'cap', cap);
  end if;
  select count(*) into recent from public.ai_uses where user_id = p_user and created_at > now() - interval '1 minute';
  if recent >= p_per_minute then
    return jsonb_build_object('ok', false, 'reason', 'slow', 'used', used, 'cap', cap);
  end if;
  insert into public.ai_uses (user_id, kind, used_on) values (p_user, p_kind, today) returning id into new_id;
  return jsonb_build_object('ok', true, 'id', new_id, 'used', used + 1, 'cap', cap);
end;
$$;
revoke all on function public.claim_ai_use(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_ai_use(uuid, text, integer, integer) to service_role;
