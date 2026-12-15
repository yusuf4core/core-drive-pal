-- Training together: up to 8 friends train at the same time, each logging on their own phone. The rules are
-- packages/core/src/together.ts; this keeps the same limits where nobody can get round them.
--
-- The host starts a session and shows a code (also as a QR code). Joining with the code is the only proof of being
-- together: no location is used or stored. Each member's row carries what the live strip shows (exercise and sets, or
-- time and distance), written through together_live, and Realtime sends the changes to the other members. Weights are
-- stored only when the member turned Show my weights on. Only members of a session can read it.
--
-- A member links the workout they log to the session; game-sync pays the training-together bonus from it (20 minutes
-- or more, once a day). Only adds tables, functions, a trigger and a Realtime publication entry.

create table public.together_sessions (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users (id) on delete cascade,
  code text not null check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  status text not null default 'open' check (status in ('open', 'ended')),
  -- Follow my workout: the host's session (a ProgrammeDay), for strength members to start with their own weights.
  follow jsonb,
  shared_rest boolean not null default false,
  -- The shared rest timer: everyone sees it count down to this.
  rest_until timestamptz,
  created_at timestamptz not null default now(),
  closes_at timestamptz not null default now() + interval '4 hours',
  ended_at timestamptz,
  check (follow is null or jsonb_typeof(follow) = 'object')
);
-- A code belongs to one open session at a time.
create unique index together_sessions_code_open on public.together_sessions (code) where status = 'open';
create index together_sessions_host on public.together_sessions (host_id);

create table public.together_members (
  session_id uuid not null references public.together_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  activity text not null check (activity in (
    'strength', 'run', 'walk', 'hike', 'ride', 'swim-open', 'swim-pool', 'row', 'spin', 'treadmill', 'yoga', 'pilates',
    'climbing', 'football', 'rugby', 'basketball', 'tennis', 'padel', 'squash', 'boxing', 'martial-arts', 'dance', 'hiit',
    'ski', 'snowboard', 'surf', 'other'
  )),
  show_weights boolean not null default false,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  -- Taken out by a block: they no longer see the session, and it no longer shows them.
  removed boolean not null default false,
  -- The workout they logged for it, once started. game-sync checks it is theirs and when it started.
  workout_id uuid,
  -- The live strip.
  exercise text check (char_length(exercise) <= 80),
  sets integer not null default 0 check (sets between 0 and 500),
  weight text check (char_length(weight) <= 20),
  elapsed_sec integer not null default 0 check (elapsed_sec between 0 and 86400),
  distance_m integer not null default 0 check (distance_m between 0 and 1000000),
  finished_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (session_id, user_id),
  check (show_weights or weight is null)
);
create index together_members_user on public.together_members (user_id);
create index together_members_workout on public.together_members (workout_id) where workout_id is not null;

-- Who was invited from a chat or a friend's card, so Train can show it.
create table public.together_invites (
  session_id uuid not null references public.together_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  invited_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (session_id, user_id)
);
create index together_invites_user on public.together_invites (user_id);

/* A session still open: not ended, and not past its 4 hours. */
create function private.together_open(s uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.together_sessions t where t.id = s and t.status = 'open' and t.closes_at > now());
$$;

/* In the session (joined, not taken out by a block), with Squad on. Members who left still see it, for the summary. */
create function private.in_together(u uuid, s uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.together_members m where m.session_id = s and m.user_id = u and not m.removed)
    and private.squad_on(u);
$$;

/* Members still training in it. */
create function private.together_size(s uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.together_members m where m.session_id = s and m.left_at is null and not m.removed;
$$;

/* The open session a member is training in, if any. */
create function private.together_current(u uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.session_id from public.together_members m join public.together_sessions t on t.id = m.session_id
  where m.user_id = u and m.left_at is null and not m.removed and t.status = 'open' and t.closes_at > now()
  order by m.joined_at desc limit 1;
$$;

/*
 * Why u cannot be in session s, as together.ts names it, or null when they can. In the same order as joinRefusal:
 * closed, full, blocked, Squad off, not friends (or group mates) with the host, then the under-18 rule: when the member
 * or anyone in it is under 18, they must be accepted friends with everyone in it.
 */
create function private.together_refusal(u uuid, s uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  host uuid;
  minor boolean;
begin
  select t.host_id into host from public.together_sessions t where t.id = s;
  if host is null or not private.together_open(s) then return 'closed'; end if;
  if exists (select 1 from public.together_members m where m.session_id = s and m.user_id = u and m.left_at is null and not m.removed) then return null; end if;
  if private.together_size(s) >= 8 then return 'full'; end if;
  if exists (select 1 from public.together_members m where m.session_id = s and m.user_id <> u and private.blocked(u, m.user_id)) then return 'blocked'; end if;
  if not private.squad_on(u) or private.suspended(u) then return 'squad-off'; end if;
  if u <> host and not (private.friends(u, host) or private.share_group(u, host)) then return 'not-friends'; end if;
  minor := private.is_minor(u) or exists (
    select 1 from public.together_members m where m.session_id = s and m.left_at is null and not m.removed and private.is_minor(m.user_id)
  );
  if minor and exists (
    select 1 from public.together_members m where m.session_id = s and m.user_id <> u and m.left_at is null and not m.removed
      and not private.friends(u, m.user_id)
  ) then return 'minor-friends'; end if;
  return null;
end;
$$;

/* A new code: 6 characters from the alphabet in together.ts, from a random UUID's bytes, unused by any open session. */
create function private.together_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea;
  made text;
begin
  loop
    b := uuid_send(gen_random_uuid());
    made := '';
    for i in 0..5 loop made := made || substr(alphabet, (get_byte(b, i) % 32) + 1, 1); end loop;
    exit when not exists (select 1 from public.together_sessions t where t.code = made and t.status = 'open');
  end loop;
  return made;
end;
$$;

alter table public.together_sessions enable row level security;
alter table public.together_members enable row level security;
alter table public.together_invites enable row level security;

-- Only members see a session and its live strip, and nobody they have blocked or who blocked them. No member writes
-- these tables directly: the functions below do every check.
create policy "Members: select" on public.together_sessions for select to authenticated
  using (private.in_together((select auth.uid()), id));
create policy "Members: select" on public.together_members for select to authenticated
  using (not removed and private.in_together((select auth.uid()), session_id)
    and (user_id = (select auth.uid()) or not private.blocked((select auth.uid()), user_id)));
create policy "Invited or inviter: select" on public.together_invites for select to authenticated
  using (user_id = (select auth.uid()) or invited_by = (select auth.uid()));

/* Start a session. The host picks their own activity, and whether others follow their workout and share a rest timer. */
create function public.start_together(what text, rest boolean default false, follow_day jsonb default null)
returns table (id uuid, code text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  s uuid;
  c text;
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not private.squad_on(me) or private.suspended(me) then raise exception 'together:squad-off' using errcode = 'P0001'; end if;
  if private.together_current(me) is not null then raise exception 'together:in-session' using errcode = 'P0001'; end if;
  c := private.together_code();
  insert into public.together_sessions (host_id, code, shared_rest, follow) values (me, c, coalesce(rest, false), follow_day)
    returning together_sessions.id into s;
  insert into public.together_members (session_id, user_id, activity) values (s, me, what);
  return query select s, c;
end;
$$;

/* Join with a code, typed or scanned. Returns the session. Joining again after leaving puts them back in. */
create function public.join_together(join_code text, what text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  s uuid;
  host uuid;
  why text;
  current_s uuid;
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select t.id, t.host_id into s, host from public.together_sessions t
    where t.code = upper(regexp_replace(coalesce(join_code, ''), '[\s-]', '', 'g')) and t.status = 'open' and t.closes_at > now();
  if s is null then raise exception 'together:no-code' using errcode = 'P0001'; end if;
  if exists (select 1 from public.together_members m where m.session_id = s and m.user_id = me and m.removed) then
    raise exception 'together:blocked' using errcode = '42501';
  end if;
  current_s := private.together_current(me);
  if current_s is not null and current_s <> s then raise exception 'together:in-session' using errcode = 'P0001'; end if;
  why := private.together_refusal(me, s);
  if why is not null then raise exception 'together:%', why using errcode = 'P0001'; end if;
  insert into public.together_members (session_id, user_id, activity) values (s, me, what)
  on conflict (session_id, user_id) do update set activity = excluded.activity, left_at = null, updated_at = now();
  delete from public.together_invites i where i.session_id = s and i.user_id = me;
  if host <> me and current_s is null then
    insert into public.notification_queue (user_id, kind, payload)
    values (host, 'nudge', jsonb_build_object('type', 'together_joined', 'session', s, 'from', me));
  end if;
  return s;
end;
$$;

/* Invite a friend (or group mate) from a chat or their card: queued as a push, and shown on their Train tab. */
create function public.invite_together(s uuid, friend uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  why text;
  c text;
begin
  if me is null or not exists (select 1 from public.together_members m where m.session_id = s and m.user_id = me and m.left_at is null and not m.removed) then
    raise exception 'together:closed' using errcode = '42501';
  end if;
  if friend is null or friend = me or not (private.friends(me, friend) or private.share_group(me, friend)) then
    raise exception 'together:not-friends' using errcode = '42501';
  end if;
  why := private.together_refusal(friend, s);
  if why is not null then raise exception 'together:%', why using errcode = 'P0001'; end if;
  select t.code into c from public.together_sessions t where t.id = s;
  insert into public.together_invites (session_id, user_id, invited_by) values (s, friend, me) on conflict do nothing;
  if found then
    insert into public.notification_queue (user_id, kind, payload)
    values (friend, 'nudge', jsonb_build_object('type', 'together_invite', 'session', s, 'code', c, 'from', me));
  end if;
end;
$$;

/* Leave early. The workout they logged still counts. When the host ends it, or everyone has left, it ends for all. */
create function public.leave_together(s uuid, end_for_all boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  update public.together_members m set left_at = coalesce(m.left_at, now()), updated_at = now() where m.session_id = s and m.user_id = me;
  if (end_for_all and exists (select 1 from public.together_sessions t where t.id = s and t.host_id = me)) or private.together_size(s) = 0 then
    update public.together_sessions t set status = 'ended', ended_at = coalesce(t.ended_at, now()), rest_until = null where t.id = s;
    delete from public.together_invites i where i.session_id = s;
  end if;
end;
$$;

/* The member's own line on the live strip. A weight is kept only when they chose to show it. */
create function public.together_live(
  s uuid, exercise_now text default null, sets_done integer default 0, weight_now text default null,
  elapsed integer default 0, distance integer default 0, done boolean default false, show_weight boolean default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  update public.together_members m set
    show_weights = coalesce(show_weight, m.show_weights),
    exercise = left(exercise_now, 80),
    sets = greatest(0, least(500, coalesce(sets_done, 0))),
    weight = case when coalesce(show_weight, m.show_weights) then left(weight_now, 20) end,
    elapsed_sec = greatest(0, least(86400, coalesce(elapsed, 0))),
    distance_m = greatest(0, least(1000000, coalesce(distance, 0))),
    finished_at = case when done then coalesce(m.finished_at, now()) end,
    updated_at = now()
  where m.session_id = s and m.user_id = me and not m.removed;
  if not found then raise exception 'together:closed' using errcode = '42501'; end if;
end;
$$;

/* The workout the member logs for the session. Only their own counts: game-sync reads it from their own workouts. */
create function public.link_together_workout(s uuid, w uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if exists (select 1 from public.workouts x where x.id = w and x.user_id <> me) then raise exception 'Not your workout.' using errcode = '42501'; end if;
  update public.together_members m set workout_id = w, updated_at = now() where m.session_id = s and m.user_id = me and not m.removed;
  if not found then raise exception 'together:closed' using errcode = '42501'; end if;
end;
$$;

/* The shared rest timer: any member starts it, everyone sees it. Up to 10 minutes; 0 stops it. */
create function public.together_rest(s uuid, seconds integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.in_together(auth.uid(), s) then raise exception 'together:closed' using errcode = '42501'; end if;
  update public.together_sessions t set rest_until = case when seconds > 0 then now() + make_interval(secs => least(seconds, 600)) end
  where t.id = s and t.shared_rest and t.status = 'open';
end;
$$;

/* The session with everyone in it, for the start screen, live strip and summary. Each member's workout time and
 * distance come from their linked workout once it is finished, and Strava cardio says only that it is from Strava. */
create function public.together_session(s uuid)
returns table (
  user_id uuid, first_name text, avatar text, activity text, me boolean, host boolean, left_at timestamptz,
  exercise text, sets integer, weight text, elapsed_sec integer, distance_m integer, finished boolean,
  workout_id uuid, workout_sec integer, workout_m integer, source text
)
language sql stable security definer set search_path = '' as $$
  select m.user_id, private.first_name(m.user_id), private.avatar(m.user_id), m.activity, m.user_id = auth.uid(), m.user_id = t.host_id,
    m.left_at, m.exercise, m.sets, m.weight, m.elapsed_sec, m.distance_m, m.finished_at is not null,
    w.id,
    case when c.id is not null then c.duration_sec when w.finished_at is not null then w.duration_min * 60 end,
    case when c.id is not null then round(c.distance_km * 1000)::int end,
    c.source::text
  from public.together_members m
  join public.together_sessions t on t.id = m.session_id
  left join public.workouts w on w.id = m.workout_id and w.user_id = m.user_id
  left join lateral (select * from public.cardio_sessions x where x.workout_id = w.id order by x.created_at desc limit 1) c on true
  where m.session_id = s and not m.removed and private.in_together(auth.uid(), s)
    and (m.user_id = auth.uid() or not private.blocked(auth.uid(), m.user_id))
  order by m.joined_at;
$$;

/* The member's open session (to rejoin the strip after a restart) and open invites, for Train. */
create function public.my_together()
returns table (session_id uuid, code text, host_name text, invited boolean, follow jsonb, shared_rest boolean, rest_until timestamptz, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select t.id, t.code, private.first_name(t.host_id), false, t.follow, t.shared_rest, t.rest_until, t.created_at
  from public.together_sessions t where t.id = private.together_current(auth.uid())
  union all
  select t.id, t.code, private.first_name(i.invited_by), true, null::jsonb, false, null::timestamptz, i.created_at
  from public.together_invites i join public.together_sessions t on t.id = i.session_id
  where i.user_id = auth.uid() and t.status = 'open' and t.closes_at > now() and not private.blocked(auth.uid(), i.invited_by)
    and private.together_current(auth.uid()) is distinct from t.id;
$$;

/*
 * "Trained with Sam and 2 others" for workouts the reader may see: their own, a friend's or a group mate's. Names are
 * given only for the reader and their friends; everyone else is counted.
 */
create function public.together_labels(workout_ids uuid[])
returns table (workout_id uuid, names text[], others integer)
language sql stable security definer set search_path = '' as $$
  select m.workout_id,
    coalesce(array_agg(case when o.user_id = auth.uid() then 'you' else private.first_name(o.user_id) end order by o.joined_at)
      filter (where o.user_id = auth.uid() or private.friends(auth.uid(), o.user_id)), '{}'),
    count(o.user_id)::int
  from public.together_members m
  join public.together_members o on o.session_id = m.session_id and o.user_id <> m.user_id and not o.removed
  where m.workout_id = any (workout_ids) and not m.removed
    and (m.user_id = auth.uid() or private.friends(auth.uid(), m.user_id) or private.share_group(auth.uid(), m.user_id))
  group by m.workout_id;
$$;

/* A block takes the blocked member out of any open session they share (the blocker, if the blocked member is the host),
 * and drops invites between them. */
create function private.block_leaves_together() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.together_members m set removed = true, left_at = coalesce(m.left_at, now()), weight = null, updated_at = now()
  from public.together_sessions t
  where t.id = m.session_id and t.status = 'open'
    and m.user_id = case when t.host_id = new.blocked_id then new.user_id else new.blocked_id end
    and exists (select 1 from public.together_members a where a.session_id = t.id and a.user_id = new.user_id)
    and exists (select 1 from public.together_members b where b.session_id = t.id and b.user_id = new.blocked_id);
  delete from public.together_invites i
  where (i.user_id = new.blocked_id and i.invited_by = new.user_id) or (i.user_id = new.user_id and i.invited_by = new.blocked_id);
  return new;
end;
$$;
create trigger blocks_leave_together after insert on public.blocks for each row execute function private.block_leaves_together();

/* Close sessions past their 4 hours, hourly. */
create function private.close_together() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  update public.together_sessions t set status = 'ended', ended_at = t.closes_at, rest_until = null where t.status = 'open' and t.closes_at <= now();
  get diagnostics n = row_count;
  delete from public.together_invites i using public.together_sessions t where t.id = i.session_id and t.status = 'ended';
  return n;
end;
$$;
select cron.schedule('together-close', '20 * * * *', $$select private.close_together()$$);

alter publication supabase_realtime add table public.together_members, public.together_sessions;

do $$
declare
  f text;
begin
  foreach f in array array[
    'start_together(text, boolean, jsonb)', 'join_together(text, text)', 'invite_together(uuid, uuid)', 'leave_together(uuid, boolean)',
    'together_live(uuid, text, integer, text, integer, integer, boolean, boolean)', 'link_together_workout(uuid, uuid)',
    'together_rest(uuid, integer)', 'together_session(uuid)', 'my_together()', 'together_labels(uuid[])'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

revoke all on function private.together_open(uuid), private.in_together(uuid, uuid), private.together_size(uuid), private.together_current(uuid),
  private.together_refusal(uuid, uuid), private.together_code(), private.block_leaves_together(), private.close_together()
  from public, anon, authenticated;
grant execute on function private.in_together(uuid, uuid) to authenticated, service_role;
grant execute on function private.together_open(uuid), private.together_size(uuid), private.together_current(uuid), private.together_refusal(uuid, uuid),
  private.together_code(), private.close_together() to service_role;
