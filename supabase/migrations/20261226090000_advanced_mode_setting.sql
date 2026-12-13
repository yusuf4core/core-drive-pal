-- Advanced mode (Settings > Training): RIR and RPE, %1RM, e1RM trends, weekly sets per muscle, deloads and failure
-- guidance. Off by default. Kept on the account so it follows the member to a new phone; the phone keeps a copy so
-- it applies before sign-in and offline. The settings table's own-row policies already cover it.
alter table public.settings add column if not exists advanced_mode boolean not null default false;
