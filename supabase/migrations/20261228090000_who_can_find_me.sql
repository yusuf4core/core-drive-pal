-- Who can find me: anyone with my username, or nobody. And the Online Safety Act defaults for under 18s: every social
-- feature and messaging off, not findable, hidden in leagues. Must agree with socialDefaults in packages/core/src/squad.ts.

-- 1. Found by username search, or not. Existing friends, requests and an invite link the member shares still work.
alter table public.settings add column if not exists findable boolean not null default true;

create or replace function private.findable(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.findable from public.settings s where s.user_id = u), false);
$$;
revoke all on function private.findable(uuid) from public;
grant execute on function private.findable(uuid) to authenticated;

-- 2. New under 18s (and anyone with no date of birth) start with messages off and not findable, as well as Squad and
--    posts off and hidden in leagues.
create or replace function private.settings_by_age() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_minor(new.user_id) then
    new.squad_on := false;
    new.posts_on := false;
    new.messages_on := false;
    new.findable := false;
    new.hide_in_leagues := true;
  end if;
  return new;
end;
$$;

-- 3. Under 18s already here: not findable (a new setting, so nobody chose otherwise). Messages off for those who
--    never turned Squad on, so no choice a member made is undone.
update public.settings s set findable = false
from public.profiles p where p.id = s.user_id and private.is_minor(p.id);
update public.settings s set messages_on = false
where s.squad_on = false and private.is_minor(s.user_id);

-- 4. Search finds only members who can be found, or people already connected (friends and requests).
create or replace function public.search_members(term text) returns table (id uuid, first_name text, username text, avatar_path text, relation text)
language sql stable security definer set search_path = '' as $$
  select p.id, private.first_name(p.id), p.username, private.avatar(p.id), private.relation(auth.uid(), p.id)
  from public.profiles p
  where auth.uid() is not null and private.squad_on(auth.uid())
    and term ~ '^[A-Za-z0-9_]{3,20}$'
    and lower(p.username) like replace(lower(term), '_', '\_') || '%'
    and p.id <> auth.uid() and private.squad_on(p.id) and not private.blocked(auth.uid(), p.id)
    and (private.findable(p.id) or private.relation(auth.uid(), p.id) <> 'none')
    and (lower(p.username) = lower(term) or not private.is_minor(p.id))
  order by (lower(p.username) = lower(term)) desc, char_length(p.username), lower(p.username)
  limit 10;
$$;
