-- A group's page updates live as members join, leave or are removed. Inserts reach only fellow members (the select
-- policy on group_members); a delete carries only its key, so the app just reloads the list it already may see.
alter publication supabase_realtime add table public.group_members;
