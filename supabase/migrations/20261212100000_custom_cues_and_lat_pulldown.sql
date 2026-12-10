-- 1. Custom exercises keep the member's own how-to cues. The app never shows generic cues for them.
alter table public.custom_exercises
  add column cues text[] not null default '{}',
  add constraint custom_exercises_cues_count check (cardinality(cues) <= 6),
  add constraint custom_exercises_cues_length check (char_length(array_to_string(cues, '')) <= 720);
comment on column public.custom_exercises.cues is 'The member''s own how-to cues, at most six.';

-- 2. The library had two Lat Pulldowns. cable-lat-pulldown is merged into lat-pulldown
-- (MERGED_EXERCISE_IDS in packages/core/src/exercises.ts). Past sets move across so history stays in one place.
update public.workout_sets set exercise_id = 'lat-pulldown' where exercise_id = 'cable-lat-pulldown';
delete from public.exercise_muscles where exercise_id = 'cable-lat-pulldown' and user_id is null;
