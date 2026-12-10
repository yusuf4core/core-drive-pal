-- A set's reps column also holds seconds for timed work and metres for distance work (custom exercises), so it can
-- go past 200: up to 10,000 (10 km, or close to 3 hours).
alter table public.workout_sets drop constraint workout_sets_reps_check;
alter table public.workout_sets add constraint workout_sets_reps_check check (reps between 0 and 10000);
