-- 4Core Plus records. Additive. In a dispute under the UK subscription rules the trader must show what information a
-- member was given (docs/legal-review.md, 4Core Plus, A10.1). Two tables, both kept per member and both readable by
-- that member only, neither writable, changeable or deletable by any member:
-- 1. plus_purchase_records: one row each time an adult taps Subscribe on the paywall. The version of the paywall's
--    words they were shown (PAYWALL_COPY_VERSION in packages/core/src/plus.ts), the product, the price exactly as
--    shown, the store and the server's time. Written only through record_plus_purchase, which takes the member from
--    their own session (so nobody can write a row for someone else), stamps the time itself, refuses under 18s, and
--    keeps at most 50 a day.
-- 2. plus_events: each RevenueCat event the revenuecat webhook applied, with the fields that matter in a dispute
--    (type, product, store, price and currency charged, and when). Written only by the webhook (service role).
-- Both go in the data export, and with the account when it is deleted, like plus_entitlements.

create table public.plus_purchase_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  copy_version text not null check (char_length(copy_version) between 1 and 40),
  product text not null check (product in ('plus:monthly', 'plus:annual', 'plus_monthly', 'plus_annual')),
  price_shown text not null check (char_length(price_shown) between 1 and 40),
  price numeric check (price is null or price >= 0),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  store text not null check (store in ('play_store', 'app_store'))
);
create index plus_purchase_records_user on public.plus_purchase_records (user_id, created_at);

alter table public.plus_purchase_records enable row level security;
revoke all on public.plus_purchase_records from anon, authenticated;
grant select on public.plus_purchase_records to authenticated;
grant all on public.plus_purchase_records to service_role;
create policy "Own: select" on public.plus_purchase_records for select to authenticated using (user_id = (select auth.uid()));

-- What the member was shown when they tapped Subscribe. The member is always the caller; the time is the server's.
create function public.record_plus_purchase(p_copy_version text, p_product text, p_price_shown text, p_price numeric, p_currency text, p_store text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = me and p.date_of_birth <= ((now() at time zone 'Europe/London')::date - interval '18 years')
  ) then
    raise exception 'not offered' using errcode = '42501';
  end if;
  if (select count(*) from public.plus_purchase_records where user_id = me and created_at > now() - interval '1 day') >= 50 then
    raise exception 'too many' using errcode = '54000';
  end if;
  insert into public.plus_purchase_records (user_id, copy_version, product, price_shown, price, currency, store)
  values (me, p_copy_version, p_product, p_price_shown, p_price, p_currency, p_store)
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.record_plus_purchase(text, text, text, numeric, text, text) from public, anon;
grant execute on function public.record_plus_purchase(text, text, text, numeric, text, text) to authenticated, service_role;

create table public.plus_events (
  event_id text not null check (char_length(event_id) between 1 and 200),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (char_length(type) <= 60),
  product text check (product is null or char_length(product) <= 100),
  store text check (store is null or store in ('play_store', 'app_store', 'promotional', 'other')),
  price numeric,
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  period_end timestamptz,
  event_at timestamptz not null,
  received_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index plus_events_user on public.plus_events (user_id, event_at);

alter table public.plus_events enable row level security;
revoke all on public.plus_events from anon, authenticated;
grant select on public.plus_events to authenticated;
grant all on public.plus_events to service_role;
create policy "Own: select" on public.plus_events for select to authenticated using (user_id = (select auth.uid()));
