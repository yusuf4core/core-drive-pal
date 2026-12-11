-- Squad part 2, the moderation queue: what AI moderation held back and what members reported, for admins only. Each
-- function checks public.admins first, and every action is logged in moderation_actions.

create function public.am_i_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin(auth.uid());
$$;

/*
 * Open items, urgent first, then oldest first. Suspected sexual content involving a child is never shown: only that it
 * was held, and who sent it, so the team can report it through the proper channels.
 */
create function public.moderation_queue(include_closed boolean default false)
returns table (source text, id uuid, kind text, member_id uuid, member_name text, member_username text, content jsonb, reasons text[], urgent boolean, support boolean,
  reports integer, status text, created_at timestamptz, warnings integer, suspended_until timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'Admins only.' using errcode = '42501'; end if;
  return query
  with items as (
    select 'held'::text as source, h.id, h.kind, h.user_id as member_id, case when h.urgent then '{}'::jsonb else h.content end as content, h.reasons, h.urgent, h.support,
      0 as reports, h.status, h.created_at
    from public.held_items h where include_closed or h.status = 'open'
    union all
    -- One row per reported thing, however many reported it.
    select 'report', (array_agg(r.id order by r.created_at))[1], r.kind, (array_agg(r.reported_id))[1], (array_agg(r.content order by r.created_at))[1],
      array_agg(distinct r.reason), false, bool_or(r.reason = 'self-harm'), count(*)::integer, min(r.status), min(r.created_at)
    from public.reports r where include_closed or r.status = 'open'
    group by r.kind, r.subject_id
  )
  select i.source, i.id, i.kind, i.member_id, private.first_name(i.member_id), private.username(i.member_id), i.content, i.reasons, i.urgent, i.support, i.reports, i.status, i.created_at,
    (select count(*)::integer from public.member_warnings w where w.user_id = i.member_id),
    (select s.until from public.squad_suspensions s where s.user_id = i.member_id and s.until > now())
  from items i
  order by i.status = 'open' desc, i.urgent desc, i.created_at
  limit 200;
end;
$$;

/*
 * Acts on a queue item. dismiss closes it. delete takes the reported thing down (a held item was never posted). warn
 * tells the member once, the next time they open Squad. suspend pauses their Squad for 7 days. Every one is logged.
 */
create function public.moderate(source text, item uuid, action text, note text default '') returns void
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

/* Every action taken, newest first. */
create function public.moderation_log()
returns table (id uuid, admin_name text, action text, source text, item_id uuid, member_id uuid, member_name text, note text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'Admins only.' using errcode = '42501'; end if;
  return query
  select a.id, private.first_name(a.admin_id), a.action, a.source, a.item_id, a.member_id, private.first_name(a.member_id), a.note, a.created_at
  from public.moderation_actions a order by a.created_at desc limit 200;
end;
$$;

/* A member's own notices: an unseen warning, and a pause if there is one. */
create function public.my_squad_notices() returns table (warning_id uuid, warning text, suspended_until timestamptz)
language sql stable security definer set search_path = '' as $$
  select w.id, w.reason, (select s.until from public.squad_suspensions s where s.user_id = auth.uid() and s.until > now())
  from (select 1) one
  left join lateral (select x.id, x.reason from public.member_warnings x where x.user_id = auth.uid() and x.seen_at is null order by x.created_at desc limit 1) w on true
  where auth.uid() is not null;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['am_i_admin()', 'moderation_queue(boolean)', 'moderate(text, uuid, text, text)', 'moderation_log()', 'my_squad_notices()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
