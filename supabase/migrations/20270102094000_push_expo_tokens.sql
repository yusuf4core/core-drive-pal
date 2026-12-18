-- Only phones with a token in Expo's own format get pushes. register_device already refuses anything else, so every
-- phone the app registers qualifies. Rows put in devices another way (the RLS test's made-up tokens, a hand-made row)
-- are never sent to Expo, so Expo never calls them dead and push-send never removes them. Their pushes are dropped as
-- "no-device", like any member without a phone.
create or replace function public.push_recipients(ids uuid[])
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
    coalesce((select jsonb_agg(jsonb_build_object('id', d.id)) from public.devices d
      where d.user_id = p.id and d.push_token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$'), '[]')
  from public.profiles p
  left join public.settings s on s.user_id = p.id
  left join public.notification_settings n on n.user_id = p.id
  where p.id = any(ids);
$$;
revoke all on function public.push_recipients(uuid[]) from public, anon, authenticated;
grant execute on function public.push_recipients(uuid[]) to service_role;

-- And push_take never hands one to the sender, in case a push was made for it before this.
create or replace function public.push_take(n integer, test_rows boolean default false)
returns table (id uuid, token text, title text, body text, link text, kind text, attempts integer)
language plpgsql security definer set search_path = '' as $$
begin
  update public.push_messages m set state = 'failed', error = 'interrupted'
  from public.notification_queue q
  where q.id = m.queue_id and q.local_test = test_rows and m.state = 'sending' and m.next_attempt_at < now() - interval '10 minutes';
  update public.push_messages m set state = 'failed', error = 'not-an-expo-token'
  from public.devices dv
  where dv.id = m.device_id and m.state = 'pending' and dv.push_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$';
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
revoke all on function public.push_take(integer, boolean) from public, anon, authenticated;
grant execute on function public.push_take(integer, boolean) to service_role;
