-- Display: which side of the screen the floating + Log button sits on. LogButtonSide in packages/core/src/display.ts.
alter table public.settings
  add column log_button_side text not null default 'right' check (log_button_side in ('right', 'left'));
