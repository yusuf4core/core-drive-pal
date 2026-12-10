-- The workout logger. Sets carry their own timing and warm-up flag, a workout is saved while it is live and
-- finished later (by the member, or automatically after 30 minutes without a set), and feedback is one per workout.

-- 1. Set timing. started_at is when the member tapped Start set, completed_at when they ticked it. rest_seconds is
--    the rest actually taken before the set: from the previous tick to Start set. A set ticked without Start set has
--    no started_at and no rest_seconds. rest_sec (already here) stays the planned rest for the exercise.
alter table public.workout_sets
  add column started_at timestamptz,
  add column completed_at timestamptz,
  add column rest_seconds integer check (rest_seconds is null or rest_seconds between 0 and 86400),
  add constraint workout_sets_timing_order check (started_at is null or completed_at is null or completed_at >= started_at);

-- Warm-up sets are kept and shown, never counted in volume or records. set_type already says so; is_warmup reads it.
alter table public.workout_sets
  add column is_warmup boolean generated always as (set_type = 'warmup') stored;

-- 2. Live and finished workouts. A live workout has no finished_at: its sets are saved as they are ticked, so nothing
--    is lost if the app closes. Only finished workouts count for the 4 Cores, XP, streaks and leagues.
alter table public.workouts
  add column finished_at timestamptz default now(),
  add column auto_finished boolean not null default false;

update public.workouts
set finished_at = coalesce(started_at + make_interval(mins => duration_min), created_at);

alter table public.workouts
  add constraint workouts_finish_after_start check (finished_at is null or started_at is null or finished_at >= started_at),
  add constraint workouts_auto_finished_is_finished check (not auto_finished or finished_at is not null);

-- One live workout per member at a time.
create unique index workouts_one_live_per_user on public.workouts (user_id) where finished_at is null;

-- 3. One feedback answer per workout, so answering again replaces it. Feedback with no workout is not limited
--    (nulls are distinct).
alter table public.session_feedback add constraint session_feedback_one_per_workout unique (workout_id);
