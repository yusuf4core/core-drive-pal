-- GPS runs, walks and rides recorded on the phone. The route stays private: cardio_sessions is own-rows only, and
-- Squad posts read only the distance (supabase/functions/squad). Share cards trim the ends on the phone.
alter type public.cardio_source add value if not exists 'GPS';
alter table public.cardio_sessions add column elevation_gain_m integer check (elevation_gain_m is null or elevation_gain_m >= 0);
comment on column public.cardio_sessions.route is 'Private. [lat, lng][] from a GPS session. Never shared whole: share cards hide the first and last 200 m.';
