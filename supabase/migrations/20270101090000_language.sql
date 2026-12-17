-- The member's chosen app language (docs/languages.md). Null means follow the phone's language when the app supports
-- it, otherwise English (UK). Edge functions read it to answer in the member's language.
-- Additive: one nullable column on a table members already read and write their own row of.
alter table public.settings
  add column language text
  check (language is null or language ~ '^[a-z]{2,3}(-[A-Z]{2})?$');

comment on column public.settings.language is 'App language as a BCP 47 tag (en-GB), or null for the phone''s language.';
