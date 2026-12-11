-- Squad part 2, chats: one chat with each friend and one for each group. Text, reactions and quick actions, read
-- receipts, unread counts, mute, leave and report. Messages are written only by the squad edge function, after the
-- word filter and AI moderation; members read them here, live through Supabase Realtime. Blocked members never see
-- each other's messages or reactions. The rules match packages/core/src/messages.ts.

-- 1. Messaging can be turned off in Settings, Squad.
alter table public.settings add column messages_on boolean not null default true;

-- 2. Tables.
create table public.chats (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'group')),
  group_id uuid unique references public.groups (id) on delete cascade,
  -- A direct chat's two members, lower id first, so there is only ever one chat for a pair.
  low_id uuid references auth.users (id) on delete cascade,
  high_id uuid references auth.users (id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'group' and group_id is not null and low_id is null and high_id is null)
    or (kind = 'direct' and group_id is null and low_id is not null and high_id is not null and low_id < high_id)),
  unique (low_id, high_id)
);

create table public.chat_members (
  chat_id uuid not null references public.chats (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  last_read_at timestamptz,
  muted boolean not null default false,
  -- A direct chat the member left. It comes back with the next message.
  hidden_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (chat_id, user_id)
);
create index chat_members_user on public.chat_members (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null default 'text' check (kind in ('text', 'nudge', 'cheer', 'train')),
  body text not null check (char_length(body) between 1 and 500),
  -- What checked the words: 'basic', 'ai', 'ai-unavailable' or 'fixed' for quick actions.
  moderation text not null default 'basic',
  -- Taken down by a moderator or deleted by the sender.
  removed_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_chat on public.messages (chat_id, created_at desc);
-- The hourly limit counts a member's own messages.
create index messages_user on public.messages (user_id, created_at desc);

create table public.message_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reaction text not null check (reaction in ('strong', 'fire', 'clap', 'love', 'laugh')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, reaction)
);

-- A reported message is hidden from the member who reported it, like posts and comments.
alter table public.hidden_items add column message_id uuid references public.messages (id) on delete cascade;
alter table public.hidden_items drop constraint hidden_items_check;
alter table public.hidden_items add constraint hidden_items_check check (num_nonnulls(post_id, comment_id, message_id) = 1);
alter table public.hidden_items drop constraint hidden_items_user_id_post_id_comment_id_key;
alter table public.hidden_items add constraint hidden_items_one unique nulls not distinct (user_id, post_id, comment_id, message_id);

-- 3. Who is in which chat. Security definer, so a policy can ask without the member reading the rows behind it.
create function private.in_chat(u uuid, c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.chat_members m where m.chat_id = c and m.user_id = u) and private.squad_on(u);
$$;
/* The other member of a direct chat, or null for a group chat. */
create function private.chat_other(c uuid, u uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select case when x.low_id = u then x.high_id when x.high_id = u then x.low_id end from public.chats x where x.id = c;
$$;
/* When the member joined the chat: a group's newcomers read from the day they joined. */
create function private.chat_joined(u uuid, c uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select m.joined_at from public.chat_members m where m.chat_id = c and m.user_id = u;
$$;
/* Whether a member can see a message: in its chat since before it was sent, no block with the sender. */
create function private.message_shown(u uuid, msg uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.messages m join public.chats c on c.id = m.chat_id
    where m.id = msg and private.in_chat(u, m.chat_id) and m.created_at >= private.chat_joined(u, m.chat_id)
      and (m.user_id = u or (m.removed_at is null and not private.blocked(u, m.user_id)))
      and (c.kind = 'group' or not private.blocked(u, private.chat_other(c.id, u)))
  );
$$;

-- 4. Each group has one chat, and its members are the group's members.
create function private.group_chat() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.chats (kind, group_id) values ('group', new.id);
  return null;
end;
$$;
create trigger groups_chat after insert on public.groups for each row execute function private.group_chat();

create function private.group_chat_members() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.chat_members (chat_id, user_id, joined_at)
    select c.id, new.user_id, new.joined_at from public.chats c where c.group_id = new.group_id
    on conflict do nothing;
    return null;
  end if;
  delete from public.chat_members m using public.chats c where c.group_id = old.group_id and m.chat_id = c.id and m.user_id = old.user_id;
  return null;
end;
$$;
create trigger group_members_chat after insert or delete on public.group_members for each row execute function private.group_chat_members();

-- Groups made before chats existed get theirs now.
insert into public.chats (kind, group_id) select 'group', g.id from public.groups g on conflict do nothing;
insert into public.chat_members (chat_id, user_id, joined_at)
select c.id, m.user_id, m.joined_at from public.group_members m join public.chats c on c.group_id = m.group_id on conflict do nothing;

/* A new message: the chat moves to the top, comes back for anyone who left it, and tells members who have not muted it. */
create function private.after_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.chats set last_message_at = new.created_at where id = new.chat_id;
  update public.chat_members set hidden_at = null where chat_id = new.chat_id and hidden_at is not null;
  -- The sender has read their own message.
  update public.chat_members set last_read_at = new.created_at where chat_id = new.chat_id and user_id = new.user_id;
  insert into public.notification_queue (user_id, kind, payload)
  select m.user_id, 'message', jsonb_build_object('chat', new.chat_id, 'from', new.user_id, 'kind', new.kind)
  from public.chat_members m
  where m.chat_id = new.chat_id and m.user_id <> new.user_id and not m.muted and not private.blocked(m.user_id, new.user_id);
  return null;
end;
$$;
create trigger messages_after_insert after insert on public.messages for each row execute function private.after_message();

-- 5. Row level security. Members read only the chats they are in. Messages are written by the squad edge function.
do $$
declare
  t text;
begin
  foreach t in array array['chats', 'chat_members', 'messages', 'message_reactions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end;
$$;

create policy "Own chats: select" on public.chats for select to authenticated
  using (private.in_chat((select auth.uid()), id) and (kind = 'group' or not private.blocked(low_id, high_id)));

-- Fellow members, for read receipts. Never anyone with a block between them.
create policy "Fellow members: select" on public.chat_members for select to authenticated
  using (private.in_chat((select auth.uid()), chat_id) and not private.blocked((select auth.uid()), user_id));
-- A member marks their own chat read and mutes it. Nothing else.
grant update (last_read_at, muted) on public.chat_members to authenticated;
create policy "Own row: update" on public.chat_members for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Shown messages: select" on public.messages for select to authenticated
  using (private.message_shown((select auth.uid()), id)
    and not exists (select 1 from public.hidden_items h where h.message_id = messages.id and h.user_id = (select auth.uid())));

grant insert, delete on public.message_reactions to authenticated;
create policy "Shown messages: select" on public.message_reactions for select to authenticated
  using (private.message_shown((select auth.uid()), message_id) and not private.blocked((select auth.uid()), user_id));
create policy "Own reactions: insert" on public.message_reactions for insert to authenticated
  with check ((select auth.uid()) = user_id and private.message_shown((select auth.uid()), message_id));
create policy "Own reactions: delete" on public.message_reactions for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Live updates. Realtime checks the policies above for each member before sending a change.
alter publication supabase_realtime add table public.messages, public.message_reactions, public.chat_members;

-- 6. What the app calls.

/* The chat with a friend, made the first time either of them opens it. */
create function public.open_direct_chat(friend uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  c uuid;
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not private.friends(me, friend) then raise exception 'You can only message friends.' using errcode = '42501'; end if;
  insert into public.chats (kind, low_id, high_id) values ('direct', least(me, friend), greatest(me, friend))
  on conflict (low_id, high_id) do update set kind = excluded.kind
  returning id into c;
  insert into public.chat_members (chat_id, user_id) values (c, me), (c, friend) on conflict do nothing;
  update public.chat_members set hidden_at = null where chat_id = c and user_id = me;
  return c;
end;
$$;

/* The member's chats, newest first, each with its last message and unread count. */
create function public.my_chats()
returns table (id uuid, kind text, group_id uuid, other_id uuid, title text, avatar_path text, colour text, muted boolean, unread integer,
  last_kind text, last_body text, last_user_id uuid, last_first_name text, last_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.kind, c.group_id, o.other, coalesce(g.name, private.first_name(o.other)), case when c.kind = 'direct' then private.avatar(o.other) end, g.colour,
    m.muted,
    (select count(*)::integer from public.messages x
      where x.chat_id = c.id and x.user_id is distinct from auth.uid() and x.removed_at is null and x.created_at >= m.joined_at
        and (m.last_read_at is null or x.created_at > m.last_read_at) and not private.blocked(auth.uid(), x.user_id)
        and not exists (select 1 from public.hidden_items h where h.message_id = x.id and h.user_id = auth.uid())),
    l.kind, l.body, l.user_id, private.first_name(l.user_id), coalesce(l.created_at, c.created_at)
  from public.chat_members m
  join public.chats c on c.id = m.chat_id
  left join public.groups g on g.id = c.group_id
  left join lateral (select private.chat_other(c.id, auth.uid()) as other) o on true
  left join lateral (
    select x.kind, x.body, x.user_id, x.created_at from public.messages x
    where x.chat_id = c.id and x.removed_at is null and x.created_at >= m.joined_at and not private.blocked(auth.uid(), x.user_id)
      and not exists (select 1 from public.hidden_items h where h.message_id = x.id and h.user_id = auth.uid())
    order by x.created_at desc limit 1
  ) l on true
  where m.user_id = auth.uid() and private.squad_on(auth.uid()) and m.hidden_at is null
    and ((c.kind = 'group' and g.removed_at is null) or (c.kind = 'direct' and not private.blocked(auth.uid(), o.other)))
  order by coalesce(l.created_at, c.created_at) desc;
$$;

/* A chat's heading and its members, with when each last read it, for receipts. */
create function public.chat_info(chat uuid)
returns table (id uuid, kind text, group_id uuid, other_id uuid, title text, colour text, muted boolean, can_send boolean, members jsonb)
language sql stable security definer set search_path = '' as $$
  select c.id, c.kind, c.group_id, o.other, coalesce(g.name, private.first_name(o.other)), g.colour, me.muted,
    case when c.kind = 'group' then g.removed_at is null else private.friends(auth.uid(), o.other) and coalesce((select s.messages_on from public.settings s where s.user_id = o.other), false) end
      and coalesce((select s.messages_on from public.settings s where s.user_id = auth.uid()), false) and not private.suspended(auth.uid()),
    coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'firstName', private.first_name(m.user_id), 'avatarPath', private.avatar(m.user_id), 'lastReadAt', m.last_read_at) order by m.joined_at)
      from public.chat_members m where m.chat_id = c.id and not private.blocked(auth.uid(), m.user_id)), '[]')
  from public.chats c
  join public.chat_members me on me.chat_id = c.id and me.user_id = auth.uid()
  left join public.groups g on g.id = c.group_id
  left join lateral (select private.chat_other(c.id, auth.uid()) as other) o on true
  where private.in_chat(auth.uid(), c.id) and (c.kind = 'group' or not private.blocked(auth.uid(), o.other));
$$;

/* A page of messages, newest first, with reactions. Runs as the member, so the policies decide what is in it. */
create function public.chat_messages(chat uuid, before timestamptz default null, max_messages integer default 40)
returns table (id uuid, user_id uuid, first_name text, avatar_path text, kind text, body text, created_at timestamptz, reactions jsonb)
language sql stable security invoker set search_path = '' as $$
  select m.id, m.user_id, private.first_name(m.user_id), private.avatar(m.user_id), m.kind, case when m.removed_at is null then m.body else '' end, m.created_at,
    coalesce((select jsonb_agg(jsonb_build_object('userId', r.user_id, 'reaction', r.reaction)) from public.message_reactions r where r.message_id = m.id), '[]')
  from public.messages m
  where m.chat_id = chat and (before is null or m.created_at < before)
  order by m.created_at desc
  limit least(greatest(max_messages, 1), 100);
$$;

create function public.mark_chat_read(chat uuid) returns void
language sql security definer set search_path = '' as $$
  update public.chat_members set last_read_at = now() where chat_id = chat and user_id = auth.uid();
$$;

create function public.mute_chat(chat uuid, mute boolean) returns void
language sql security definer set search_path = '' as $$
  update public.chat_members set muted = mute where chat_id = chat and user_id = auth.uid();
$$;

/* Leaving a direct chat hides it until the next message. Leaving a group's chat leaves the group. */
create function public.leave_chat(chat uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.chats;
begin
  select * into c from public.chats x where x.id = chat;
  if c.id is null or not private.in_chat(auth.uid(), chat) then return; end if;
  if c.kind = 'group' then
    delete from public.group_members where group_id = c.group_id and user_id = auth.uid();
  else
    update public.chat_members set hidden_at = now(), last_read_at = now() where chat_id = chat and user_id = auth.uid();
  end if;
end;
$$;

/* Gives or takes back a reaction. */
create function public.react_to_message(message uuid, reaction text, give boolean default true) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if give then
    insert into public.message_reactions (message_id, reaction) values (message, react_to_message.reaction) on conflict do nothing;
  else
    delete from public.message_reactions r where r.message_id = message and r.user_id = (select auth.uid()) and r.reaction = react_to_message.reaction;
  end if;
end;
$$;

-- 7. Reports now cover messages, group posts and groups.
alter table public.reports drop constraint reports_kind_check;
alter table public.reports add constraint reports_kind_check check (kind in ('member', 'post', 'comment', 'message', 'group'));

create or replace function public.report_item(what text, subject uuid, why text, details text default '') returns void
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
    from public.posts p where p.id = subject
      and ((p.visibility = 'friends' and private.friends(me, p.user_id)) or (p.visibility = 'groups' and private.share_group(me, p.user_id)));
  elsif what = 'comment' then
    select c.user_id, jsonb_build_object('body', c.body, 'post', c.post_id) into author, saved
    from public.post_comments c join public.posts p on p.id = c.post_id
    where c.id = subject and (p.user_id = me or private.friends(me, p.user_id) or (p.visibility = 'groups' and private.share_group(me, p.user_id)));
  elsif what = 'message' then
    select m.user_id, jsonb_build_object('body', m.body, 'kind', m.kind, 'chat', m.chat_id) into author, saved
    from public.messages m where m.id = subject and private.message_shown(me, m.id);
  elsif what = 'group' then
    select g.created_by, jsonb_build_object('name', g.name, 'description', g.description) into author, saved
    from public.groups g where g.id = subject and (private.in_group(me, g.id) or exists (select 1 from public.group_invites i where i.group_id = g.id and i.to_id = me));
    -- A group is reported to its owner's account even when someone else made it.
    select coalesce((select m.user_id from public.group_members m where m.group_id = subject and m.role = 'owner'), author) into author;
  end if;
  if author is null or author = me then raise exception 'That’s not there any more.' using errcode = 'P0002'; end if;
  insert into public.reports (user_id, kind, subject_id, reported_id, reason, note, content) values (me, what, subject, author, why, left(coalesce(details, ''), 300), saved)
  on conflict (user_id, kind, subject_id) do nothing;
  if what = 'post' then insert into public.hidden_items (user_id, post_id) values (me, subject) on conflict do nothing; end if;
  if what = 'comment' then insert into public.hidden_items (user_id, comment_id) values (me, subject) on conflict do nothing; end if;
  if what = 'message' then insert into public.hidden_items (user_id, message_id) values (me, subject) on conflict do nothing; end if;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['open_direct_chat(uuid)', 'my_chats()', 'chat_info(uuid)', 'chat_messages(uuid, timestamptz, integer)', 'mark_chat_read(uuid)', 'mute_chat(uuid, boolean)',
    'leave_chat(uuid)', 'react_to_message(uuid, text, boolean)', 'report_item(text, uuid, text, text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

revoke all on function private.in_chat(uuid, uuid), private.chat_other(uuid, uuid), private.chat_joined(uuid, uuid), private.message_shown(uuid, uuid),
  private.group_chat(), private.group_chat_members(), private.after_message() from public, anon, authenticated;
grant execute on function private.in_chat(uuid, uuid), private.chat_other(uuid, uuid), private.chat_joined(uuid, uuid), private.message_shown(uuid, uuid) to authenticated, service_role;
