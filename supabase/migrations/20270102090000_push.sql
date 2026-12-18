-- Push notifications. Additive: new columns with defaults, one new table, new functions and one cron job.
--
-- notification_queue already fills up (friend requests, messages, 1v1s, train together and the rest). The push-send
-- edge function now drains it every minute: it leases due items, decides each one with packages/core/src/push.ts at
-- send time (switches, under 18 rules, blocks, quiet hours, the daily cap), writes one push_messages row per phone for
-- what it sends, then sends those through Expo's push service and checks the receipts. A phone gets each item at most
-- once: push_messages is unique on (queue item, device), and a push that was handed to Expo is never handed over again.

-- 1. The queue's progress. Items queued before push existed are not sent: nobody wants a backlog on the first day.
alter table public.notification_queue
  add column if not exists state text not null default 'new' check (state in ('new', 'held', 'sent', 'dropped')),
  add column if not exists send_after timestamptz,
  add column if not exists leased_until timestamptz,
  add column if not exists decided_at timestamptz,
  add column if not exists reason text check (char_length(reason) <= 40);
update public.notification_queue set state = 'dropped', reason = 'before-push', decided_at = now() where state = 'new';
create index if not exists notification_queue_due on public.notification_queue (coalesce(send_after, created_at)) where state in ('new', 'held');
create index if not exists notification_queue_sent_today on public.notification_queue (user_id, decided_at) where state = 'sent';

alter table public.notification_queue drop constraint notification_queue_kind_check;
alter table public.notification_queue add constraint notification_queue_kind_check
  check (kind in ('friend_request', 'friend_accepted', 'nudge', 'comment', 'league_result', 'group_invite', 'group_joined', 'group_leader', 'message', 'challenge', 'warning', 'offer', 'test'));

-- 2. Under 18s get social and messaging pushes only once they turn one on themselves (push.ts SOCIAL_TYPES).
alter table public.notification_settings add column if not exists social_chosen boolean not null default false;

-- 3. Phones. One row per phone, keyed by its Expo push token. Registered through these functions, so a phone that
--    changes hands moves to the member now signed in on it, and an old token is replaced when the phone gets a new one.
create function public.register_device(token text, device_platform public.device_platform, version text default null, replaces text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if token is null or token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$' then raise exception 'Not a push token.' using errcode = '22023'; end if;
  if replaces is not null and replaces <> token then delete from public.devices where push_token = replaces and user_id = me; end if;
  delete from public.devices where push_token = token and user_id <> me;
  insert into public.devices (user_id, push_token, platform, app_version, last_seen_at)
  values (me, token, device_platform, left(version, 40), now())
  on conflict (push_token) do update set platform = excluded.platform, app_version = excluded.app_version, last_seen_at = now();
end;
$$;

/* Signing out: this phone stops getting the member's pushes. */
create function public.unregister_device(token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.devices where push_token = token and user_id = auth.uid();
$$;
revoke all on function public.register_device(text, public.device_platform, text, text), public.unregister_device(text) from public, anon;
grant execute on function public.register_device(text, public.device_platform, text, text), public.unregister_device(text) to authenticated;

-- 4. What was sent to each phone. Server only: members never read or write it. Goes with the queue item after 7 days.
create table public.push_messages (
  id uuid primary key default gen_random_uuid(),
  queue_id uuid not null references public.notification_queue (id) on delete cascade,
  device_id uuid not null references public.devices (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) <= 200),
  body text not null check (char_length(body) <= 400),
  link text not null check (char_length(link) <= 300),
  state text not null default 'pending' check (state in ('pending', 'sending', 'sent', 'failed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  ticket_id text,
  error text check (char_length(error) <= 200),
  sent_at timestamptz,
  receipt_checked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (queue_id, device_id)
);
create index push_messages_due on public.push_messages (next_attempt_at) where state = 'pending';
create index push_messages_receipts on public.push_messages (sent_at) where state = 'sent' and ticket_id is not null and receipt_checked_at is null;
create index push_messages_user on public.push_messages (user_id);
alter table public.push_messages enable row level security;
revoke all on public.push_messages from anon, authenticated;
grant all on public.push_messages to service_role;

-- 5. The sender's steps. service_role only.

/* Leases up to n due items for two minutes, oldest first, so two runs never decide the same item. */
create function public.push_lease(n integer) returns setof public.notification_queue
language sql security definer set search_path = '' as $$
  update public.notification_queue q set leased_until = now() + interval '2 minutes'
  where q.id in (
    select x.id from public.notification_queue x
    where x.state in ('new', 'held') and coalesce(x.send_after, x.created_at) <= now() and (x.leased_until is null or x.leased_until < now())
    order by x.created_at limit greatest(n, 0) for update skip locked
  )
  returning q.*;
$$;

/* What the rules need to know about each member: age, time zone, language, switches, today's count, blocks, phones. */
create function public.push_recipients(ids uuid[])
returns table (user_id uuid, minor boolean, time_zone text, language text, notifications jsonb, sent_today integer, blocked uuid[], devices jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id,
    p.age_band <> '18+',
    p.time_zone,
    s.language,
    to_jsonb(n),
    (select count(*)::integer from public.notification_queue q
      where q.user_id = p.id and q.state = 'sent' and q.kind not in ('warning', 'test')
        and q.decided_at >= (date_trunc('day', now() at time zone p.time_zone) at time zone p.time_zone)),
    coalesce((select array_agg(case when b.user_id = p.id then b.blocked_id else b.user_id end) from public.blocks b where p.id in (b.user_id, b.blocked_id)), '{}'),
    coalesce((select jsonb_agg(jsonb_build_object('id', d.id)) from public.devices d where d.user_id = p.id), '[]')
  from public.profiles p
  left join public.settings s on s.user_id = p.id
  left join public.notification_settings n on n.user_id = p.id
  where p.id = any(ids);
$$;

/*
 * Applies the decisions for leased items in one transaction: sent items get their push_messages rows (never twice),
 * held items wait until send_after, dropped and folded items say why. An item already decided by another run is left.
 * decisions: [{ id, state: 'sent' | 'held' | 'dropped', send_after?, reason?, messages?: [{ device_id, title, body, link }] }]
 */
create function public.push_apply(decisions jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  d record;
  n integer := 0;
begin
  for d in select * from jsonb_to_recordset(decisions) as x(id uuid, state text, send_after timestamptz, reason text, messages jsonb) loop
    update public.notification_queue q
    set state = d.state, send_after = d.send_after, reason = d.reason, decided_at = now(), leased_until = null
    where q.id = d.id and q.state in ('new', 'held');
    if not found then continue; end if;
    n := n + 1;
    if d.state = 'sent' then
      insert into public.push_messages (queue_id, device_id, user_id, title, body, link)
      select d.id, m.device_id, dv.user_id, m.title, m.body, m.link
      from jsonb_to_recordset(coalesce(d.messages, '[]')) as m(device_id uuid, title text, body text, link text)
      join public.devices dv on dv.id = m.device_id
      join public.notification_queue q on q.id = d.id and q.user_id = dv.user_id
      on conflict (queue_id, device_id) do nothing;
    end if;
  end loop;
  return n;
end;
$$;

/*
 * Takes up to n pushes that are due to go to Expo and marks them sending. A push left sending for 10 minutes (the
 * sender stopped part way) is marked failed, never sent again: Expo may already have it.
 */
create function public.push_take(n integer)
returns table (id uuid, token text, title text, body text, link text, kind text, attempts integer)
language plpgsql security definer set search_path = '' as $$
begin
  update public.push_messages set state = 'failed', error = 'interrupted' where state = 'sending' and next_attempt_at < now() - interval '10 minutes';
  return query
  with due as (
    select m.id from public.push_messages m
    where m.state = 'pending' and m.next_attempt_at <= now()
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

/* Pushes Expo accepted at least 15 minutes ago whose receipts have not been checked. */
create function public.push_receipts_due(n integer) returns table (id uuid, ticket_id text, sent_at timestamptz, attempts integer)
language sql stable security definer set search_path = '' as $$
  select m.id, m.ticket_id, m.sent_at, m.attempts from public.push_messages m
  where m.state = 'sent' and m.ticket_id is not null and m.receipt_checked_at is null and m.sent_at < now() - interval '15 minutes'
  order by m.sent_at limit greatest(n, 0);
$$;

/*
 * Records what Expo said, and removes phones it says are no longer registered (their pushes go with them).
 * results: [{ id, state, ticket_id?, error?, next_attempt_at?, receipt_checked? }]
 */
create function public.push_record(results jsonb, remove_devices uuid[] default '{}') returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.push_messages m set
    state = r.state,
    ticket_id = case when r.state = 'pending' then null else coalesce(r.ticket_id, m.ticket_id) end,
    error = left(r.error, 200),
    next_attempt_at = coalesce(r.next_attempt_at, m.next_attempt_at),
    sent_at = case when r.state = 'sent' then coalesce(m.sent_at, now()) when r.state = 'pending' then null else m.sent_at end,
    receipt_checked_at = case when coalesce(r.receipt_checked, false) then now() else m.receipt_checked_at end
  from jsonb_to_recordset(results) as r(id uuid, state text, ticket_id text, error text, next_attempt_at timestamptz, receipt_checked boolean)
  where m.id = r.id and r.state in ('pending', 'sent', 'failed');
  delete from public.devices where id = any(coalesce(remove_devices, '{}'));
end;
$$;

revoke all on function public.push_lease(integer), public.push_recipients(uuid[]), public.push_apply(jsonb), public.push_take(integer),
  public.push_receipts_due(integer), public.push_record(jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.push_lease(integer), public.push_recipients(uuid[]), public.push_apply(jsonb), public.push_take(integer),
  public.push_receipts_due(integer), public.push_record(jsonb, uuid[]) to service_role;

-- 6. For the app.

/* Development builds: queue a test push to yourself. Five an hour. */
create function public.send_test_push() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if (select count(*) from public.notification_queue q where q.user_id = me and q.kind = 'test' and q.created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Five test pushes an hour. Try again later.' using errcode = 'P0001';
  end if;
  insert into public.notification_queue (user_id, kind, payload) values (me, 'test', '{}');
end;
$$;

/* Whether a train together session is still open, so a tapped push can say it has ended. Nothing else about it. */
create function public.together_session_open(s uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.together_sessions t where t.id = s and t.status = 'open' and t.closes_at > now());
$$;
revoke all on function public.send_test_push(), public.together_session_open(uuid) from public, anon;
grant execute on function public.send_test_push(), public.together_session_open(uuid) to authenticated;

-- 7. Every minute, pg_cron asks push-send to drain the queue. The address and the shared secret are in Vault, put
--    there by `bun run push:cron` (never in git). Until then this does nothing.
create extension if not exists pg_net with schema extensions;

create function private.push_tick() returns void
language plpgsql security definer set search_path = '' as $$
declare
  target text;
  secret text;
begin
  select decrypted_secret into target from vault.decrypted_secrets where name = 'push_send_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_send_secret';
  if target is null or secret is null then return; end if;
  if not exists (select 1 from public.notification_queue q where q.state in ('new', 'held') and coalesce(q.send_after, q.created_at) <= now())
    and not exists (select 1 from public.push_messages m where (m.state = 'pending' and m.next_attempt_at <= now())
      or (m.state = 'sent' and m.ticket_id is not null and m.receipt_checked_at is null and m.sent_at < now() - interval '15 minutes')) then
    return;
  end if;
  perform net.http_post(url := target, body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret), timeout_milliseconds := 55000);
end;
$$;
revoke all on function private.push_tick() from public, anon, authenticated;

select cron.schedule('push-send', '* * * * *', $$select private.push_tick()$$);
