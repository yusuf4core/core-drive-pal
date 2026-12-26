-- The 4Core Fuel waitlist from 16 (the owner's instruction of 26 December 2026). Additive: one insert policy replaced.
-- Before: members 18 and over could join. Now: every member 16 and over, the app's own minimum age, read from the
-- profile's date of birth exactly as before. A member with no profile (or no date of birth) still cannot join.
-- The app shows the card from 16 only with FEATURES.fuelBrandFrom16 on (packages/core/src/fuel-waitlist.ts), which
-- must not be switched on before this is live and the privacy policy says 16. Select and delete are unchanged.
drop policy "Own rows: insert, adults only" on public.fuel_waitlist;
create policy "Own rows: insert, 16 and over" on public.fuel_waitlist for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.profiles p
      where p.id = user_id and p.date_of_birth <= current_date - interval '16 years'
    )
  );
