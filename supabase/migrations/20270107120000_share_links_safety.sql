-- Public share links, safety (review of #95). Additive: nothing here is live yet, and share_links is empty.
--
-- 1. The rate limit is claimed in one place, under a lock, before the squad function does any work: requests sent at
--    the same time cannot get past it, and refused attempts count (share_link_attempts), so a picture cannot be sent to
--    moderation in a loop. claim_share_link also caps a member's live links (SHARE_LINKS_LIVE_MAX in core).
-- 2. A suspended member's links show nothing (public_share_link), and an admin can take a link down: the squad function
--    (action take-down-share-link) soft-deletes it, removes the picture and writes moderation_actions.
-- 3. Deleting a workout removes its link (a trigger; the squad function removes the picture afterwards).
-- 4. The route card is left out for now (Yusuf's call), here as in PUBLIC_LINK_CARDS.

-- ------------------------------------------------------------------------------------------------ The links

-- A uuid for each link, so the moderation tables (whose item ids are uuids) can name it. Never shown publicly.
alter table public.share_links add column ref uuid not null default gen_random_uuid() unique;
-- When the picture was taken out of storage. A link deleted in the database (a workout deleted, a report actioned) has
-- its picture removed by the squad function's next sweep (sweepSharePictures).
alter table public.share_links add column picture_removed_at timestamptz;

alter table public.share_links drop constraint share_links_card_check;
alter table public.share_links add constraint share_links_card_check check (card in ('summary', 'exercises', 'muscles', 'perspective', 'league'));

create index share_links_user_live on public.share_links (user_id) where deleted_at is null;
create index share_links_workout on public.share_links (workout_id) where workout_id is not null;
create index share_links_to_sweep on public.share_links (deleted_at) where deleted_at is not null and picture_removed_at is null;

-- ------------------------------------------------------------------------------------------------ The rate limit

create table public.share_link_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index share_link_attempts_user_at on public.share_link_attempts (user_id, created_at desc);

alter table public.share_link_attempts enable row level security;
revoke all on public.share_link_attempts from anon, authenticated;
grant select on public.share_link_attempts to authenticated;
grant all on public.share_link_attempts to service_role;
create policy "Own rows: select" on public.share_link_attempts for select to authenticated
  using ((select auth.uid()) = user_id);

/*
 * Claims one attempt for a member, or says why not, under a lock per member so attempts sent together are counted one
 * after another. Every claimed attempt counts, whatever happens next. The numbers come from packages/core
 * (SHARE_LINKS_A_MINUTE, SHARE_LINKS_A_DAY, SHARE_LINKS_LIVE_MAX), passed by the squad function; the order of the
 * checks is shareLinkRateLimit's. Attempts older than a day are cleared as it goes.
 */
create function public.claim_share_link(p_user uuid, p_per_minute integer, p_per_day integer, p_live_max integer)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  minute integer;
  day integer;
  live integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('share_link_attempts:' || p_user::text, 0));
  delete from public.share_link_attempts where user_id = p_user and created_at < now() - interval '1 day';
  select count(*) filter (where created_at > now() - interval '1 minute'), count(*) into minute, day
  from public.share_link_attempts where user_id = p_user;
  select count(*) into live from public.share_links where user_id = p_user and deleted_at is null;
  if live >= p_live_max then return jsonb_build_object('ok', false, 'reason', 'full'); end if;
  if day >= p_per_day then return jsonb_build_object('ok', false, 'reason', 'tooMany'); end if;
  if minute >= p_per_minute then return jsonb_build_object('ok', false, 'reason', 'slowDown'); end if;
  insert into public.share_link_attempts (user_id) values (p_user);
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.claim_share_link(uuid, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_share_link(uuid, integer, integer, integer) to service_role;

-- ------------------------------------------------------------------------------------------------ The public read

-- As before, and nothing for a suspended member's links. Must return exactly PUBLIC_SHARE_FIELDS (a test checks).
create or replace function public.public_share_link(link_id text)
returns table (first_name text, friend_code text, kind text, card text, title text, stats jsonb, image_path text, width integer, height integer, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select l.first_name,
         case when private.findable(l.user_id) then p.friend_code end,
         l.kind, l.card, l.title, l.stats, l.image_path, l.width, l.height, l.created_at
  from public.share_links l
  join public.profiles p on p.id = l.user_id
  where link_id ~ '^[A-Za-z0-9]{22}$'
    and l.id = link_id
    and l.deleted_at is null
    and not private.suspended(l.user_id);
$$;

-- ------------------------------------------------------------------------------------------------ Deleting a workout

create function private.share_links_workout_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.share_links set deleted_at = now() where workout_id = old.id and deleted_at is null;
  return old;
end;
$$;
revoke all on function private.share_links_workout_deleted() from public, anon, authenticated;

create trigger share_links_workout_deleted before delete on public.workouts
  for each row execute function private.share_links_workout_deleted();

-- ------------------------------------------------------------------------------------------------ Moderation

-- A taken-down link is logged against the link (source share_link, item_id its ref). Support signals in a link's
-- words are raised as reports of kind share_link (subject_id its ref), as a post's are.
alter table public.moderation_actions drop constraint moderation_actions_source_check;
alter table public.moderation_actions add constraint moderation_actions_source_check check (source in ('held', 'report', 'share_link'));
alter table public.reports drop constraint reports_kind_check;
alter table public.reports add constraint reports_kind_check check (kind in ('member', 'post', 'comment', 'message', 'group', 'share_link'));

/*
 * As before, and a reported link can be deleted: it is soft-deleted here and its picture is removed by the squad
 * function (the app sends Delete on a link through take-down-share-link, which does both).
 */
create or replace function public.moderate(source text, item uuid, action text, note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  member uuid;
  what text;
  subject uuid;
begin
  if not private.is_admin(me) then raise exception 'Admins only.' using errcode = '42501'; end if;
  if action not in ('dismiss', 'delete', 'warn', 'suspend') then raise exception 'Pick an action.' using errcode = 'P0001'; end if;

  if source = 'held' then
    select h.user_id, h.kind, h.target_id into member, what, subject from public.held_items h where h.id = item;
    if not found then raise exception 'That item isn’t there any more.' using errcode = 'P0002'; end if;
    update public.held_items set status = case when action = 'dismiss' then 'dismissed' else 'actioned' end where id = item;
  elsif source = 'report' then
    select r.reported_id, r.kind, r.subject_id into member, what, subject from public.reports r where r.id = item;
    if not found then raise exception 'That item isn’t there any more.' using errcode = 'P0002'; end if;
    update public.reports set status = case when action = 'dismiss' then 'dismissed' else 'actioned' end where kind = what and subject_id = subject;
    if action = 'delete' then
      if what = 'post' then update public.posts set removed_at = now() where id = subject;
      elsif what = 'comment' then delete from public.post_comments where id = subject;
      elsif what = 'message' then update public.messages set removed_at = now() where id = subject;
      elsif what = 'group' then update public.groups set removed_at = now() where id = subject;
      elsif what = 'share_link' then update public.share_links set deleted_at = coalesce(deleted_at, now()) where ref = subject;
      else raise exception 'A member can be warned or suspended, not deleted.' using errcode = 'P0001';
      end if;
    end if;
  else
    raise exception 'Pick an item.' using errcode = 'P0001';
  end if;

  if action = 'warn' and member is not null then
    insert into public.member_warnings (user_id, reason) values (member, left(coalesce(note, ''), 300));
    perform private.queue_notification(member, 'warning', '{}');
  elsif action = 'suspend' and member is not null then
    insert into public.squad_suspensions (user_id, until, reason) values (member, now() + interval '7 days', left(coalesce(note, ''), 300))
    on conflict (user_id) do update set until = greatest(public.squad_suspensions.until, excluded.until), reason = excluded.reason;
  end if;

  insert into public.moderation_actions (admin_id, action, source, item_id, member_id, note) values (me, action, source, item, member, left(coalesce(note, ''), 300));
end;
$$;

-- The log names a taken-down link as kind share_link.
create or replace function public.moderation_log()
returns table (id uuid, admin_name text, action text, source text, item_id uuid, kind text, member_id uuid, member_name text, note text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'Admins only.' using errcode = '42501'; end if;
  return query
  select a.id, private.first_name(a.admin_id), a.action, a.source, a.item_id,
    case when a.source = 'held' then (select h.kind from public.held_items h where h.id = a.item_id)
         when a.source = 'share_link' then 'share_link'
         else (select r.kind from public.reports r where r.id = a.item_id) end,
    a.member_id, private.first_name(a.member_id), a.note, a.created_at
  from public.moderation_actions a order by a.created_at desc limit 200;
end;
$$;
