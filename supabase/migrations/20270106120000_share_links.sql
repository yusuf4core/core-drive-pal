-- Public share links: a page on app.4corefuel.com, open to anyone with the link, showing one share card. Additive only.
-- The rules are packages/core/src/share-links.ts. Links are made and deleted only by the squad edge function
-- (actions share-link and delete-share-link), which checks the caller, the age rule (18+ in this version), Strava, the
-- rate limit and the picture (metadata stripped, AI image moderation) before anything is public.
--
-- The public reads only through public_share_link(id): the card's first name, title, stats and picture, and the friend
-- code for Join 4Core while the member can be found. Nothing for a deleted or unknown link.
create table public.share_links (
  id text primary key check (id ~ '^[A-Za-z0-9]{22}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('workout', 'league')),
  card text not null check (card in ('summary', 'route', 'exercises', 'muscles', 'perspective', 'league')),
  workout_id uuid references public.workouts (id) on delete set null,
  first_name text check (char_length(first_name) <= 20),
  title text not null default '' check (char_length(title) <= 80),
  stats jsonb not null default '[]'::jsonb check (jsonb_typeof(stats) = 'array' and jsonb_array_length(stats) <= 6),
  image_path text not null check (image_path ~ '^[A-Za-z0-9]{22}\.jpg$'),
  width integer not null check (width = 1080),
  height integer not null check (height in (1920, 1350)),
  moderation text not null default 'unchecked',
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index share_links_user_created on public.share_links (user_id, created_at desc);

alter table public.share_links enable row level security;
revoke all on public.share_links from anon, authenticated;
-- A member reads their own links (Profile > Shared links). Making and deleting go through the squad function.
grant select on public.share_links to authenticated;
grant all on public.share_links to service_role;

create policy "Own rows: select" on public.share_links for select to authenticated
  using ((select auth.uid()) = user_id);

-- The one public read. Must return exactly PUBLIC_SHARE_FIELDS in packages/core/src/share-links.ts (a test checks).
create function public.public_share_link(link_id text)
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
    and l.deleted_at is null;
$$;
revoke all on function public.public_share_link(text) from public;
grant execute on function public.public_share_link(text) to anon, authenticated, service_role;

-- The card pictures. Public to read by exact path (<link id>.jpg, 22 random letters), never listed: there is no
-- select policy, so nobody but the service role can list the bucket. Only the squad function writes and removes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('share-cards', 'share-cards', true, 1500000, array['image/jpeg'])
on conflict (id) do nothing;
