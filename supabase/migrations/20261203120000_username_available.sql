-- Case-insensitive exact username lookup for the username-check edge function.
-- The caller's own current username counts as available, so a user can keep their name.
create or replace function public.username_available(candidate text, for_user uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.profiles
    where lower(username) = lower(candidate) and (for_user is null or id <> for_user)
  );
$$;
revoke all on function public.username_available(text, uuid) from public, anon, authenticated;
grant execute on function public.username_available(text, uuid) to service_role;
