-- Usage analytics consent: a new kind of answer in consents, recorded with a timestamp like the others.
-- Off for everyone until the member turns it on: no row means no consent. Adds an enum value only.
alter type public.consent_kind add value if not exists 'analytics';
