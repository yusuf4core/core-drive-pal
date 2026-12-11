-- The same held words sent again by the same member within 10 minutes are one queue item with a count, not a new
-- item each time (isHeldRepeat in packages/core/src/moderation.ts, applied by the squad function's hold()).
alter table public.held_items
  add column repeats integer not null default 1 check (repeats >= 1),
  add column last_at timestamptz not null default now();
update public.held_items set last_at = created_at;
create index held_items_open_repeat on public.held_items (user_id, kind, last_at desc) where status = 'open';

drop function public.moderation_queue(boolean);

/*
 * Open items, urgent first, then oldest first. Suspected sexual content involving a child is never shown: only that it
 * was held, and who sent it, so the team can report it through the proper channels. A held item says how many times
 * it was sent.
 */
create function public.moderation_queue(include_closed boolean default false)
returns table (source text, id uuid, kind text, member_id uuid, member_name text, member_username text, content jsonb, reasons text[], urgent boolean, support boolean,
  reports integer, repeats integer, status text, created_at timestamptz, warnings integer, suspended_until timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'Admins only.' using errcode = '42501'; end if;
  return query
  with items as (
    select 'held'::text as source, h.id, h.kind, h.user_id as member_id, case when h.urgent then '{}'::jsonb else h.content end as content, h.reasons, h.urgent, h.support,
      0 as reports, h.repeats, h.status, h.created_at
    from public.held_items h where include_closed or h.status = 'open'
    union all
    -- One row per reported thing, however many reported it.
    select 'report', (array_agg(r.id order by r.created_at))[1], r.kind, (array_agg(r.reported_id))[1], (array_agg(r.content order by r.created_at))[1],
      array_agg(distinct r.reason), false, bool_or(r.reason = 'self-harm'), count(*)::integer, 1, min(r.status), min(r.created_at)
    from public.reports r where include_closed or r.status = 'open'
    group by r.kind, r.subject_id
  )
  select i.source, i.id, i.kind, i.member_id, private.first_name(i.member_id), private.username(i.member_id), i.content, i.reasons, i.urgent, i.support, i.reports, i.repeats,
    i.status, i.created_at,
    (select count(*)::integer from public.member_warnings w where w.user_id = i.member_id),
    (select s.until from public.squad_suspensions s where s.user_id = i.member_id and s.until > now())
  from items i
  order by i.status = 'open' desc, i.urgent desc, i.created_at
  limit 200;
end;
$$;

revoke all on function public.moderation_queue(boolean) from public, anon;
grant execute on function public.moderation_queue(boolean) to authenticated;
