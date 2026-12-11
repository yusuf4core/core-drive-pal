-- Squad, part 1: friends, blocks, posts, likes, comments, reports. Every rule about who sees what is here, so the app
-- cannot get it wrong: friends see first name, username, photo, streak, level and weekly XP, and the workouts a member
-- posts. Food, body and health data are in no table here.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;
-- Nothing in this schema is an API: PostgREST only serves public. Each migration revokes its functions at the end.

-- 1. Settings. Squad is on for adults and off for under 18s until they turn it on. Posting the same.
alter table public.settings
  add column squad_on boolean not null default true,
  add column posts_on boolean not null default true,
  -- Public rankings are opt-in: until then, members who are not friends see “Member” in a league.
  add column league_name boolean not null default false;

create function private.settings_by_age() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.profiles p where p.id = new.user_id and p.date_of_birth > current_date - interval '18 years') then
    new.squad_on := false;
    new.posts_on := false;
  end if;
  return new;
end;
$$;
create trigger settings_by_age before insert on public.settings for each row execute function private.settings_by_age();
update public.settings s set squad_on = false, posts_on = false
from public.profiles p where p.id = s.user_id and p.date_of_birth > current_date - interval '18 years';

-- 2. Friend codes: 8 letters and digits with no look-alikes, made by the database and never changed by a member.
create function private.new_friend_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea;
  code text;
begin
  loop
    bytes := extensions.gen_random_bytes(8);
    select string_agg(substr(letters, get_byte(bytes, i) % 32 + 1, 1), '' order by i) into code from generate_series(0, 7) i;
    exit when not exists (select 1 from public.profiles p where p.friend_code = code);
  end loop;
  return code;
end;
$$;
alter table public.profiles add column friend_code text;
update public.profiles set friend_code = private.new_friend_code();
alter table public.profiles alter column friend_code set not null, add constraint profiles_friend_code_key unique (friend_code);

create function private.keep_friend_code() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.friend_code := case when tg_op = 'INSERT' then private.new_friend_code() else old.friend_code end;
  return new;
end;
$$;
create trigger profiles_friend_code before insert or update on public.profiles for each row execute function private.keep_friend_code();

-- 3. Tables.
create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester_id <> addressee_id)
);
-- One friendship for a pair, whoever asked.
create unique index friendships_pair on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_requester on public.friendships (requester_id);
create index friendships_addressee on public.friendships (addressee_id);

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, blocked_id),
  check (user_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);

create table public.nudges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  to_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index nudges_pair on public.nudges (user_id, to_id, created_at desc);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The workout it came from. The post keeps its own copy of what is shown (SharedWorkout in packages/core/src/squad.ts).
  workout_id uuid references public.workouts (id) on delete set null,
  title text not null check (char_length(title) between 1 and 80),
  caption text not null default '' check (char_length(caption) <= 500),
  visibility text not null default 'friends' check (visibility in ('friends', 'private')),
  workout jsonb not null,
  -- Taken down by a moderator.
  removed_at timestamptz,
  -- What checked the words: 'basic' until AI moderation runs (part 2), which rechecks these.
  moderation text not null default 'basic',
  created_at timestamptz not null default now(),
  unique (user_id, workout_id)
);
create index posts_user on public.posts (user_id, created_at desc);

create table public.post_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  position smallint not null check (position between 0 and 3),
  path text not null unique,
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  -- 'unchecked' until AI image moderation runs (part 2).
  moderation text not null default 'unchecked',
  created_at timestamptz not null default now(),
  unique (post_id, position)
);

create table public.post_likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  removed_at timestamptz,
  moderation text not null default 'basic',
  created_at timestamptz not null default now()
);
create index post_comments_post on public.post_comments (post_id, created_at);

create table public.hidden_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  post_id uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.post_comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, comment_id) = 1),
  unique nulls not distinct (user_id, post_id, comment_id)
);

-- The reports queue. It keeps a copy of what was reported, and outlives both accounts.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('member', 'post', 'comment')),
  subject_id uuid not null,
  reported_id uuid references auth.users (id) on delete set null,
  reason text not null check (reason in ('bullying', 'sexual', 'hate', 'violence', 'self-harm', 'spam', 'other')),
  note text not null default '' check (char_length(note) <= 300),
  content jsonb not null default '{}',
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  created_at timestamptz not null default now(),
  unique (user_id, kind, subject_id)
);
create index reports_open on public.reports (created_at) where status = 'open';

-- Pushes to send once notifications are built (Step 7). Nothing reads it yet. Cleared after a week by the hourly job.
create table public.notification_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('friend_request', 'friend_accepted', 'nudge', 'comment', 'league_result')),
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- 4. Who may see whom. Security definer, so a policy can ask without the member being able to read the rows behind it.
create function private.blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (user_id = a and blocked_id = b) or (user_id = b and blocked_id = a));
$$;
create function private.squad_on(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.squad_on from public.settings s where s.user_id = u), false);
$$;
create function private.is_minor(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.date_of_birth > current_date - interval '18 years' from public.profiles p where p.id = u), true);
$$;
/* Friends who both have Squad on, with no block between them. */
create function private.friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted' and ((f.requester_id = a and f.addressee_id = b) or (f.requester_id = b and f.addressee_id = a))
  ) and private.squad_on(a) and private.squad_on(b) and not private.blocked(a, b);
$$;
create function private.posts_shown(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.squad_on and s.posts_on from public.settings s where s.user_id = u), false);
$$;
create function private.first_name(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(p.first_name, ''), 'Member') from public.profiles p where p.id = u;
$$;
create function private.username(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select p.username from public.profiles p where p.id = u;
$$;
/* A photo is shown to others only once approved. */
create function private.avatar(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select p.avatar_path from public.profiles p where p.id = u and p.avatar_status = 'approved';
$$;
create function private.uk_week(at timestamptz default now()) returns text
language sql stable set search_path = '' as $$
  select to_char(at at time zone 'Europe/London', 'IYYY-"W"IW');
$$;
/* The streak as it stands today: a streak nobody has kept up since is not shown as if it were going. */
create function private.streak_now(u uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select case
    when g.streak_last_secured_on is null then 0
    when g.streak_last_secured_on + 1 + g.freezes >= ((now() at time zone p.time_zone) - interval '3 hours')::date then g.streak_days
    else 0 end
  from public.game_state g join public.profiles p on p.id = g.user_id where g.user_id = u;
$$;
create function private.queue_notification(u uuid, what text, data jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.notification_queue (user_id, kind, payload) values (u, what, data);
$$;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.blocked(uuid, uuid), private.squad_on(uuid), private.is_minor(uuid), private.friends(uuid, uuid), private.posts_shown(uuid),
  private.first_name(uuid), private.username(uuid), private.avatar(uuid), private.uk_week(timestamptz), private.streak_now(uuid) to authenticated, service_role;

-- The week weekly_xp belongs to, so last week's XP is never shown as this week's. game-sync writes it.
alter table public.game_state add column week_key text;
update public.game_state set week_key = private.uk_week(updated_at);

/* Both new friends get First friend, once. */
create function private.first_friend() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'accepted' and old.status = 'pending' then
    insert into public.user_badges (user_id, badge_id)
    select u, b.id from unnest(array[new.requester_id, new.addressee_id]) u, public.badges b where b.code = 'social-friend'
    on conflict (user_id, badge_id) do nothing;
  end if;
  return null;
end;
$$;
create trigger friendships_first_friend after update on public.friendships for each row execute function private.first_friend();

-- 5. Row level security.
do $$
declare
  t text;
begin
  foreach t in array array['friendships', 'blocks', 'nudges', 'posts', 'post_photos', 'post_likes', 'post_comments', 'hidden_items', 'reports', 'notification_queue'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end;
$$;

-- Friendships: the two people in it, unless one has blocked the other. Made and accepted by functions. Either may end it.
grant delete on public.friendships to authenticated;
create policy "Ours: select" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id) and not private.blocked(requester_id, addressee_id));
create policy "Ours: delete" on public.friendships for delete to authenticated using ((select auth.uid()) in (requester_id, addressee_id));

-- Blocks: only the person who blocked knows.
grant insert, delete on public.blocks to authenticated;
create policy "Own rows: select" on public.blocks for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own rows: insert" on public.blocks for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own rows: delete" on public.blocks for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Sent or received" on public.nudges for select to authenticated
  using ((select auth.uid()) = user_id or ((select auth.uid()) = to_id and private.friends(user_id, to_id)));

-- Posts: your own, and your friends' that are for friends. Only who may see it can be changed. The squad function adds
-- and deletes them, as it checks the words and the photos.
grant update (visibility) on public.posts to authenticated;
create policy "Own and friends: select" on public.posts for select to authenticated
  using ((select auth.uid()) = user_id or (visibility = 'friends' and removed_at is null and private.posts_shown(user_id) and private.friends((select auth.uid()), user_id)));
create policy "Own rows: update" on public.posts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- What hangs off a post is seen by whoever sees the post: each query on posts here goes through the policy above.
create policy "With the post: select" on public.post_photos for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));

grant insert (post_id), delete on public.post_likes to authenticated;
create policy "With the post: select" on public.post_likes for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id) and not private.blocked((select auth.uid()), user_id));
create policy "With the post: insert" on public.post_likes for insert to authenticated
  with check ((select auth.uid()) = user_id and private.squad_on(user_id) and exists (select 1 from public.posts p where p.id = post_id));
create policy "Own rows: delete" on public.post_likes for delete to authenticated using ((select auth.uid()) = user_id);

grant delete on public.post_comments to authenticated;
create policy "With the post: select" on public.post_comments for select to authenticated
  using ((select auth.uid()) = user_id or (removed_at is null and exists (select 1 from public.posts p where p.id = post_id) and not private.blocked((select auth.uid()), user_id)));
create policy "Own, or on own post: delete" on public.post_comments for delete to authenticated
  using ((select auth.uid()) = user_id or exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid())));

grant insert (post_id, comment_id), delete on public.hidden_items to authenticated;
create policy "Own rows: select" on public.hidden_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own rows: insert" on public.hidden_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own rows: delete" on public.hidden_items for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Own rows: select" on public.reports for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own rows: select" on public.notification_queue for select to authenticated using ((select auth.uid()) = user_id);

-- The public card is now for you and your friends only.
create or replace view public.public_profiles with (security_invoker = false) as
select
  p.id,
  p.first_name,
  p.username,
  case when p.avatar_status = 'approved' then p.avatar_path end as avatar_path,
  coalesce(g.level, 1) as level,
  coalesce(private.streak_now(p.id), 0) as streak
from public.profiles p
left join public.game_state g on g.user_id = p.id
where p.id = auth.uid() or private.friends(auth.uid(), p.id);

create policy "Avatars: friends select" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and exists (select 1 from public.public_profiles v where v.avatar_path = name));

-- 6. Post photos: a private bucket. The app may only add “<member>/in-<uuid>.jpg”. The squad function strips the photo,
-- saves the clean copy as “<member>/<uuid>.jpg” and deletes the original. Only clean copies on a visible post are read.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-photos', 'post-photos', false, 8388608, array['image/jpeg'])
on conflict (id) do nothing;
create policy "Post photos: add own" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-photos' and name ~ ('^' || (select auth.uid())::text || '/in-[0-9a-f-]{36}\.jpg$'));
create policy "Post photos: with the post" on storage.objects for select to authenticated
  using (bucket_id = 'post-photos' and exists (select 1 from public.post_photos pp where pp.path = name));

-- 7. Blocking ends the friendship, whoever asked for it.
create function private.block_ends_friendship() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships where (requester_id = new.user_id and addressee_id = new.blocked_id) or (requester_id = new.blocked_id and addressee_id = new.user_id);
  delete from public.nudges where (user_id = new.user_id and to_id = new.blocked_id) or (user_id = new.blocked_id and to_id = new.user_id);
  return null;
end;
$$;
create trigger blocks_end_friendship after insert on public.blocks for each row execute function private.block_ends_friendship();

-- 8. What the app calls.

/* Asks to be friends. Accepts at once if they had already asked. Returns 'pending' or 'accepted'. */
create function public.send_friend_request(target uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  f public.friendships;
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not private.squad_on(me) then raise exception 'Turn Squad on first.' using errcode = 'P0001'; end if;
  -- The same answer for nobody, yourself, Squad off and blocked, so a block cannot be found out.
  if target is null or target = me or not private.squad_on(target) or private.blocked(me, target) then
    raise exception 'We couldn’t find that member.' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(least(me, target)::text || greatest(me, target)::text, 1));
  select * into f from public.friendships x where (x.requester_id = me and x.addressee_id = target) or (x.requester_id = target and x.addressee_id = me);
  if found then
    if f.status = 'pending' and f.addressee_id = me then
      update public.friendships set status = 'accepted', accepted_at = now() where id = f.id;
      perform private.queue_notification(target, 'friend_accepted', jsonb_build_object('from', me));
      return 'accepted';
    end if;
    return f.status;
  end if;
  if (select count(*) from public.friendships x where x.requester_id = me and x.created_at > now() - interval '1 day') >= 30 then
    raise exception 'That’s a lot of requests for one day. Try again tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.friendships (requester_id, addressee_id) values (me, target);
  perform private.queue_notification(target, 'friend_request', jsonb_build_object('from', me));
  return 'pending';
end;
$$;

/* Accepts a request from this member. Declining is deleting the row. */
create function public.accept_friend_request(requester uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if private.blocked(me, requester) or not private.squad_on(me) then return false; end if;
  update public.friendships set status = 'accepted', accepted_at = now() where requester_id = requester and addressee_id = me and status = 'pending';
  if not found then return false; end if;
  perform private.queue_notification(requester, 'friend_accepted', jsonb_build_object('from', me));
  return true;
end;
$$;

/* One nudge a day to each friend. False when they have had today's. */
create function public.nudge(target uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if not private.friends(me, target) then raise exception 'You can only nudge friends.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text || target::text, 2));
  if exists (select 1 from public.nudges where user_id = me and to_id = target and created_at > now() - interval '20 hours') then return false; end if;
  insert into public.nudges (user_id, to_id) values (me, target);
  perform private.queue_notification(target, 'nudge', jsonb_build_object('from', me));
  return true;
end;
$$;

/* How the caller knows someone: 'self', 'friend', 'incoming', 'outgoing' or 'none'. */
create function private.relation(me uuid, other uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when me = other then 'self' else coalesce((
    select case when f.status = 'accepted' then 'friend' when f.requester_id = me then 'outgoing' else 'incoming' end
    from public.friendships f where (f.requester_id = me and f.addressee_id = other) or (f.requester_id = other and f.addressee_id = me)), 'none') end;
$$;

/* Members by the start of their username. Under 18s are found by their whole username only. */
create function public.search_members(term text) returns table (id uuid, first_name text, username text, avatar_path text, relation text)
language sql stable security definer set search_path = '' as $$
  select p.id, private.first_name(p.id), p.username, private.avatar(p.id), private.relation(auth.uid(), p.id)
  from public.profiles p
  where auth.uid() is not null and private.squad_on(auth.uid())
    and term ~ '^[A-Za-z0-9_]{3,20}$'
    and lower(p.username) like replace(lower(term), '_', '\_') || '%'
    and p.id <> auth.uid() and private.squad_on(p.id) and not private.blocked(auth.uid(), p.id)
    and (lower(p.username) = lower(term) or not private.is_minor(p.id))
  order by (lower(p.username) = lower(term)) desc, char_length(p.username), lower(p.username)
  limit 10;
$$;

create function public.member_by_code(code text) returns table (id uuid, first_name text, username text, avatar_path text, relation text)
language sql stable security definer set search_path = '' as $$
  select p.id, private.first_name(p.id), p.username, private.avatar(p.id), private.relation(auth.uid(), p.id)
  from public.profiles p
  where auth.uid() is not null and p.friend_code = upper(code) and private.squad_on(p.id) and not private.blocked(auth.uid(), p.id);
$$;

/* Friends, and requests both ways. A request shows a name and nothing more. */
create function public.squad_people() returns table (id uuid, first_name text, username text, avatar_path text, relation text, level smallint, streak integer, weekly_xp integer, since timestamptz, nudged boolean, nudged_me_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.id, private.first_name(o.id), private.username(o.id), private.avatar(o.id), o.relation,
    case when o.relation = 'friend' then g.level end,
    case when o.relation = 'friend' then coalesce(private.streak_now(o.id), 0) end,
    case when o.relation = 'friend' then (case when g.week_key = private.uk_week() then g.weekly_xp else 0 end) end,
    o.since,
    exists (select 1 from public.nudges n where n.user_id = auth.uid() and n.to_id = o.id and n.created_at > now() - interval '20 hours'),
    (select max(n.created_at) from public.nudges n where n.user_id = o.id and n.to_id = auth.uid() and n.created_at > now() - interval '2 days')
  from (
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as id,
      case when f.status = 'accepted' then 'friend' when f.requester_id = auth.uid() then 'outgoing' else 'incoming' end as relation,
      coalesce(f.accepted_at, f.created_at) as since
    from public.friendships f where auth.uid() in (f.requester_id, f.addressee_id)
  ) o
  left join public.game_state g on g.user_id = o.id
  where private.squad_on(auth.uid()) and private.squad_on(o.id) and not private.blocked(auth.uid(), o.id);
$$;

create function public.blocked_members() returns table (id uuid, first_name text, username text)
language sql stable security definer set search_path = '' as $$
  select b.blocked_id, private.first_name(b.blocked_id), private.username(b.blocked_id) from public.blocks b where b.user_id = auth.uid() order by b.created_at desc;
$$;

/* Reports a member, a post or a comment, with a copy of it, and hides it from the person who reported it. */
create function public.report_item(what text, subject uuid, why text, details text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  author uuid;
  saved jsonb := '{}';
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if what = 'member' then
    select p.id, jsonb_build_object('firstName', p.first_name, 'username', p.username) into author, saved from public.profiles p where p.id = subject;
  elsif what = 'post' then
    select p.user_id, jsonb_build_object('title', p.title, 'caption', p.caption, 'photos', (select coalesce(jsonb_agg(x.path), '[]') from public.post_photos x where x.post_id = p.id)) into author, saved
    from public.posts p where p.id = subject and p.visibility = 'friends' and private.friends(me, p.user_id);
  elsif what = 'comment' then
    select c.user_id, jsonb_build_object('body', c.body, 'post', c.post_id) into author, saved
    from public.post_comments c join public.posts p on p.id = c.post_id where c.id = subject and (p.user_id = me or private.friends(me, p.user_id));
  end if;
  if author is null or author = me then raise exception 'That’s not there any more.' using errcode = 'P0002'; end if;
  insert into public.reports (user_id, kind, subject_id, reported_id, reason, note, content) values (me, what, subject, author, why, left(coalesce(details, ''), 300), saved)
  on conflict (user_id, kind, subject_id) do nothing;
  if what = 'post' then insert into public.hidden_items (user_id, post_id) values (me, subject) on conflict do nothing; end if;
  if what = 'comment' then insert into public.hidden_items (user_id, comment_id) values (me, subject) on conflict do nothing; end if;
end;
$$;

-- The feed and its comments run as the member, so the policies above decide what is in them.
create function public.squad_feed(before timestamptz default null, only_post uuid default null, max_posts integer default 20)
returns table (id uuid, user_id uuid, first_name text, username text, avatar_path text, title text, caption text, visibility text, workout jsonb, created_at timestamptz, photos jsonb, likes integer, liked boolean, liked_by text[], comments integer)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.user_id, private.first_name(p.user_id), private.username(p.user_id), private.avatar(p.user_id), p.title, p.caption, p.visibility, p.workout, p.created_at,
    coalesce((select jsonb_agg(jsonb_build_object('path', x.path, 'width', x.width, 'height', x.height) order by x.position) from public.post_photos x where x.post_id = p.id), '[]'),
    (select count(*)::integer from public.post_likes l where l.post_id = p.id),
    exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = (select auth.uid())),
    -- Names only of the viewer's own friends and the author.
    array(select private.first_name(l.user_id) from public.post_likes l where l.post_id = p.id and l.user_id <> (select auth.uid()) and (l.user_id = p.user_id or private.friends((select auth.uid()), l.user_id)) order by l.created_at limit 2),
    (select count(*)::integer from public.post_comments c where c.post_id = p.id and not exists (select 1 from public.hidden_items h where h.comment_id = c.id))
  from public.posts p
  where (only_post is null or p.id = only_post) and (before is null or p.created_at < before)
    and not exists (select 1 from public.hidden_items h where h.post_id = p.id)
    and (p.user_id = (select auth.uid()) or p.removed_at is null)
  order by p.created_at desc
  limit least(greatest(max_posts, 1), 50);
$$;

create function public.squad_comments(post uuid)
returns table (id uuid, user_id uuid, first_name text, avatar_path text, body text, created_at timestamptz, can_delete boolean)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.user_id, private.first_name(c.user_id), private.avatar(c.user_id), c.body, c.created_at,
    c.user_id = (select auth.uid()) or exists (select 1 from public.posts p where p.id = c.post_id and p.user_id = (select auth.uid()))
  from public.post_comments c
  where c.post_id = post and exists (select 1 from public.posts p where p.id = post)
    and not exists (select 1 from public.hidden_items h where h.comment_id = c.id)
  order by c.created_at
  limit 200;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['send_friend_request(uuid)', 'accept_friend_request(uuid)', 'nudge(uuid)', 'search_members(text)', 'member_by_code(text)', 'squad_people()', 'blocked_members()', 'report_item(text, uuid, text, text)', 'squad_feed(timestamptz, uuid, integer)', 'squad_comments(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

revoke all on function private.relation(uuid, uuid), private.block_ends_friendship() from public, anon, authenticated;
