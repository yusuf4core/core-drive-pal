-- “How does your body usually respond?”, weigh-ins, and calorie targets that follow them (packages/core/src/body-response.ts).
alter table public.profiles add column body_response text check (body_response in ('hard-gain', 'between', 'easy-gain', 'not-sure'));
-- The sum of calorie_adjustments, kept by a trigger, so every target reads one row.
alter table public.profiles add column kcal_adjust smallint not null default 0 check (kcal_adjust between -600 and 600);

create table public.weigh_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  weighed_on date not null,
  weight_kg numeric(5, 1) not null check (weight_kg between 30 and 300),
  created_at timestamptz not null default now(),
  constraint weigh_ins_one_a_day unique (user_id, weighed_on)
);

create table public.calorie_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  adjusted_on date not null,
  kcal smallint not null check (kcal between -300 and 300 and kcal <> 0),
  -- Why, as the member was told.
  message text not null check (char_length(message) between 1 and 200),
  created_at timestamptz not null default now(),
  constraint calorie_adjustments_one_a_day unique (user_id, adjusted_on)
);

alter table public.weigh_ins enable row level security;
alter table public.calorie_adjustments enable row level security;
revoke all on public.weigh_ins, public.calorie_adjustments from anon;
grant select, insert, update, delete on public.weigh_ins, public.calorie_adjustments to authenticated;
do $$
declare
  t text;
begin
  foreach t in array array['weigh_ins', 'calorie_adjustments'] loop
    execute format('create policy "Own rows: select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "Own rows: delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;

-- The newest weigh-in is the profile's weight.
create or replace function public.weigh_in_sets_weight() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.weigh_ins w where w.user_id = new.user_id and w.weighed_on > new.weighed_on) then
    update public.profiles set weight_kg = new.weight_kg where id = new.user_id;
  end if;
  return null;
end;
$$;
revoke all on function public.weigh_in_sets_weight() from public, anon, authenticated;
create trigger weigh_ins_set_weight after insert or update on public.weigh_ins for each row execute function public.weigh_in_sets_weight();

create or replace function public.sum_calorie_adjustments() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := coalesce(new.user_id, old.user_id);
begin
  update public.profiles set kcal_adjust = greatest(-600, least(600, (select coalesce(sum(kcal), 0) from public.calorie_adjustments where user_id = v_user))) where id = v_user;
  return null;
end;
$$;
revoke all on function public.sum_calorie_adjustments() from public, anon, authenticated;
create trigger calorie_adjustments_sum after insert or update or delete on public.calorie_adjustments for each row execute function public.sum_calorie_adjustments();
