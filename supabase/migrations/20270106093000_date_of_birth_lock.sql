-- The date of birth is set once: at sign-up (handle_new_user) or, for a Google account, by start_profile. Every age
-- rule on the server trusts it (16+, the under-18 rules, the Fuel card, body metrics, the coach, Squad and pushes), so a
-- member must not be able to change it afterwards. Before this, the own-row update policy let a 17 year old set an adult
-- date of birth and pass every 18+ check, or delete their profile and make it again with start_profile.
--
-- Now: once a profile has a date of birth, only the service role changes it (a correction by support). A missing or
-- under-16 date is still refused on every path by profiles_before_write and profiles_minimum_age.

create function public.profiles_date_of_birth_lock() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.date_of_birth is distinct from old.date_of_birth and coalesce(auth.role(), '') in ('authenticated', 'anon') then
    raise exception 'Your date of birth can’t be changed in the app. To correct it, email support@4corenutrition.com.'
      using errcode = 'insufficient_privilege', hint = 'date_of_birth_locked';
  end if;
  return new;
end;
$$;
-- Named to run before profiles_before_write (triggers fire in name order), so a member clearing it gets this message.
create trigger profiles_a_date_of_birth_lock before update of date_of_birth on public.profiles
  for each row execute function public.profiles_date_of_birth_lock();

-- A member cannot delete their own profile to make it again with a new date of birth. Nothing in the app deletes a
-- profile: account deletion removes the auth user (service role), which cascades.
drop policy "Own profile: delete" on public.profiles;
revoke delete on public.profiles from authenticated, anon;
