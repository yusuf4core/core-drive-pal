-- The 4Core Fuel waitlist: the “coming soon” Fuel card’s one-tap sign-up. Additive only.
-- One row per member. It holds no email: the account email is read from auth.users when the team writes to the list,
-- so a changed email is always the current one and leaving deletes the only copy. No money is taken.
-- Adults only (18+), as offers are. The rule is packages/core/src/fuel-waitlist.ts; the database checks it again here.
create table public.fuel_waitlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.fuel_waitlist enable row level security;
revoke all on public.fuel_waitlist from anon, authenticated;
-- Join and leave. Nothing to change in between.
grant select, insert, delete on public.fuel_waitlist to authenticated;
grant all on public.fuel_waitlist to service_role;

create policy "Own rows: select" on public.fuel_waitlist for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Own rows: insert, adults only" on public.fuel_waitlist for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.profiles p
      where p.id = user_id and p.date_of_birth <= current_date - interval '18 years'
    )
  );
create policy "Own rows: delete" on public.fuel_waitlist for delete to authenticated
  using ((select auth.uid()) = user_id);
