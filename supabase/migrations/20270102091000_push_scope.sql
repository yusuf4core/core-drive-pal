-- The sender's lease steps can be limited to some members, so the live test (packages/api/tests/push-send.ts) drains
-- only its own test members against a fake Expo endpoint and never touches anyone else's pushes. The cron run passes
-- nothing and drains everything, as before. Replaces three functions from 20270102090000_push.sql, which nothing used yet.
drop function public.push_lease(integer);
drop function public.push_take(integer);
drop function public.push_receipts_due(integer);

create function public.push_lease(n integer, only_users uuid[] default null) returns setof public.notification_queue
language sql security definer set search_path = '' as $$
  update public.notification_queue q set leased_until = now() + interval '2 minutes'
  where q.id in (
    select x.id from public.notification_queue x
    where x.state in ('new', 'held') and coalesce(x.send_after, x.created_at) <= now() and (x.leased_until is null or x.leased_until < now())
      and (only_users is null or x.user_id = any(only_users))
    order by x.created_at limit greatest(n, 0) for update skip locked
  )
  returning q.*;
$$;

create function public.push_take(n integer, only_users uuid[] default null)
returns table (id uuid, token text, title text, body text, link text, kind text, attempts integer)
language plpgsql security definer set search_path = '' as $$
begin
  update public.push_messages m set state = 'failed', error = 'interrupted'
  where m.state = 'sending' and m.next_attempt_at < now() - interval '10 minutes' and (only_users is null or m.user_id = any(only_users));
  return query
  with due as (
    select m.id from public.push_messages m
    where m.state = 'pending' and m.next_attempt_at <= now() and (only_users is null or m.user_id = any(only_users))
    order by m.next_attempt_at limit greatest(n, 0) for update skip locked
  ), taken as (
    update public.push_messages m set state = 'sending', attempts = m.attempts + 1, next_attempt_at = now()
    from due where m.id = due.id
    returning m.id, m.device_id, m.queue_id, m.title, m.body, m.link, m.attempts
  )
  select t.id, dv.push_token, t.title, t.body, t.link, q.kind, t.attempts
  from taken t join public.devices dv on dv.id = t.device_id join public.notification_queue q on q.id = t.queue_id;
end;
$$;

/* Receipts due. older_than lets the live test check receipts straight away; the cron run waits 15 minutes. */
create function public.push_receipts_due(n integer, only_users uuid[] default null, older_than interval default interval '15 minutes')
returns table (id uuid, ticket_id text, sent_at timestamptz, attempts integer)
language sql stable security definer set search_path = '' as $$
  select m.id, m.ticket_id, m.sent_at, m.attempts from public.push_messages m
  where m.state = 'sent' and m.ticket_id is not null and m.receipt_checked_at is null and m.sent_at <= now() - older_than
    and (only_users is null or m.user_id = any(only_users))
  order by m.sent_at limit greatest(n, 0);
$$;

revoke all on function public.push_lease(integer, uuid[]), public.push_take(integer, uuid[]), public.push_receipts_due(integer, uuid[], interval) from public, anon, authenticated;
grant execute on function public.push_lease(integer, uuid[]), public.push_take(integer, uuid[]), public.push_receipts_due(integer, uuid[], interval) to service_role;
