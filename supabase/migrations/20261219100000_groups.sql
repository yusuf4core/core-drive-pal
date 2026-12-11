-- Squad part 2, groups: up to 20 members, made with a name, description and colour, joined by invite code or link
-- or from a friend's invite. Members see each other's first name, level, streak and weekly XP, and nothing more.
-- Names and descriptions are the owner's own words, so only the squad edge function writes them, after its checks.
-- The rules match packages/core/src/groups.ts.

-- 1. Tables.
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  description text not null default '' check (char_length(description) <= 200),
  colour text not null default '#5802ae' check (colour in ('#5802ae', '#006699', '#0f766e', '#b84400', '#a3195b', '#3d4fb8', '#3f7a1f', '#8a5a00')),
  invite_code text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  -- What checked the words: 'basic' (the word filter only) or 'ai'.
  moderation text not null default 'basic',
  -- Taken down by a moderator.
  removed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);
create index group_members_user on public.group_members (user_id);
-- One owner at a time.
create unique index group_members_owner on public.group_members (group_id) where role = 'owner';

/* A friend asked someone in. They accept or decline. */
create table public.group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  from_id uuid not null references auth.users (id) on delete cascade,
  to_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (group_id, to_id)
);
create index group_invites_to on public.group_invites (to_id);

/* Each 48-hour window, once per group: who led it, or nobody. game-sync turns a win into XP for the winner. */
create table public.group_leader_awards (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  window_start timestamptz not null,
  window_end timestamptz not null,
  xp integer not null default 0,
  group_name text not null default '',
  created_at timestamptz not null default now(),
  unique (group_id, window_end)
);
create index group_leader_awards_user on public.group_leader_awards (user_id) where user_id is not null;

-- 2. Invite codes: 8 letters and digits with no look-alikes, like friend codes.
create function private.new_group_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea;
  code text;
begin
  loop
    bytes := extensions.gen_random_bytes(8);
    select string_agg(substr(letters, get_byte(bytes, i) % 32 + 1, 1), '' order by i) into code from generate_series(0, 7) i;
    exit when not exists (select 1 from public.groups g where g.invite_code = code);
  end loop;
  return code;
end;
$$;
create function private.keep_group_code() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.invite_code := case when tg_op = 'INSERT' then private.new_group_code() else old.invite_code end;
  return new;
end;
$$;
create trigger groups_invite_code before insert or update on public.groups for each row execute function private.keep_group_code();

-- 3. Who is in what. Security definer, so a policy can ask without the member reading the rows behind it.
create function private.in_group(u uuid, g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members m where m.group_id = g and m.user_id = u) and private.squad_on(u);
$$;
create function private.group_owner(u uuid, g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members m where m.group_id = g and m.user_id = u and m.role = 'owner');
$$;
/* Two members who share a group, both with Squad on and no block between them. */
create function private.share_group(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select a <> b and exists (
    select 1 from public.group_members x join public.group_members y on y.group_id = x.group_id
    join public.groups g on g.id = x.group_id and g.removed_at is null
    where x.user_id = a and y.user_id = b
  ) and private.squad_on(a) and private.squad_on(b) and not private.blocked(a, b);
$$;
create function private.group_size(g uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.group_members m where m.group_id = g;
$$;

-- 4. Leaving. Ownership passes to the longest-standing member; the last one out deletes the group. This runs however a
-- membership ends: leaving, being removed, or an account being deleted.
create function private.after_member_leaves() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  next_owner uuid;
begin
  if not exists (select 1 from public.groups g where g.id = old.group_id) then return null; end if;
  if not exists (select 1 from public.group_members m where m.group_id = old.group_id) then
    delete from public.groups where id = old.group_id;
    return null;
  end if;
  if not exists (select 1 from public.group_members m where m.group_id = old.group_id and m.role = 'owner') then
    select m.user_id into next_owner from public.group_members m where m.group_id = old.group_id order by m.joined_at, m.user_id limit 1;
    update public.group_members set role = 'owner' where group_id = old.group_id and user_id = next_owner;
  end if;
  return null;
end;
$$;
create trigger group_members_after_leave after delete on public.group_members for each row execute function private.after_member_leaves();

-- 5. Group leader. 48-hour windows end at 09:00 UK time every other day, counted from Wednesday 2 December 2026, so a
-- clock change makes one 47 or 49 hours (groupLeaderWindow in packages/core/src/game.ts).
create function private.leader_window(at timestamptz default now(), out starts_at timestamptz, out ends_at timestamptz)
language plpgsql stable set search_path = '' as $$
declare
  anchor constant date := date '2026-12-02';
  idx integer := floor(((at at time zone 'Europe/London')::date - anchor) / 2.0);
begin
  if at < ((anchor + idx * 2)::timestamp + time '09:00') at time zone 'Europe/London' then idx := idx - 1; end if;
  starts_at := ((anchor + idx * 2)::timestamp + time '09:00') at time zone 'Europe/London';
  ends_at := ((anchor + (idx + 1) * 2)::timestamp + time '09:00') at time zone 'Europe/London';
end;
$$;

/* Each member's XP inside a window, counting only what they earned after joining. A Group leader bonus never counts. */
create function private.leader_standings(g uuid, w_start timestamptz, w_end timestamptz)
returns table (user_id uuid, xp integer, reached_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.user_id, coalesce(sum(e.xp), 0)::integer, max(e.occurred_at)
  from public.group_members m
  left join public.xp_events e on e.user_id = m.user_id and e.type <> 'group_leader' and e.xp > 0
    and e.occurred_at >= greatest(w_start, m.joined_at) and e.occurred_at < w_end
  where m.group_id = g
  group by m.user_id
  order by 2 desc, 3 nulls last, 1;
$$;

/* Settles the window that ended last, once. Nobody wins on 0 XP, and a group of one has no leader. */
create function private.settle_group_leader(g uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  w record;
  top record;
  gname text;
begin
  -- The window before the one running now.
  select * into w from private.leader_window((select x.starts_at from private.leader_window() x) - interval '1 second') x;
  if exists (select 1 from public.group_leader_awards a where a.group_id = g and a.window_end = w.ends_at) then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(g::text || w.ends_at::text, 3));
  if exists (select 1 from public.group_leader_awards a where a.group_id = g and a.window_end = w.ends_at) then return; end if;
  select name into gname from public.groups where id = g;
  if gname is null then return; end if;
  if (select count(*) from public.group_members m where m.group_id = g and m.joined_at < w.ends_at) < 2 then
    insert into public.group_leader_awards (group_id, user_id, window_start, window_end, xp, group_name) values (g, null, w.starts_at, w.ends_at, 0, gname);
    return;
  end if;
  select * into top from private.leader_standings(g, w.starts_at, w.ends_at) s limit 1;
  insert into public.group_leader_awards (group_id, user_id, window_start, window_end, xp, group_name)
  values (g, case when top.xp > 0 then top.user_id end, w.starts_at, w.ends_at, coalesce(top.xp, 0), gname);
  if top.xp > 0 then perform private.queue_notification(top.user_id, 'group_leader', jsonb_build_object('group', g)); end if;
end;
$$;

/* The hourly job: every group's last window, settled once. */
create function private.settle_group_leaders() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  g uuid;
  n integer := 0;
begin
  for g in select id from public.groups where removed_at is null loop
    perform private.settle_group_leader(g);
    n := n + 1;
  end loop;
  return n;
end;
$$;
create function public.settle_group_leaders() returns integer
language sql security definer set search_path = '' as $$ select private.settle_group_leaders(); $$;
revoke all on function public.settle_group_leaders() from public, anon, authenticated;
grant execute on function public.settle_group_leaders() to service_role;
select cron.schedule('group-leaders', '5 * * * *', $$select public.settle_group_leaders()$$);

/* Whoever led the last window wears the crown until this one closes. */
create function private.group_leader_now(g uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select a.user_id from public.group_leader_awards a
  where a.group_id = g and a.window_end = (select x.starts_at from private.leader_window() x);
$$;

-- 6. Posts can be shared with Groups: everyone who shares a group with the author.
alter table public.posts drop constraint posts_visibility_check;
alter table public.posts add constraint posts_visibility_check check (visibility in ('friends', 'groups', 'private'));
drop policy "Own and friends: select" on public.posts;
create policy "Own, friends and groups: select" on public.posts for select to authenticated
  using (
    (select auth.uid()) = user_id
    or (removed_at is null and private.posts_shown(user_id) and (
      (visibility = 'friends' and private.friends((select auth.uid()), user_id))
      or (visibility = 'groups' and private.share_group((select auth.uid()), user_id))
    ))
  );

-- New things to tell members about, once notifications are built.
alter table public.notification_queue drop constraint notification_queue_kind_check;
alter table public.notification_queue add constraint notification_queue_kind_check
  check (kind in ('friend_request', 'friend_accepted', 'nudge', 'comment', 'league_result', 'group_invite', 'group_joined', 'group_leader', 'message', 'challenge', 'warning'));

-- 7. Row level security. Groups are read by their members and by anyone invited. Everything else goes through the
-- functions below or the squad edge function.
do $$
declare
  t text;
begin
  foreach t in array array['groups', 'group_members', 'group_invites', 'group_leader_awards'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end;
$$;

create policy "Members and invited: select" on public.groups for select to authenticated
  using (removed_at is null and (private.in_group((select auth.uid()), id) or exists (select 1 from public.group_invites i where i.group_id = groups.id and i.to_id = (select auth.uid()))));

-- Members see each other, except anyone with a block between them.
create policy "Fellow members: select" on public.group_members for select to authenticated
  using (private.in_group((select auth.uid()), group_id) and not private.blocked((select auth.uid()), user_id));

grant delete on public.group_invites to authenticated;
create policy "Sent or received: select" on public.group_invites for select to authenticated
  using ((select auth.uid()) = to_id or ((select auth.uid()) = from_id and private.in_group(from_id, group_id)));
-- Declining is deleting. The sender can take an invite back.
create policy "Sent or received: delete" on public.group_invites for delete to authenticated
  using ((select auth.uid()) in (to_id, from_id));

create policy "Own and fellow members: select" on public.group_leader_awards for select to authenticated
  using ((select auth.uid()) = user_id or private.in_group((select auth.uid()), group_id));

-- 8. What the app calls.

/* A group as its invite code shows it, before joining. */
create function public.group_by_code(code text) returns table (id uuid, name text, description text, colour text, members integer, is_member boolean)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name, g.description, g.colour, private.group_size(g.id), exists (select 1 from public.group_members m where m.group_id = g.id and m.user_id = auth.uid())
  from public.groups g
  where auth.uid() is not null and private.squad_on(auth.uid()) and g.invite_code = upper(regexp_replace(code, '[\s-]', '', 'g')) and g.removed_at is null;
$$;

/* Joins a group, by its code or an invite. The same lock for both, so a group never goes past 20. */
create function private.join_group(me uuid, g uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not private.squad_on(me) then raise exception 'Turn Squad on first.' using errcode = 'P0001'; end if;
  if private.suspended(me) then
    raise exception 'Your Squad account is paused for now.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(g::text, 4));
  if not exists (select 1 from public.groups x where x.id = g and x.removed_at is null) then raise exception 'That group isn’t there any more.' using errcode = 'P0002'; end if;
  if exists (select 1 from public.group_members m where m.group_id = g and m.user_id = me) then return; end if;
  if private.group_size(g) >= 20 then raise exception 'That group is full. It has 20 of 20.' using errcode = 'P0001'; end if;
  if (select count(*) from public.group_members m where m.user_id = me) >= 10 then raise exception 'You’re in 10 groups already. Leave one to join another.' using errcode = 'P0001'; end if;
  insert into public.group_members (group_id, user_id) values (g, me);
  delete from public.group_invites where group_id = g and to_id = me;
  insert into public.notification_queue (user_id, kind, payload)
  select m.user_id, 'group_joined', jsonb_build_object('group', g, 'from', me) from public.group_members m where m.group_id = g and m.role = 'owner' and m.user_id <> me;
end;
$$;

create function public.join_group_by_code(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  g uuid;
begin
  select x.id into g from public.groups x where x.invite_code = upper(regexp_replace(code, '[\s-]', '', 'g')) and x.removed_at is null;
  if g is null then raise exception 'We couldn’t find that group. Check the code.' using errcode = 'P0002'; end if;
  perform private.join_group(auth.uid(), g);
  return g;
end;
$$;

create function public.accept_group_invite(g uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.group_invites i where i.group_id = g and i.to_id = auth.uid()) then return false; end if;
  perform private.join_group(auth.uid(), g);
  return true;
end;
$$;

/* Asks a friend in. Only friends, only members, and never past 20 with the invites still out. */
create function public.invite_to_group(g uuid, friend uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if not private.in_group(me, g) then raise exception 'You’re not in that group.' using errcode = '42501'; end if;
  if not private.friends(me, friend) then raise exception 'You can only invite friends.' using errcode = '42501'; end if;
  if exists (select 1 from public.group_members m where m.group_id = g and m.user_id = friend) then return false; end if;
  if private.group_size(g) >= 20 then raise exception 'That group is full. It has 20 of 20.' using errcode = 'P0001'; end if;
  if (select count(*) from public.group_invites i where i.from_id = me and i.created_at > now() - interval '1 day') >= 30 then
    raise exception 'That’s a lot of invites for one day. Try again tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.group_invites (group_id, from_id, to_id) values (g, me, friend) on conflict (group_id, to_id) do nothing;
  if found then perform private.queue_notification(friend, 'group_invite', jsonb_build_object('group', g, 'from', me)); end if;
  return true;
end;
$$;

create function public.leave_group(g uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.group_members where group_id = g and user_id = auth.uid();
$$;

/* Owners remove members. */
create function public.remove_group_member(g uuid, member uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.group_owner(auth.uid(), g) then raise exception 'Only the owner can remove members.' using errcode = '42501'; end if;
  if member = auth.uid() then return false; end if;
  delete from public.group_members where group_id = g and user_id = member;
  return found;
end;
$$;

/* The member's groups, and invites waiting for them. */
create function public.my_groups()
returns table (id uuid, name text, description text, colour text, invite_code text, members integer, role text, joined_at timestamptz, leader_id uuid, leader_name text, invited_by text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name, g.description, g.colour, g.invite_code, private.group_size(g.id), m.role, m.joined_at,
    l.leader, case when l.leader is not null and not private.blocked(auth.uid(), l.leader) then private.first_name(l.leader) end, null::text
  from public.group_members m join public.groups g on g.id = m.group_id
  left join lateral (select private.group_leader_now(g.id) as leader) l on true
  where m.user_id = auth.uid() and g.removed_at is null and private.squad_on(auth.uid())
  union all
  select g.id, g.name, g.description, g.colour, null, private.group_size(g.id), 'invited', i.created_at, null, null, private.first_name(i.from_id)
  from public.group_invites i join public.groups g on g.id = i.group_id
  where i.to_id = auth.uid() and g.removed_at is null and private.squad_on(auth.uid()) and not private.blocked(auth.uid(), i.from_id)
  order by 8 desc;
$$;

/*
 * A group's page: its members with first name, level, streak and this week's XP, and who leads it. Settles the last
 * Group leader window first, in case the hourly job has not.
 */
create function public.group_detail(g uuid)
returns table (user_id uuid, first_name text, username text, avatar_path text, role text, joined_at timestamptz, level smallint, streak integer, weekly_xp integer, is_leader boolean, is_me boolean, is_friend boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if not private.in_group(auth.uid(), g) then return; end if;
  perform private.settle_group_leader(g);
  return query
  select m.user_id, private.first_name(m.user_id), private.username(m.user_id), private.avatar(m.user_id), m.role, m.joined_at,
    coalesce(s.level, 1::smallint), coalesce(private.streak_now(m.user_id), 0),
    case when s.week_key = private.uk_week() then s.weekly_xp else 0 end,
    m.user_id is not distinct from private.group_leader_now(g), m.user_id = auth.uid(), private.friends(auth.uid(), m.user_id)
  from public.group_members m
  left join public.game_state s on s.user_id = m.user_id
  where m.group_id = g and not private.blocked(auth.uid(), m.user_id);
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['group_by_code(text)', 'join_group_by_code(text)', 'accept_group_invite(uuid)', 'invite_to_group(uuid, uuid)', 'leave_group(uuid)', 'remove_group_member(uuid, uuid)', 'my_groups()', 'group_detail(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.blocked(uuid, uuid), private.squad_on(uuid), private.is_minor(uuid), private.friends(uuid, uuid), private.posts_shown(uuid),
  private.first_name(uuid), private.username(uuid), private.avatar(uuid), private.uk_week(timestamptz), private.streak_now(uuid), private.suspended(uuid), private.is_admin(uuid),
  private.in_group(uuid, uuid), private.group_owner(uuid, uuid), private.share_group(uuid, uuid), private.group_size(uuid) to authenticated, service_role;
