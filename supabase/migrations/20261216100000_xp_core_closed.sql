-- Closing one of the 4 Cores earns XP. In its own migration: a new enum value cannot be used in the same transaction.
alter type public.xp_event_type add value if not exists 'core_closed' before 'perfect_day';
