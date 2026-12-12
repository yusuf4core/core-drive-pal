-- Google (and later Apple) sign-in. An account made from a Google ID token has no date of birth, so it cannot have a
-- profile yet: the 16+ rule needs one. Such an account starts empty. The app then either makes the profile from the
-- onboarding answers on the phone (start_profile, below) or, when there are none, deletes the empty account and sends
-- the person through onboarding first. Email sign-ups are unchanged: no date of birth still fails the sign-up.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  provider text := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
begin
  if provider <> 'email' and nullif(meta ->> 'date_of_birth', '') is null then
    return new;
  end if;
  insert into public.profiles (id, first_name, date_of_birth, age_band)
  values (new.id, coalesce(meta ->> 'first_name', ''), (meta ->> 'date_of_birth')::date, '18+');
  insert into public.settings (user_id) values (new.id);
  insert into public.notification_settings (user_id, offers) values (new.id, coalesce((meta ->> 'marketing_consent')::boolean, false));
  insert into public.game_state (user_id) values (new.id);
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Makes the signed-in member's profile and default rows, as sign-up does, when they have none. The profile trigger
-- still refuses a missing or under-16 date of birth. Returns false, and changes nothing, when the profile exists.
create or replace function public.start_profile(p_date_of_birth date, p_first_name text, p_marketing_consent boolean default false)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in first.' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from public.profiles where id = me) then
    return false;
  end if;
  insert into public.profiles (id, first_name, date_of_birth, age_band)
  values (me, left(coalesce(trim(p_first_name), ''), 40), p_date_of_birth, '18+');
  insert into public.settings (user_id) values (me) on conflict do nothing;
  insert into public.notification_settings (user_id, offers) values (me, coalesce(p_marketing_consent, false)) on conflict do nothing;
  insert into public.game_state (user_id) values (me) on conflict do nothing;
  return true;
end;
$$;
revoke all on function public.start_profile(date, text, boolean) from public, anon;
grant execute on function public.start_profile(date, text, boolean) to authenticated;
