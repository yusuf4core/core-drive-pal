-- The Play fair pledge: when the member promised, kept on the account so it shows once across devices.
-- The rule for when it shows is packages/core/src/play-fair.ts. It changes no XP, levels or badges.
-- profiles already has own-row policies, so only the member can read or set it, and public_profiles does not show it.
alter table public.profiles add column if not exists play_fair_at timestamptz;

-- Set once, by the server clock, and never unset or moved: a member's write after that keeps the first date.
create function public.profiles_play_fair_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.play_fair_at is not null then
    new.play_fair_at := old.play_fair_at;
  elsif new.play_fair_at is not null then
    new.play_fair_at := now();
  end if;
  return new;
end;
$$;
create trigger profiles_play_fair_guard before insert or update on public.profiles
  for each row execute function public.profiles_play_fair_guard();
