-- Calories burned in workouts can add a capped share back to the day's kcal target, only if the member turns it on.
-- Off by default. packages/core (burnBackKcal) never applies it under 18, whatever this says.
alter table public.settings add column if not exists burn_back boolean not null default false;
