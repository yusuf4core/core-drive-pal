-- Strava deauthorise: the last step of a removal, fenced, and an hourly sweep. Additive: two new functions and one
-- cron job. No table, column or policy changes.
--
-- The connections edge function marks a member's Strava connection (last_error) when a deauthorise event arrives:
-- 'deauthorise_check' until Strava confirms the access is gone, then 'deauthorised' while the removal runs. A member
-- who never opens the app again would keep a marked connection, and their Strava data, for good. The sweep finishes
-- those removals (and asks Strava again about checks it could not confirm) without them.

-- 1. The tokens and the connection go together, and only while that same connection is still marked 'deauthorised'.
--    A member who connects Strava again clears the mark first (the sign-in return writes the connection before the new
--    tokens), so a removal still running from before can never delete the new connection or its tokens. The row is
--    locked first, so this and a reconnect never interleave. Returns whether it removed anything.
create function public.strava_finish_removal(p_user uuid, p_connection uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.health_connections c
    where c.id = p_connection and c.user_id = p_user and c.provider = 'strava' and c.last_error = 'deauthorised'
    for update;
  if not found then return false; end if;
  delete from public.health_tokens t where t.user_id = p_user and t.provider = 'strava';
  delete from public.health_connections c where c.id = p_connection;
  return true;
end;
$$;
revoke all on function public.strava_finish_removal(uuid, uuid) from public, anon, authenticated;
grant execute on function public.strava_finish_removal(uuid, uuid) to service_role;

-- 2. Every hour, pg_cron asks the connections function to sweep marked Strava connections, but only when there is one
--    older than five minutes (younger ones belong to the webhook run that wrote the mark). The address and the shared
--    secret are in Vault, put there by `bun run strava:cron` (never in git). Until then this does nothing.
create extension if not exists pg_net with schema extensions;

create function private.strava_sweep_tick() returns void
language plpgsql security definer set search_path = '' as $$
declare
  target text;
  secret text;
begin
  select decrypted_secret into target from vault.decrypted_secrets where name = 'strava_sweep_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'strava_sweep_secret';
  if target is null or secret is null then return; end if;
  if not exists (select 1 from public.health_connections c
    where c.provider = 'strava' and c.last_error in ('deauthorised', 'deauthorise_check') and c.updated_at < now() - interval '5 minutes') then
    return;
  end if;
  perform net.http_post(url := target, body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sweep-secret', secret), timeout_milliseconds := 120000);
end;
$$;
revoke all on function private.strava_sweep_tick() from public, anon, authenticated;

select cron.schedule('strava-sweep', '23 * * * *', $$select private.strava_sweep_tick()$$);
