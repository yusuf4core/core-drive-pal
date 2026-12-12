-- GPS walks (Google sign-in and GPS runs) log as the built-in exercise sport-walk, which had no muscle weights. Exactly
-- its rows in builtInMuscleRows() (packages/core/src/muscle-regions.ts); packages/api/tests/workouts.ts checks they agree.
insert into public.exercise_muscles (exercise_id, region, weight) values
  ('sport-walk', 'quadriceps', 1),
  ('sport-walk', 'calves', 1),
  ('sport-walk', 'gluteal', 0.5),
  ('sport-walk', 'hamstring', 0.5)
on conflict do nothing;

-- A GPS session counts as the plan's cardio session only at 80% of its distance or time. Short of that it is saved as
-- an extra session with the share it reached: that share of workout XP and of Performance, never closing it.
-- game-sync reads it (packages/core/src/workout-credit.ts). Null for every other workout, so nothing already scored changes.
alter table public.workouts add column target_share numeric(4, 3)
  check (target_share is null or (target_share >= 0 and target_share < 1));
