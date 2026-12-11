-- The moderation log names what each action was taken on (a message, a post...) as well as whose it was, so the
-- app can say "Report dismissed (message by Jake)" and "Jake warned for a held message".
drop function public.moderation_log();

create function public.moderation_log()
returns table (id uuid, admin_name text, action text, source text, item_id uuid, kind text, member_id uuid, member_name text, note text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'Admins only.' using errcode = '42501'; end if;
  return query
  select a.id, private.first_name(a.admin_id), a.action, a.source, a.item_id,
    case when a.source = 'held' then (select h.kind from public.held_items h where h.id = a.item_id)
         else (select r.kind from public.reports r where r.id = a.item_id) end,
    a.member_id, private.first_name(a.member_id), a.note, a.created_at
  from public.moderation_actions a order by a.created_at desc limit 200;
end;
$$;

revoke all on function public.moderation_log() from public, anon;
grant execute on function public.moderation_log() to authenticated;
