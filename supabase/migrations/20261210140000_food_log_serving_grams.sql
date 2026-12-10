-- Food logs keep the weight of one serving (grams, or millilitres for drinks), so a logged food can be shown and
-- re-portioned in servings or grams without reading its label. Older rows stay null and fall back to the label.
alter table public.food_logs
  add column serving_grams numeric(7, 1) check (serving_grams is null or serving_grams > 0);
