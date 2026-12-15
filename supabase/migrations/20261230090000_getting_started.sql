-- Getting started on Today: which items the member dismissed, kept on the account so it follows them to another phone.
-- The rules are packages/core/src/getting-started.ts. Adds a column only; settings already has own-row policies.
alter table public.settings add column if not exists getting_started jsonb not null default '{}'::jsonb;
