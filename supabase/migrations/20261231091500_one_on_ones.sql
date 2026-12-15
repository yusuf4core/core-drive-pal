-- 1v1 challenges: one member against one friend, for 7 days from the day the friend accepts. The rules are
-- packages/core/src/one-on-one.ts; this keeps the same limits where nobody can get round them.
--
-- Each side's score is a count and nothing more: game-sync works it out from that member's own logs and writes it to
-- one_on_one_scores. The hourly job expires invites after 48 hours, queues the halfway push, and settles the result once
-- the 7 days and 36 hours for late logs are over. game-sync then gives the XP: the finish award to both, the win award
-- to the winner. Only the two people in a 1v1 can see it.

create table public.one_on_ones (
  id uuid primary key default gen_random_uuid(),
  metric text not null check (metric in ('cores', 'workouts', 'perfect-days', 'steps')),
  challenger_id uuid not null references auth.users (id) on delete cascade,
  opponent_id uuid not null references auth.users (id) on delete cascade,
  -- invited, then live once accepted, then settled. Or declined, expired (48 hours unanswered) or cancelled (withdrawn,
  -- or a block between the two).
  status text not null default 'invited' check (status in ('invited', 'live', 'settled', 'declined', 'expired', 'cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '48 hours',
  accepted_at timestamptz,
  starts_on date,
  ends_on date,
  -- When the halfway push was queued, so it goes once.
  halfway_at timestamptz,
  settled_at timestamptz,
  -- Null when settled as a draw.
  winner_id uuid references auth.users (id) on delete set null,
  ended_at timestamptz,
  check (challenger_id <> opponent_id),
  check (ends_on = starts_on + 6),
  check (status not in ('live', 'settled') or (accepted_at is not null and starts_on is not null)),
  check (status <> 'settled' or settled_at is not null)
);
-- One open invite or running 1v1 per pair, whoever asked.
create unique index one_on_ones_pair_on on public.one_on_ones (least(challenger_id, opponent_id), greatest(challenger_id, opponent_id))
  where status in ('invited', 'live');
create index one_on_ones_challenger on public.one_on_ones (challenger_id);
create index one_on_ones_opponent on public.one_on_ones (opponent_id);
create index one_on_ones_open on public.one_on_ones (status) where status in ('invited', 'live');

-- Each side's count. Written by game-sync only.
create table public.one_on_one_scores (
  one_on_one_id uuid not null references public.one_on_ones (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  score integer not null default 0 check (score >= 0),
  updated_at timestamptz not null default now(),
  primary key (one_on_one_id, user_id)
);
create index one_on_one_scores_user on public.one_on_one_scores (user_id);

/* The two people in a 1v1, while Squad is on for the one asking and there is no block between them. */
create function private.in_one_on_one(u uuid, c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.one_on_ones x
    where x.id = c and u in (x.challenger_id, x.opponent_id) and not private.blocked(x.challenger_id, x.opponent_id)
  ) and private.squad_on(u);
$$;

/* A health app connected: Google Health or Health Connect, for steps. */
create function private.health_connected(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.health_connections h where h.user_id = u and h.status = 'connected' and h.provider in ('google_health', 'health_connect'));
$$;

/* 1v1s that take one of a member's 3 places: one on, or an invite they sent that is still open. */
create function private.one_on_one_places(u uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.one_on_ones x
  where (x.status = 'live' and u in (x.challenger_id, x.opponent_id))
     or (x.status = 'invited' and x.challenger_id = u and x.expires_at > now());
$$;

-- Row level security: the two people in a 1v1 read it and both scores. Nobody else, and nobody writes by hand.
do $$
declare
  t text;
begin
  foreach t in array array['one_on_ones', 'one_on_one_scores'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end;
$$;
create policy "The pair: select" on public.one_on_ones for select to authenticated
  using (private.in_one_on_one((select auth.uid()), id));
create policy "The pair: select" on public.one_on_one_scores for select to authenticated
  using (private.in_one_on_one((select auth.uid()), one_on_one_id));

/* Invites past 48 hours, closed. The hourly job does this too; this keeps a new invite from waiting for it. */
create function private.expire_one_on_ones(a uuid default null, b uuid default null) returns void
language sql security definer set search_path = '' as $$
  update public.one_on_ones x set status = 'expired', ended_at = now()
  where x.status = 'invited' and x.expires_at <= now()
    and (a is null or (least(x.challenger_id, x.opponent_id) = least(a, b) and greatest(x.challenger_id, x.opponent_id) = greatest(a, b)));
$$;

/*
 * Challenges a friend. Friends only, both with Squad on and no block (private.friends); for under 18s that is the whole
 * rule. 3 at a time each, one per pair, steps only with a health app on both phones.
 */
create function public.start_one_on_one(friend uuid, what text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  minor boolean;
  c uuid;
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  minor := private.is_minor(me) or private.is_minor(friend);
  if friend is null or friend = me or private.blocked(me, friend) then raise exception 'You can’t challenge this member.' using errcode = '42501'; end if;
  if not private.squad_on(me) then raise exception 'Turn Squad on first.' using errcode = 'P0001'; end if;
  if private.suspended(me) then raise exception 'Your Squad account is paused for now.' using errcode = 'P0001'; end if;
  if not private.squad_on(friend) then
    raise exception '%', case when minor then 'They need to turn Squad on first.' else 'They don’t have Squad on.' end using errcode = 'P0001';
  end if;
  if not private.friends(me, friend) then
    raise exception '%', case when minor then 'Under 18s can only challenge friends who have accepted.' else 'You can only challenge friends.' end using errcode = '42501';
  end if;
  if what not in ('cores', 'workouts', 'perfect-days', 'steps') then raise exception 'That challenge isn’t available.' using errcode = 'P0001'; end if;
  if what = 'steps' and not (private.health_connected(me) and private.health_connected(friend)) then
    raise exception 'Steps needs a health app connected on both phones.' using errcode = 'P0001';
  end if;

  perform private.expire_one_on_ones(me, friend);
  if exists (
    select 1 from public.one_on_ones x where x.status in ('invited', 'live')
      and least(x.challenger_id, x.opponent_id) = least(me, friend) and greatest(x.challenger_id, x.opponent_id) = greatest(me, friend)
  ) then
    raise exception 'You already have a 1v1 on with them.' using errcode = 'P0001';
  end if;
  if private.one_on_one_places(me) >= 3 then raise exception 'You have 3 1v1s on. Finish one first.' using errcode = 'P0001'; end if;
  if private.one_on_one_places(friend) >= 3 then raise exception 'They have 3 1v1s on already.' using errcode = 'P0001'; end if;

  insert into public.one_on_ones (metric, challenger_id, opponent_id) values (what, me, friend) returning id into c;
  insert into public.one_on_one_scores (one_on_one_id, user_id) values (c, me), (c, friend);
  insert into public.notification_queue (user_id, kind, payload)
  values (friend, 'challenge', jsonb_build_object('type', 'one_on_one_invite', 'one_on_one', c, 'metric', what, 'from', me));
  return c;
end;
$$;

/* Accepts or declines an invite. Accepting starts the 7 days today (UK). Returns the new status. */
create function public.answer_one_on_one(c uuid, accept boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  x public.one_on_ones;
  today date := private.uk_today();
begin
  select * into x from public.one_on_ones y where y.id = c for update;
  if x.id is null or x.opponent_id is distinct from me or not private.in_one_on_one(me, c) then
    raise exception 'That 1v1 isn’t there any more.' using errcode = 'P0002';
  end if;
  if x.status = 'invited' and x.expires_at <= now() then
    update public.one_on_ones set status = 'expired', ended_at = now() where id = c;
    return 'expired';
  end if;
  if x.status <> 'invited' then raise exception 'This invite isn’t open any more.' using errcode = 'P0001'; end if;
  if not accept then
    update public.one_on_ones set status = 'declined', ended_at = now() where id = c;
    return 'declined';
  end if;
  if private.suspended(me) then raise exception 'Your Squad account is paused for now.' using errcode = 'P0001'; end if;
  if not private.friends(me, x.challenger_id) then raise exception 'You can only take on friends.' using errcode = '42501'; end if;
  if private.one_on_one_places(me) >= 3 then raise exception 'You have 3 1v1s on. Finish one first.' using errcode = 'P0001'; end if;
  if x.metric = 'steps' and not (private.health_connected(me) and private.health_connected(x.challenger_id)) then
    raise exception 'Steps needs a health app connected on both phones.' using errcode = 'P0001';
  end if;
  update public.one_on_ones set status = 'live', accepted_at = now(), starts_on = today, ends_on = today + 6 where id = c;
  return 'live';
end;
$$;

/* The challenger takes back an invite nobody has answered. */
create function public.cancel_one_on_one(c uuid) returns void
language sql security definer set search_path = '' as $$
  update public.one_on_ones set status = 'cancelled', ended_at = now()
  where id = c and challenger_id = auth.uid() and status = 'invited';
$$;

/*
 * The member's 1v1s: open invites both ways, running ones, and results from the last 7 days. Each with the other
 * person's first name and photo, and both scores. An invite past 48 hours shows as expired until the hourly job closes it.
 */
create function public.my_one_on_ones()
returns table (id uuid, metric text, status text, sent boolean, them uuid, their_name text, their_avatar text, created_at timestamptz,
  expires_at timestamptz, accepted_at timestamptz, starts_on date, ends_on date, settled_at timestamptz, my_score integer, their_score integer, outcome text)
language sql stable security definer set search_path = '' as $$
  select x.id, x.metric,
    case when x.status = 'invited' and x.expires_at <= now() then 'expired' else x.status end,
    x.challenger_id = auth.uid(), o.them, private.first_name(o.them), private.avatar(o.them), x.created_at, x.expires_at, x.accepted_at,
    x.starts_on, x.ends_on, x.settled_at,
    coalesce((select s.score from public.one_on_one_scores s where s.one_on_one_id = x.id and s.user_id = auth.uid()), 0),
    coalesce((select s.score from public.one_on_one_scores s where s.one_on_one_id = x.id and s.user_id = o.them), 0),
    case when x.status <> 'settled' then null when x.winner_id is null then 'draw' when x.winner_id = auth.uid() then 'win' else 'loss' end
  from public.one_on_ones x
  cross join lateral (select case when x.challenger_id = auth.uid() then x.opponent_id else x.challenger_id end as them) o
  where private.in_one_on_one(auth.uid(), x.id)
    and ((x.status = 'invited' and x.expires_at > now()) or x.status = 'live' or (x.status = 'settled' and x.settled_at > now() - interval '7 days'))
  order by x.status = 'settled', x.status = 'live', x.created_at desc;
$$;

/* The end of a 1v1's last day, plus 36 hours for late logs. As settlesAt in packages/core. */
create function private.one_on_one_settles_at(ends_on date) returns timestamptz
language sql immutable set search_path = '' as $$
  select ((ends_on::timestamp + interval '23:59:59') at time zone 'UTC') + interval '36 hours';
$$;

/* The hourly job: invites expired, halfway pushes queued, results settled. Each once. */
create function private.run_one_on_ones() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  x record;
  a integer;
  b integer;
  n integer := 0;
begin
  perform private.expire_one_on_ones();

  for x in
    select * from public.one_on_ones y
    where y.status = 'live' and y.halfway_at is null and now() >= y.accepted_at + interval '84 hours' and private.uk_today() <= y.ends_on
    for update skip locked
  loop
    update public.one_on_ones set halfway_at = now() where id = x.id;
    select coalesce(max(s.score) filter (where s.user_id = x.challenger_id), 0), coalesce(max(s.score) filter (where s.user_id = x.opponent_id), 0)
      into a, b from public.one_on_one_scores s where s.one_on_one_id = x.id;
    insert into public.notification_queue (user_id, kind, payload) values
      (x.challenger_id, 'challenge', jsonb_build_object('type', 'one_on_one_halfway', 'one_on_one', x.id, 'metric', x.metric, 'from', x.opponent_id, 'mine', a, 'theirs', b)),
      (x.opponent_id, 'challenge', jsonb_build_object('type', 'one_on_one_halfway', 'one_on_one', x.id, 'metric', x.metric, 'from', x.challenger_id, 'mine', b, 'theirs', a));
    n := n + 1;
  end loop;

  for x in
    select * from public.one_on_ones y where y.status = 'live' and now() >= private.one_on_one_settles_at(y.ends_on) for update skip locked
  loop
    select coalesce(max(s.score) filter (where s.user_id = x.challenger_id), 0), coalesce(max(s.score) filter (where s.user_id = x.opponent_id), 0)
      into a, b from public.one_on_one_scores s where s.one_on_one_id = x.id;
    update public.one_on_ones set status = 'settled', settled_at = now(),
      winner_id = case when a > b then x.challenger_id when b > a then x.opponent_id end
    where id = x.id;
    insert into public.notification_queue (user_id, kind, payload) values
      (x.challenger_id, 'challenge', jsonb_build_object('type', 'one_on_one_result', 'one_on_one', x.id, 'metric', x.metric, 'from', x.opponent_id, 'mine', a, 'theirs', b,
        'outcome', case when a > b then 'win' when a < b then 'loss' else 'draw' end)),
      (x.opponent_id, 'challenge', jsonb_build_object('type', 'one_on_one_result', 'one_on_one', x.id, 'metric', x.metric, 'from', x.challenger_id, 'mine', b, 'theirs', a,
        'outcome', case when b > a then 'win' when b < a then 'loss' else 'draw' end));
    n := n + 1;
  end loop;
  return n;
end;
$$;
create function public.run_one_on_ones() returns integer
language sql security definer set search_path = '' as $$ select private.run_one_on_ones(); $$;
select cron.schedule('one-on-ones', '10 * * * *', $$select public.run_one_on_ones()$$);

/* A block cancels any 1v1 between the two, open or running. Nothing is awarded for it. */
create function private.block_cancels_one_on_ones() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.one_on_ones x set status = 'cancelled', ended_at = now()
  where x.status in ('invited', 'live')
    and least(x.challenger_id, x.opponent_id) = least(new.user_id, new.blocked_id)
    and greatest(x.challenger_id, x.opponent_id) = greatest(new.user_id, new.blocked_id);
  return new;
end;
$$;
create trigger blocks_cancel_one_on_ones after insert on public.blocks for each row execute function private.block_cancels_one_on_ones();

do $$
declare
  f text;
begin
  foreach f in array array['start_one_on_one(uuid, text)', 'answer_one_on_one(uuid, boolean)', 'cancel_one_on_one(uuid)', 'my_one_on_ones()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
revoke all on function public.run_one_on_ones() from public, anon, authenticated;
grant execute on function public.run_one_on_ones() to service_role;

revoke all on function private.in_one_on_one(uuid, uuid), private.health_connected(uuid), private.one_on_one_places(uuid),
  private.expire_one_on_ones(uuid, uuid), private.one_on_one_settles_at(date), private.run_one_on_ones(), private.block_cancels_one_on_ones()
  from public, anon, authenticated;
grant execute on function private.in_one_on_one(uuid, uuid) to authenticated, service_role;
grant execute on function private.health_connected(uuid), private.one_on_one_places(uuid), private.expire_one_on_ones(uuid, uuid),
  private.one_on_one_settles_at(date), private.run_one_on_ones() to service_role;
