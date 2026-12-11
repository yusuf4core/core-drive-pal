-- Squad part 2, the moderation queue's tables. Words and photos that AI moderation flags are held here instead of being
-- posted, alongside the reports members make (public.reports). Only admins read any of it, through functions that
-- check public.admins; every action they take is logged. The queue's functions are in 20261219130000_moderation.sql.

-- Admins: added by a script with the secret key (packages/api/scripts/admin.ts), never by a member.
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create function private.is_admin(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = u);
$$;

/* Held back by the checks before anyone saw it. A copy of what was sent, and why it was held. */
create table public.held_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('message', 'post', 'comment', 'group', 'photo')),
  -- Where it was going: a chat, a post or a group.
  target_id uuid,
  content jsonb not null default '{}',
  reasons text[] not null default '{}',
  -- Suspected sexual content involving a child. Never shown in the app, never sent anywhere else.
  urgent boolean not null default false,
  -- The sender was shown where to find help.
  support boolean not null default false,
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  created_at timestamptz not null default now()
);
create index held_items_open on public.held_items (urgent desc, created_at) where status = 'open';

-- A moderator can pause a member's Squad for a while. While paused they cannot join groups, post, comment or send
-- messages. Its own table, so a member can read their own pause but never lift it.
create table public.squad_suspensions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  until timestamptz not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);

create function private.suspended(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.squad_suspensions s where s.user_id = u and s.until > now());
$$;

/* A warning from a moderator. The member sees it once, the next time they open Squad. */
create table public.member_warnings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  reason text not null default '',
  seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index member_warnings_user on public.member_warnings (user_id, created_at desc);

/* Every action a moderator takes, kept even after the member or the moderator is gone. */
create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('dismiss', 'delete', 'warn', 'suspend')),
  source text not null check (source in ('held', 'report')),
  item_id uuid not null,
  member_id uuid references auth.users (id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index moderation_actions_at on public.moderation_actions (created_at desc);

do $$
declare
  t text;
begin
  foreach t in array array['admins', 'held_items', 'squad_suspensions', 'member_warnings', 'moderation_actions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end;
$$;

-- Members read their own pause and warnings, and mark a warning seen. Nobody but admins reads the rest, and only
-- through the queue's functions.
grant select on public.squad_suspensions, public.member_warnings to authenticated;
grant update (seen_at) on public.member_warnings to authenticated;
create policy "Own row: select" on public.squad_suspensions for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own rows: select" on public.member_warnings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own rows: mark seen" on public.member_warnings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on function private.is_admin(uuid), private.suspended(uuid) from public, anon;
grant execute on function private.is_admin(uuid), private.suspended(uuid) to authenticated, service_role;
