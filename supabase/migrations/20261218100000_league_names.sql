-- Leagues show usernames, a member's league always matches the one they moved to, and friends see each other's league.

-- 1. “Hide me in leagues” takes the place of the opt-in to show a first name.
alter table public.settings add column hide_in_leagues boolean not null default false;
update public.settings s set hide_in_leagues = true
from public.profiles p where p.id = s.user_id and p.date_of_birth > current_date - interval '18 years';
alter table public.settings drop column league_name;

-- Under 18s start with Squad and posts off, and hidden in leagues. With no date of birth, the same.
create or replace function private.settings_by_age() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_minor(new.user_id) then
    new.squad_on := false;
    new.posts_on := false;
    new.hide_in_leagues := true;
  end if;
  return new;
end;
$$;

/* This week's league. Friends show a first name, and everyone else a username. Someone who hides is “Member” to all. */
drop function public.my_league();
create function public.my_league() returns table (tier public.league_tier, starts_at timestamptz, ends_at timestamptz, size integer, member_key text, user_id uuid, first_name text, username text, avatar_path text, weekly_xp integer, reached_at timestamptz, joined_at timestamptz, rank integer, is_me boolean, is_friend boolean)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select l.* from public.league_members m join public.leagues l on l.id = m.league_id
    where m.user_id = auth.uid() and l.closed_at is null and l.week_key = private.uk_week() limit 1
  ), ranked as (
    select m.*, row_number() over (order by m.weekly_xp desc, m.reached_at, m.created_at, m.user_id)::integer as place, count(*) over ()::integer as n,
      m.user_id = auth.uid() as me,
      coalesce((select s.squad_on and not s.hide_in_leagues from public.settings s where s.user_id = m.user_id), false) as shown,
      private.friends(auth.uid(), m.user_id) as friend
    from public.league_members m join mine on mine.id = m.league_id
  )
  select mine.tier, mine.starts_at, mine.ends_at, r.n, md5(r.id::text), case when r.me or (r.friend and r.shown) then r.user_id end,
    case when r.me or (r.friend and r.shown) then private.first_name(r.user_id) end,
    case when r.me or r.shown then private.username(r.user_id) end,
    case when r.me or (r.friend and r.shown) then private.avatar(r.user_id) end,
    r.weekly_xp, r.reached_at, r.created_at, r.place, r.me, r.friend and r.shown
  from ranked r cross join mine
  where r.me or not private.blocked(auth.uid(), r.user_id)
  order by r.place;
$$;

/* How the member's last finished league went, and how many were in it. */
drop function public.my_last_league();
create function public.my_last_league() returns table (week_key text, tier public.league_tier, rank smallint, outcome public.league_outcome, size integer)
language sql stable security definer set search_path = '' as $$
  select l.week_key, l.tier, m.rank, m.outcome, (select count(*)::integer from public.league_members x where x.league_id = l.id)
  from public.league_members m join public.leagues l on l.id = m.league_id
  where m.user_id = auth.uid() and m.outcome is not null order by l.ends_at desc limit 1;
$$;

/* Friends, and requests both ways. A request shows a name and nothing more. */
drop function public.squad_people();
create function public.squad_people() returns table (id uuid, first_name text, username text, avatar_path text, relation text, level smallint, streak integer, weekly_xp integer, league_tier public.league_tier, since timestamptz, nudged boolean, nudged_me_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.id, private.first_name(o.id), private.username(o.id), private.avatar(o.id), o.relation,
    case when o.relation = 'friend' then g.level end,
    case when o.relation = 'friend' then coalesce(private.streak_now(o.id), 0) end,
    case when o.relation = 'friend' then (case when g.week_key = private.uk_week() then g.weekly_xp else 0 end) end,
    -- Nothing for a friend who has left leagues, or hides in them.
    case when o.relation = 'friend' and s.leagues and not s.hide_in_leagues then g.league_tier end,
    o.since,
    exists (select 1 from public.nudges n where n.user_id = auth.uid() and n.to_id = o.id and n.created_at > now() - interval '20 hours'),
    (select max(n.created_at) from public.nudges n where n.user_id = o.id and n.to_id = auth.uid() and n.created_at > now() - interval '2 days')
  from (
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as id,
      case when f.status = 'accepted' then 'friend' when f.requester_id = auth.uid() then 'outgoing' else 'incoming' end as relation,
      coalesce(f.accepted_at, f.created_at) as since
    from public.friendships f where auth.uid() in (f.requester_id, f.addressee_id)
  ) o
  left join public.game_state g on g.user_id = o.id
  left join public.settings s on s.user_id = o.id
  where private.squad_on(auth.uid()) and private.squad_on(o.id) and not private.blocked(auth.uid(), o.id);
$$;
revoke all on function public.my_league(), public.my_last_league(), public.squad_people() from public, anon;
grant execute on function public.my_league(), public.my_last_league(), public.squad_people() to authenticated;

/* A member who moved up or down, but is already in a league of their old tier this week, moves to one of the new tier
   with their XP. So the league on screen is always the one they were told they moved to. */
create function private.match_tiers(v_week text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r record;
begin
  for r in
    select m.id, g.league_tier, g.level from public.league_members m
    join public.leagues l on l.id = m.league_id and l.week_key = v_week and l.closed_at is null
    join public.game_state g on g.user_id = m.user_id
    where l.tier <> g.league_tier
    order by m.user_id
  loop
    update public.league_members set league_id = private.open_league(v_week, r.league_tier, r.level) where id = r.id;
  end loop;
end;
$$;
revoke all on function private.match_tiers(text) from public, anon, authenticated;

create or replace function private.run_league_week(force_start boolean default false) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  closed integer := 0;
begin
  if not force_start and not exists (select 1 from public.leagues where closed_at is null and ends_at <= now()) then return 0; end if;
  perform pg_advisory_xact_lock(hashtextextended('league-week', 0));
  for v_id in select id from public.leagues where closed_at is null and ends_at <= now() order by ends_at loop
    if private.close_league(v_id) then closed := closed + 1; end if;
  end loop;
  perform private.match_tiers(private.uk_week(now()));
  perform private.start_league_week(private.uk_week(now()), private.uk_week(now() - interval '7 days'));
  delete from public.notification_queue where created_at < now() - interval '7 days';
  return closed;
end;
$$;
