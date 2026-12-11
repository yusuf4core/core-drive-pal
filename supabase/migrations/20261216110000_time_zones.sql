-- The member's time zone, for the day a log counts for and the 3am streak grace.
-- time_zone is where they are now, as their phone says. time_zones is where they have been: [{ zone, from }], written
-- only by the trigger below, so a journey never changes which day an older log counted for.
alter table public.profiles add column time_zone text not null default 'Europe/London';
alter table public.profiles add column time_zones jsonb not null default '[]';

create or replace function public.keep_time_zones() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.time_zone = old.time_zone then
    new.time_zones := old.time_zones;
    return new;
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'Unknown time zone' using errcode = 'check_violation';
  end if;
  if tg_op = 'INSERT' then
    new.time_zones := jsonb_build_array(jsonb_build_object('zone', new.time_zone, 'from', '1970-01-01T00:00:00Z'));
  else
    -- The newest 60 moves are plenty, and the first entry always stays.
    new.time_zones := (
      select jsonb_agg(e order by n) from (
        select e, n, count(*) over () as total
        from jsonb_array_elements(
          case when jsonb_array_length(old.time_zones) = 0 then jsonb_build_array(jsonb_build_object('zone', old.time_zone, 'from', '1970-01-01T00:00:00Z')) else old.time_zones end
          || jsonb_build_array(jsonb_build_object('zone', new.time_zone, 'from', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')))
        ) with ordinality as t(e, n)
      ) x where n = 1 or n > total - 60
    );
  end if;
  return new;
end;
$$;
revoke all on function public.keep_time_zones() from public, anon, authenticated;
create trigger profiles_keep_time_zones before insert or update on public.profiles for each row execute function public.keep_time_zones();

-- Sleep now closes Recovery for XP, so the server says when it was logged. An edit counts from when it was made.
create or replace function public.sleep_timestamps() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  new.created_at := case when tg_op = 'INSERT' then now() else old.created_at end;
  new.updated_at := now();
  return new;
end;
$$;
create trigger sleep_logs_stamps before insert or update on public.sleep_logs for each row execute function public.sleep_timestamps();
