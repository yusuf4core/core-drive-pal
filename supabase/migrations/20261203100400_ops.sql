-- Phase A: ops. In-app feedback and client error logs.

create type public.feedback_kind as enum ('recommendation', 'food', 'general');

-- FeedbackRecord in packages/core/src/session-feedback.ts.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind public.feedback_kind not null default 'general',
  score smallint check (score between 0 and 10),
  comment text not null default '' check (char_length(comment) <= 2000),
  correct boolean,
  food_name text,
  context jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index feedback_user_idx on public.feedback (user_id, created_at desc);

create table public.error_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  message text not null check (char_length(message) <= 2000),
  stack text check (char_length(stack) <= 10000),
  route text,
  app_version text,
  platform public.device_platform,
  context jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index error_logs_created_idx on public.error_logs (created_at desc);

create trigger feedback_updated_at before update on public.feedback for each row execute function public.set_updated_at();
create trigger error_logs_updated_at before update on public.error_logs for each row execute function public.set_updated_at();

alter table public.feedback enable row level security;
alter table public.error_logs enable row level security;
