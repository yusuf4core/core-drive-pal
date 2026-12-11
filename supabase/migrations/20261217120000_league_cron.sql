-- The Monday reset. pg_cron keeps UTC and the UK does not, so this runs on every hour: the one at Monday 00:00 in the UK
-- finds the week has ended, and the rest find nothing to do.
create extension if not exists pg_cron;
select cron.schedule('league-week', '0 * * * *', $$select public.run_league_week()$$);
