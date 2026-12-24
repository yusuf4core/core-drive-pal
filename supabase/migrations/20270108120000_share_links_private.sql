-- Public share links, third review of #95. Additive: nothing here is live yet, and share_links is empty.
--
-- 1. The pictures are private. The bucket is no longer public: the only way to a picture is the share-page edge
--    function, which first checks the link is live (public_share_link) and the server switch is on, so a deleted,
--    taken-down, suspended or switched-off link's picture stops loading as soon as the site's one-minute cache ends.
-- 2. public_share_link is for the share-page function only (service role), so the switch covers the words too.
-- 3. A member sees their own live links' pictures in Shared links (a select policy for the owner, for signed links).
-- 4. The live-link cap counts attempts still being made: an attempt is open from its claim until the squad function
--    settles it (made or refused), so links sent together cannot pass SHARE_LINKS_LIVE_MAX.

-- ------------------------------------------------------------------------------------------------ The pictures

update storage.buckets set public = false where id = 'share-cards';

-- A member may read (and so sign a link to) the picture of their own live link, nothing else. Nobody can list the
-- bucket or write to it but the service role.
create policy "Share cards: owner reads own live pictures" on storage.objects for select to authenticated
  using (
    bucket_id = 'share-cards'
    and exists (
      select 1 from public.share_links l
      where l.image_path = storage.objects.name and l.user_id = (select auth.uid()) and l.deleted_at is null
    )
  );

-- ------------------------------------------------------------------------------------------------ The public read

revoke execute on function public.public_share_link(text) from anon, authenticated;
grant execute on function public.public_share_link(text) to service_role;

-- ------------------------------------------------------------------------------------------------ The live-link cap

-- When the squad function finished with an attempt (a link made, or refused after the claim). Null while it runs.
alter table public.share_link_attempts add column settled_at timestamptz;

/*
 * As before, and the live count includes attempts still open (claimed in the last 5 minutes and not settled), all
 * under the member's lock. Returns the attempt's id, which the squad function settles when it is done.
 */
create or replace function public.claim_share_link(p_user uuid, p_per_minute integer, p_per_day integer, p_live_max integer)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  minute integer;
  day integer;
  pending integer;
  live integer;
  attempt uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('share_link_attempts:' || p_user::text, 0));
  delete from public.share_link_attempts where user_id = p_user and created_at < now() - interval '1 day';
  select count(*) filter (where created_at > now() - interval '1 minute'),
         count(*),
         count(*) filter (where settled_at is null and created_at > now() - interval '5 minutes')
    into minute, day, pending
  from public.share_link_attempts where user_id = p_user;
  select count(*) into live from public.share_links where user_id = p_user and deleted_at is null;
  if live + pending >= p_live_max then return jsonb_build_object('ok', false, 'reason', 'full'); end if;
  if day >= p_per_day then return jsonb_build_object('ok', false, 'reason', 'tooMany'); end if;
  if minute >= p_per_minute then return jsonb_build_object('ok', false, 'reason', 'slowDown'); end if;
  insert into public.share_link_attempts (user_id) values (p_user) returning id into attempt;
  return jsonb_build_object('ok', true, 'attempt', attempt);
end;
$$;
revoke all on function public.claim_share_link(uuid, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_share_link(uuid, integer, integer, integer) to service_role;
