-- Replaces the test isolation in 20270102091000_push_scope.sql and 20270102092000_push_local_test.sql with one flag on
-- queue rows. local_test is set only by packages/api/tests/push-send.ts, with the secret key, on rows it queues for
-- its own members. The cron run (test_rows false) takes only rows without it, which is every row the app or the
-- database queues: nothing a member does can set it. The live test (test_rows true) takes only its own rows.
-- The member lookup in auth.users (private.push_local) and the only_users parameters go.
alter table public.notification_queue add column if not exists local_test boolean not null default false;

drop function public.push_lease(integer, uuid[]);
drop function public.push_take(integer, uuid[]);
drop function public.push_receipts_due(integer, uuid[], interval);
drop function private.push_local(uuid);

create function public.push_lease(n integer, test_rows boolean default false) returns setof public.notification_queue
language sql security definer set search_path = '' as $$
  update public.notification_queue q set leased_until = now() + interval '2 minutes'
  where q.id in (
    select x.id from public.notification_queue x
    where x.state in ('new', 'held') and coalesce(x.send_after, x.created_at) <= now() and (x.leased_until is null or x.leased_until < now())
      and x.local_test = test_rows
    order by x.created_at limit greatest(n, 0) for update skip locked
  )
  returning q.*;
$$;

create function public.push_take(n integer, test_rows boolean default false)
returns table (id uuid, token text, title text, body text, link text, kind text, attempts integer)
language plpgsql security definer set search_path = '' as $$
begin
  update public.push_messages m set state = 'failed', error = 'interrupted'
  from public.notification_queue q
  where q.id = m.queue_id and q.local_test = test_rows and m.state = 'sending' and m.next_attempt_at < now() - interval '10 minutes';
  return query
  with due as (
    select m.id from public.push_messages m join public.notification_queue q on q.id = m.queue_id
    where m.state = 'pending' and m.next_attempt_at <= now() and q.local_test = test_rows
    order by m.next_attempt_at limit greatest(n, 0) for update of m skip locked
  ), taken as (
    update public.push_messages m set state = 'sending', attempts = m.attempts + 1, next_attempt_at = now()
    from due where m.id = due.id
    returning m.id, m.device_id, m.queue_id, m.title, m.body, m.link, m.attempts
  )
  select t.id, dv.push_token, t.title, t.body, t.link, q.kind, t.attempts
  from taken t join public.devices dv on dv.id = t.device_id join public.notification_queue q on q.id = t.queue_id;
end;
$$;

/* Receipts due. The cron run waits 15 minutes, as Expo suggests; the live test asks at once (older_than). */
create function public.push_receipts_due(n integer, test_rows boolean default false, older_than interval default interval '15 minutes')
returns table (id uuid, ticket_id text, sent_at timestamptz, attempts integer)
language sql stable security definer set search_path = '' as $$
  select m.id, m.ticket_id, m.sent_at, m.attempts from public.push_messages m join public.notification_queue q on q.id = m.queue_id
  where m.state = 'sent' and m.ticket_id is not null and m.receipt_checked_at is null and m.sent_at <= now() - older_than and q.local_test = test_rows
  order by m.sent_at limit greatest(n, 0);
$$;

revoke all on function public.push_lease(integer, boolean), public.push_take(integer, boolean), public.push_receipts_due(integer, boolean, interval) from public, anon, authenticated;
grant execute on function public.push_lease(integer, boolean), public.push_take(integer, boolean), public.push_receipts_due(integer, boolean, interval) to service_role;

-- The cron only wakes push-send for real rows.
create or replace function private.push_tick() returns void
language plpgsql security definer set search_path = '' as $$
declare
  target text;
  secret text;
begin
  select decrypted_secret into target from vault.decrypted_secrets where name = 'push_send_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_send_secret';
  if target is null or secret is null then return; end if;
  if not exists (select 1 from public.notification_queue q where q.state in ('new', 'held') and not q.local_test and coalesce(q.send_after, q.created_at) <= now())
    and not exists (select 1 from public.push_messages m join public.notification_queue q on q.id = m.queue_id
      where not q.local_test and ((m.state = 'pending' and m.next_attempt_at <= now())
        or (m.state = 'sent' and m.ticket_id is not null and m.receipt_checked_at is null and m.sent_at < now() - interval '15 minutes'))) then
    return;
  end if;
  perform net.http_post(url := target, body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret), timeout_milliseconds := 55000);
end;
$$;
revoke all on function private.push_tick() from public, anon, authenticated;
