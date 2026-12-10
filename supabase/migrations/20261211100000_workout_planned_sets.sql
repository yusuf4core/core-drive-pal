-- Planned working sets when a workout started, from its plan session or template. Performance closes at half of
-- them, and workout XP scales with the share done (packages/core/src/workout-credit.ts). Older workouts have none
-- and keep full credit.
alter table public.workouts
  add column planned_sets smallint check (planned_sets is null or planned_sets between 0 and 200);
