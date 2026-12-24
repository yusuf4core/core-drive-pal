-- Under 18s on the profile itself. body_measurements already refuses body fat and waist under 18
-- (body_measurements_youth), but the profile columns were open to a direct update. The rules match core:
--   checkTarget (packages/core/src/body-metrics.ts): under 18s may aim to gain or keep steady, never below their
--   current weight and never with a lose goal. The current weight is the newest weigh-in, else the profile's weight,
--   as the target sheet has it. The adult limits (BMI 18.5, 40 kg, 1% a week) stay in core only.
--   metricsFor: under 18s track no body fat, so profiles.body_fat_pct cannot be set for them, by anyone.
-- Under 18 is by the date of birth at the time of the write. Clearing a target or body fat is always allowed, and a
-- value already saved (from before a date of birth correction) is left alone until it is written.

create function public.profiles_youth_body() returns trigger
language plpgsql set search_path = '' as $$
declare
  youth boolean := new.date_of_birth is null or new.date_of_birth > current_date - interval '18 years';
  current_kg numeric;
begin
  if not youth then
    return new;
  end if;

  -- From body_measurements_set_profile (a trigger, so depth 2) it is the newest saved reading, which
  -- body_measurements_youth already refuses for under 18s: only an older one from before a correction gets here.
  if new.body_fat_pct is not null and pg_trigger_depth() < 2 and (tg_op = 'INSERT' or new.body_fat_pct is distinct from old.body_fat_pct) then
    raise exception 'Body fat is not tracked under 18.' using errcode = 'check_violation', hint = 'youth_body_fat';
  end if;

  if new.target_weight_kg is not null and (
    tg_op = 'INSERT'
    or new.target_weight_kg is distinct from old.target_weight_kg
    or (new.goal is distinct from old.goal and new.goal = 'lose')
  ) then
    select w.weight_kg into current_kg from public.weigh_ins w where w.user_id = new.id order by w.weighed_on desc limit 1;
    current_kg := coalesce(current_kg, new.weight_kg);
    if new.goal = 'lose' or (current_kg is not null and new.target_weight_kg < current_kg) then
      raise exception 'We don’t set weight-loss targets under 18.' using errcode = 'check_violation', hint = 'youth_target';
    end if;
  end if;
  return new;
end;
$$;
create trigger profiles_youth_body before insert or update on public.profiles
  for each row execute function public.profiles_youth_body();
