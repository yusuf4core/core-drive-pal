-- Squad part 2, challenges: a week-long challenge for a group, or for a member and up to 5 friends, from the short
-- list in packages/core/src/challenges.ts. Progress is a count and nothing more: game-sync works it out from the
-- member's own logs and writes it here, and a finish earns a small XP award through the replay.

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  challenge text not null check (challenge in ('hydration-5', 'workouts-3', 'energy-5', 'recovery-5', 'perfect-2', 'cores-20', 'steps-10k')),
  -- A group's challenge, or friends' when there is no group.
  group_id uuid references public.groups (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now(),
  check (ends_on = starts_on + 6)
);
create index challenges_group on public.challenges (group_id) where group_id is not null;

create table public.challenge_members (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'joined')),
  -- Written by game-sync only.
  progress integer not null default 0 check (progress >= 0),
  finished_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create index challenge_members_user on public.challenge_members (user_id);

-- Who is in a challenge, joined or asked. Security definer, so a policy can ask without reading the rows behind it.
create function private.in_challenge(u uuid, c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.challenge_members m where m.challenge_id = c and m.user_id = u) and private.squad_on(u);
$$;
/* A member can see a challenge they are in, or one in a group they belong to. */
create function private.challenge_shown(u uuid, c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.in_challenge(u, c) or exists (select 1 from public.challenges x where x.id = c and x.group_id is not null and private.in_group(u, x.group_id));
$$;

-- Row level security: members read challenges they can see and the people in them, never anyone blocked. Every write
-- goes through the functions below or game-sync.
do $$
declare
  t text;
begin
  foreach t in array array['challenges', 'challenge_members'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end;
$$;
create policy "Shown challenges: select" on public.challenges for select to authenticated
  using (private.challenge_shown((select auth.uid()), id));
create policy "Shown challenges: select" on public.challenge_members for select to authenticated
  using (private.challenge_shown((select auth.uid()), challenge_id) and not private.blocked((select auth.uid()), user_id));

/* The UK date today. */
create function private.uk_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/London')::date;
$$;

/*
 * Starts a challenge today, for a group (everyone in it is asked) or for friends (up to 5). The starter is in it.
 * Three a week per member. Steps waits for health data.
 */
create function public.start_challenge(what text, g uuid default null, friends uuid[] default '{}') returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  c uuid;
  today date := private.uk_today();
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not private.squad_on(me) then raise exception 'Turn Squad on first.' using errcode = 'P0001'; end if;
  if private.suspended(me) then raise exception 'Your Squad account is paused for now.' using errcode = 'P0001'; end if;
  if what not in ('hydration-5', 'workouts-3', 'energy-5', 'recovery-5', 'perfect-2', 'cores-20') then
    raise exception 'That challenge isn’t available yet.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.challenges x where x.created_by = me and x.created_at > now() - interval '7 days') >= 3 then
    raise exception 'You’ve started 3 challenges this week. Try again next week.' using errcode = 'P0001';
  end if;
  if g is not null then
    if not private.in_group(me, g) then raise exception 'You’re not in that group.' using errcode = '42501'; end if;
    if exists (select 1 from public.challenges x where x.group_id = g and x.challenge = what and x.ends_on >= today) then
      raise exception 'That group already has this challenge on.' using errcode = 'P0001';
    end if;
  else
    if coalesce(array_length(friends, 1), 0) = 0 then raise exception 'Pick at least one friend.' using errcode = 'P0001'; end if;
    if array_length(friends, 1) > 5 then raise exception 'Up to 5 friends in a challenge.' using errcode = 'P0001'; end if;
    if exists (select 1 from unnest(friends) f where not private.friends(me, f)) then raise exception 'You can only challenge friends.' using errcode = '42501'; end if;
  end if;

  insert into public.challenges (challenge, group_id, created_by, starts_on, ends_on) values (what, g, me, today, today + 6) returning id into c;
  insert into public.challenge_members (challenge_id, user_id, status) values (c, me, 'joined');
  if g is not null then
    insert into public.challenge_members (challenge_id, user_id)
    select c, m.user_id from public.group_members m where m.group_id = g and m.user_id <> me and private.squad_on(m.user_id) on conflict do nothing;
  else
    insert into public.challenge_members (challenge_id, user_id) select c, f from unnest(friends) f where f <> me on conflict do nothing;
  end if;
  insert into public.notification_queue (user_id, kind, payload)
  select m.user_id, 'challenge', jsonb_build_object('challenge', c, 'what', what, 'from', me) from public.challenge_members m where m.challenge_id = c and m.user_id <> me;
  return c;
end;
$$;

/* Joins a challenge the member was asked into, or one in their group, while it is still on. */
create function public.join_challenge(c uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  x public.challenges;
begin
  select * into x from public.challenges y where y.id = c;
  if x.id is null or not private.challenge_shown(me, c) then raise exception 'That challenge isn’t there any more.' using errcode = 'P0002'; end if;
  if x.ends_on < private.uk_today() then raise exception 'That challenge has ended.' using errcode = 'P0001'; end if;
  if private.suspended(me) then raise exception 'Your Squad account is paused for now.' using errcode = 'P0001'; end if;
  insert into public.challenge_members (challenge_id, user_id, status) values (c, me, 'joined')
  on conflict (challenge_id, user_id) do update set status = 'joined', joined_at = now() where public.challenge_members.status = 'invited';
  return true;
end;
$$;

/* Declines an invite, or leaves. A finish already earned stays earned. */
create function public.leave_challenge(c uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.challenge_members where challenge_id = c and user_id = auth.uid() and finished_at is null;
$$;

/* The member's challenges and invites, newest first, each with everyone's progress. Ended ones stay for a week. */
create function public.my_challenges()
returns table (id uuid, challenge text, group_id uuid, group_name text, starts_on date, ends_on date, status text, progress integer, finished_at timestamptz, people jsonb)
language sql stable security definer set search_path = '' as $$
  select x.id, x.challenge, x.group_id, g.name, x.starts_on, x.ends_on, coalesce(me.status, 'open'), coalesce(me.progress, 0), me.finished_at,
    coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'firstName', private.first_name(m.user_id), 'avatarPath', private.avatar(m.user_id),
        'progress', m.progress, 'finishedAt', m.finished_at, 'me', m.user_id = auth.uid()))
      from public.challenge_members m where m.challenge_id = x.id and m.status = 'joined' and not private.blocked(auth.uid(), m.user_id)), '[]')
  from public.challenges x
  left join public.groups g on g.id = x.group_id
  left join public.challenge_members me on me.challenge_id = x.id and me.user_id = auth.uid()
  where private.challenge_shown(auth.uid(), x.id) and x.ends_on >= private.uk_today() - 7 and (g.id is null or g.removed_at is null)
    and (x.group_id is not null or not private.blocked(auth.uid(), x.created_by))
  order by x.ends_on < private.uk_today(), x.created_at desc;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['start_challenge(text, uuid, uuid[])', 'join_challenge(uuid)', 'leave_challenge(uuid)', 'my_challenges()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

revoke all on function private.in_challenge(uuid, uuid), private.challenge_shown(uuid, uuid), private.uk_today() from public, anon, authenticated;
grant execute on function private.in_challenge(uuid, uuid), private.challenge_shown(uuid, uuid), private.uk_today() to authenticated, service_role;
