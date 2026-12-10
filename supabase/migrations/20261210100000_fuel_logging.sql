-- Fuel logging: where each food log came from, whether it was edited before saving, and the portion it was
-- logged in. Adds a shared, read-only foods catalogue that barcode lookups and search fall back to.

-- 1. Sources. 'quick-add', 'search' and 'barcode' already exist.
alter type public.log_source add value if not exists 'describe';
alter type public.log_source add value if not exists 'copy';
alter type public.log_source add value if not exists 'saved-meal';

-- 2. Food logs keep the portion as entered, so a recent food can be logged again and re-portioned.
--    food_id points at what was logged: a catalogue id, 'saved:<uuid>' or 'off:<barcode>'.
alter table public.food_logs
  add column edited boolean not null default false,
  add column food_id text,
  add column unit text not null default 'serving' check (unit in ('serving', 'g', 'ml')),
  add column amount numeric(8, 2) check (amount is null or amount > 0);

-- 3. A member's own version of a shared or Open Food Facts food. The shared item never changes.
alter table public.saved_foods add column based_on text;
create index saved_foods_user_barcode_idx on public.saved_foods (user_id, barcode);

-- 4. The shared foods catalogue. Readable by every member, written only by migrations.
create table public.foods (
  id text primary key,
  name text not null,
  brand text,
  barcode text unique,
  serving_label text not null,
  serving_grams numeric(7, 1) not null check (serving_grams > 0),
  per_100g jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger foods_updated_at before update on public.foods for each row execute function public.set_updated_at();

alter table public.foods enable row level security;
revoke all on public.foods from anon;
revoke insert, update, delete on public.foods from authenticated;
grant select on public.foods to authenticated;
create policy "Catalogue: read" on public.foods for select to authenticated using (true);

-- The UK foods from packages/core/src/foods.ts.
insert into public.foods (id, name, brand, barcode, serving_label, serving_grams, per_100g) values
  ('uk-chicken-breast', 'Chicken Breast, grilled', 'UK Staple', null, '1 breast (180g)', 180, '{"kcal":165,"protein":31,"carbs":0,"sugar":0,"fat":3.6,"satFat":1,"fibre":0,"sodium":74,"potassium":256,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-basmati-rice', 'Basmati Rice, cooked', 'UK Staple', null, '1 bowl (200g)', 200, '{"kcal":130,"protein":2.7,"carbs":28,"sugar":0.1,"fat":0.3,"satFat":0.1,"fibre":0.4,"sodium":2,"potassium":35,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-porridge-oats', 'Porridge Oats, dry', 'Quaker', null, '1 bowl (80g)', 80, '{"kcal":375,"protein":11,"carbs":60,"sugar":1.1,"fat":8,"satFat":1.5,"fibre":9,"sodium":5,"potassium":360,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-eggs', 'Free Range Eggs, whole', 'UK Staple', null, '2 large (120g)', 120, '{"kcal":143,"protein":12.6,"carbs":0.7,"sugar":0.4,"fat":9.5,"satFat":3.1,"fibre":0,"sodium":142,"potassium":138,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-egg-whites', 'Liquid Egg Whites', 'Two Chicks', null, '150ml', 150, '{"kcal":52,"protein":11,"carbs":0.7,"sugar":0.7,"fat":0.2,"satFat":0,"fibre":0,"sodium":166,"potassium":163,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-greek-yogurt', 'Total 0% Greek Yogurt', 'Fage', null, '1 bowl (200g)', 200, '{"kcal":54,"protein":10.3,"carbs":3,"sugar":3,"fat":0,"satFat":0,"fibre":0,"sodium":36,"potassium":141,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-banana', 'Banana, medium', 'UK Staple', null, '1 medium (120g)', 120, '{"kcal":89,"protein":1.1,"carbs":22.8,"sugar":12.2,"fat":0.3,"satFat":0.1,"fibre":2.6,"sodium":1,"potassium":358,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-whey-isolate', 'Whey Protein Isolate', 'Myprotein', null, '1 scoop (30g)', 30, '{"kcal":373,"protein":83,"carbs":2.5,"sugar":1.5,"fat":1.2,"satFat":0.7,"fibre":0,"sodium":200,"potassium":450,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-salmon', 'Scottish Salmon Fillet', 'UK Staple', null, '1 fillet (140g)', 140, '{"kcal":208,"protein":20,"carbs":0,"sugar":0,"fat":13,"satFat":3.1,"fibre":0,"sodium":59,"potassium":363,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-sirloin', 'Beef Sirloin Steak, lean', 'UK Staple', null, '1 steak (200g)', 200, '{"kcal":183,"protein":27,"carbs":0,"sugar":0,"fat":8,"satFat":3.2,"fibre":0,"sodium":55,"potassium":330,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-beef-mince', '5% Fat Beef Mince, cooked', 'UK Staple', null, '150g', 150, '{"kcal":158,"protein":26,"carbs":0,"sugar":0,"fat":5.5,"satFat":2.3,"fibre":0,"sodium":66,"potassium":320,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-tuna', 'Tuna Chunks in Spring Water', 'John West', null, '1 drained tin (112g)', 112, '{"kcal":109,"protein":25,"carbs":0,"sugar":0,"fat":0.8,"satFat":0.2,"fibre":0,"sodium":320,"potassium":240,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-cottage-cheese', 'Low Fat Cottage Cheese', 'Longley Farm', null, '150g', 150, '{"kcal":72,"protein":12,"carbs":3.4,"sugar":2.7,"fat":1,"satFat":0.6,"fibre":0,"sodium":320,"potassium":104,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-semi-milk', 'Semi-Skimmed Milk', 'UK Staple', null, '250ml', 250, '{"kcal":47,"protein":3.5,"carbs":4.8,"sugar":4.8,"fat":1.8,"satFat":1.1,"fibre":0,"sodium":43,"potassium":155,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-oatly', 'Barista Edition Oat Drink', 'Oatly', null, '200ml', 200, '{"kcal":61,"protein":1.1,"carbs":7.1,"sugar":3.4,"fat":3,"satFat":0.3,"fibre":0.8,"sodium":44,"potassium":120,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-avocado', 'Avocado', 'UK Staple', null, 'Half (80g)', 80, '{"kcal":160,"protein":2,"carbs":8.5,"sugar":0.7,"fat":14.7,"satFat":2.1,"fibre":6.7,"sodium":7,"potassium":485,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-sweet-potato', 'Sweet Potato, baked', 'UK Staple', null, '1 medium (200g)', 200, '{"kcal":90,"protein":2,"carbs":20.7,"sugar":6.5,"fat":0.2,"satFat":0,"fibre":3.3,"sodium":36,"potassium":475,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-white-potato', 'Jacket Potato', 'UK Staple', null, '1 large (250g)', 250, '{"kcal":93,"protein":2.5,"carbs":21,"sugar":1.2,"fat":0.1,"satFat":0,"fibre":2.2,"sodium":10,"potassium":535,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-sourdough', 'Sourdough Bread', 'UK Staple', null, '2 slices (90g)', 90, '{"kcal":255,"protein":9,"carbs":49,"sugar":2,"fat":1.5,"satFat":0.3,"fibre":3.2,"sodium":460,"potassium":115,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-warburtons', 'Wholemeal Toastie Bread', 'Warburtons', null, '2 slices (80g)', 80, '{"kcal":232,"protein":9.7,"carbs":41,"sugar":3.2,"fat":2.1,"satFat":0.4,"fibre":6.5,"sodium":380,"potassium":230,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-peanut-butter', 'Smooth Peanut Butter', 'Meridian', null, '1 tbsp (20g)', 20, '{"kcal":596,"protein":29.6,"carbs":11.6,"sugar":5.9,"fat":49,"satFat":8.2,"fibre":8.5,"sodium":10,"potassium":650,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-almonds', 'Roasted Almonds', 'UK Staple', null, '1 handful (30g)', 30, '{"kcal":579,"protein":21.2,"carbs":21.6,"sugar":4.4,"fat":49.9,"satFat":3.8,"fibre":12.5,"sodium":1,"potassium":733,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-blueberries', 'Blueberries', 'UK Staple', null, '1 punnet half (80g)', 80, '{"kcal":57,"protein":0.7,"carbs":14.5,"sugar":10,"fat":0.3,"satFat":0,"fibre":2.4,"sodium":1,"potassium":77,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-broccoli', 'Broccoli, steamed', 'UK Staple', null, '100g', 100, '{"kcal":35,"protein":2.4,"carbs":7.2,"sugar":1.4,"fat":0.4,"satFat":0.1,"fibre":3.3,"sodium":41,"potassium":293,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-spinach', 'Baby Spinach', 'UK Staple', null, '60g', 60, '{"kcal":23,"protein":2.9,"carbs":3.6,"sugar":0.4,"fat":0.4,"satFat":0.1,"fibre":2.2,"sodium":79,"potassium":558,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-cheddar', 'Mature Cheddar', 'Cathedral City', null, '30g', 30, '{"kcal":416,"protein":25.4,"carbs":0.1,"sugar":0.1,"fat":34.9,"satFat":21.7,"fibre":0,"sodium":720,"potassium":75,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-pasta', 'Penne Pasta, cooked', 'UK Staple', null, '200g', 200, '{"kcal":158,"protein":5.8,"carbs":30.9,"sugar":0.6,"fat":0.9,"satFat":0.2,"fibre":1.8,"sodium":1,"potassium":44,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-quinoa', 'Quinoa, cooked', 'UK Staple', null, '150g', 150, '{"kcal":120,"protein":4.4,"carbs":21.3,"sugar":0.9,"fat":1.9,"satFat":0.2,"fibre":2.8,"sodium":7,"potassium":172,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-lentils', 'Puy Lentils, cooked', 'Merchant Gourmet', null, '125g', 125, '{"kcal":116,"protein":9,"carbs":20,"sugar":1.8,"fat":0.4,"satFat":0.1,"fibre":7.9,"sodium":2,"potassium":369,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-tofu', 'Extra Firm Tofu', 'Tofoo', null, '140g', 140, '{"kcal":146,"protein":16,"carbs":1.2,"sugar":0.5,"fat":8.2,"satFat":1.3,"fibre":1.1,"sodium":15,"potassium":210,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-tesco-chick-bacon', 'Chicken & Bacon Sandwich', 'Tesco', null, '1 pack (190g)', 190, '{"kcal":235,"protein":13.5,"carbs":22,"sugar":2.4,"fat":10.2,"satFat":2.4,"fibre":2.1,"sodium":480,"potassium":160,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-tesco-triple', 'Chicken Triple Sandwich', 'Tesco', null, '1 pack (265g)', 265, '{"kcal":230,"protein":13,"carbs":23,"sugar":2.6,"fat":9.2,"satFat":2.1,"fibre":2.2,"sodium":460,"potassium":155,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-tesco-egg-cress', 'Egg & Cress Sandwich', 'Tesco', null, '1 pack (168g)', 168, '{"kcal":228,"protein":9.5,"carbs":24,"sugar":2.8,"fat":10.1,"satFat":1.8,"fibre":2.3,"sodium":410,"potassium":120,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-tesco-duck-wrap', 'Hoisin Duck Wrap', 'Tesco', null, '1 wrap (196g)', 196, '{"kcal":226,"protein":9.8,"carbs":31,"sugar":7.8,"fat":6.5,"satFat":1.5,"fibre":2.1,"sodium":520,"potassium":150,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-tesco-pasta-pot', 'Chicken & Bacon Pasta Pot', 'Tesco', null, '1 pot (300g)', 300, '{"kcal":158,"protein":7.2,"carbs":18.5,"sugar":2.2,"fat":6,"satFat":1.1,"fibre":1.4,"sodium":380,"potassium":130,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-pret-baguette', 'Chicken Avocado Baguette', 'Pret A Manger', null, '1 baguette (240g)', 240, '{"kcal":225,"protein":11.8,"carbs":26,"sugar":2.2,"fat":8.1,"satFat":1.6,"fibre":2.8,"sodium":490,"potassium":210,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-pret-egg-pot', 'Free Range Egg & Spinach Pot', 'Pret A Manger', null, '1 pot (140g)', 140, '{"kcal":115,"protein":10.2,"carbs":1.4,"sugar":0.8,"fat":7.5,"satFat":2.2,"fibre":0.8,"sodium":240,"potassium":180,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-pret-porridge', 'Organic Porridge', 'Pret A Manger', null, '1 pot (310g)', 310, '{"kcal":92,"protein":3.2,"carbs":14.2,"sugar":2.1,"fat":2.2,"satFat":0.6,"fibre":1.9,"sodium":80,"potassium":110,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-pret-salmon-bowl', 'Miso Salmon Salad Bowl', 'Pret A Manger', null, '1 bowl (295g)', 295, '{"kcal":162,"protein":11.2,"carbs":11.4,"sugar":3.2,"fat":7.8,"satFat":1.5,"fibre":2.4,"sodium":410,"potassium":280,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-nandos-half', 'Half Peri-Peri Chicken', 'Nando’s', null, 'Half chicken (360g)', 360, '{"kcal":165,"protein":24.5,"carbs":0.8,"sugar":0.4,"fat":7.2,"satFat":2.1,"fibre":0,"sodium":520,"potassium":270,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-nandos-butterfly', 'Chicken Butterfly', 'Nando’s', null, '1 portion (225g)', 225, '{"kcal":148,"protein":27.6,"carbs":0.9,"sugar":0.5,"fat":3.6,"satFat":1,"fibre":0,"sodium":560,"potassium":290,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-nandos-rice', 'Spicy Rice', 'Nando’s', null, '1 regular (180g)', 180, '{"kcal":145,"protein":3.2,"carbs":28.5,"sugar":1.2,"fat":2,"satFat":0.3,"fibre":1.4,"sodium":340,"potassium":90,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-nandos-peas', 'Macho Peas', 'Nando’s', null, '1 regular (140g)', 140, '{"kcal":108,"protein":6.2,"carbs":12.1,"sugar":3.4,"fat":3.5,"satFat":0.5,"fibre":5.2,"sodium":220,"potassium":260,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-greggs-sausage', 'Sausage Roll', 'Greggs', null, '1 roll (103g)', 103, '{"kcal":317,"protein":9.1,"carbs":23.8,"sugar":0.9,"fat":20.5,"satFat":10.4,"fibre":1.5,"sodium":620,"potassium":110,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-greggs-steak', 'Steak Bake', 'Greggs', null, '1 bake (140g)', 140, '{"kcal":291,"protein":9.8,"carbs":24.5,"sugar":1.2,"fat":17,"satFat":8.6,"fibre":1.4,"sodium":590,"potassium":140,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-greggs-chicken', 'Chicken Bake', 'Greggs', null, '1 bake (153g)', 153, '{"kcal":279,"protein":9.5,"carbs":23.6,"sugar":1.6,"fat":16.2,"satFat":7.8,"fibre":1.2,"sodium":560,"potassium":130,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-greggs-bacon', 'Bacon Breakfast Roll', 'Greggs', null, '1 roll (145g)', 145, '{"kcal":235,"protein":12.8,"carbs":27.5,"sugar":2.1,"fat":8.2,"satFat":2.8,"fibre":1.6,"sodium":680,"potassium":150,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-grenade-bar', 'Carb Killa Birthday Cake', 'Grenade', '5060335635266', '1 bar (60g)', 60, '{"kcal":365,"protein":33.3,"carbs":31.7,"sugar":3.3,"fat":13.3,"satFat":7.5,"fibre":6.7,"sodium":380,"potassium":120,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-barebells', 'Cookies & Cream Protein Bar', 'Barebells', null, '1 bar (55g)', 55, '{"kcal":360,"protein":36.4,"carbs":30.9,"sugar":2.9,"fat":13.1,"satFat":6.5,"fibre":6.2,"sodium":250,"potassium":140,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-fulfil', 'Chocolate Salted Caramel Bar', 'Fulfil', null, '1 bar (55g)', 55, '{"kcal":369,"protein":36.4,"carbs":27.3,"sugar":3.1,"fat":15.6,"satFat":8.4,"fibre":6.4,"sodium":340,"potassium":150,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-weetabix', 'Weetabix Original', 'Weetabix', null, '2 biscuits (38g)', 38, '{"kcal":362,"protein":12,"carbs":69,"sugar":4.2,"fat":2,"satFat":0.6,"fibre":10,"sodium":110,"potassium":360,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-heinz-beans', 'Baked Beans', 'Heinz', null, 'Half tin (200g)', 200, '{"kcal":78,"protein":4.7,"carbs":12.5,"sugar":4.3,"fat":0.2,"satFat":0.1,"fibre":3.7,"sodium":240,"potassium":280,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-flat-white', 'Flat White', 'Costa', null, '1 cup (240ml)', 240, '{"kcal":42,"protein":2.8,"carbs":3.8,"sugar":3.8,"fat":1.7,"satFat":1.1,"fibre":0,"sodium":38,"potassium":130,"caffeine":58,"creatine":0}'::jsonb),
  ('uk-americano', 'Americano, black', 'UK Coffee', null, '1 mug (300ml)', 300, '{"kcal":2,"protein":0.1,"carbs":0.2,"sugar":0,"fat":0,"satFat":0,"fibre":0,"sodium":5,"potassium":45,"caffeine":48,"creatine":0}'::jsonb),
  ('uk-espresso', 'Double Espresso', 'UK Coffee', null, '60ml', 60, '{"kcal":3,"protein":0.1,"carbs":0.3,"sugar":0,"fat":0,"satFat":0,"fibre":0,"sodium":14,"potassium":115,"caffeine":212,"creatine":0}'::jsonb),
  ('uk-lucozade', 'Lucozade Sport Orange', 'Lucozade', null, '1 bottle (500ml)', 500, '{"kcal":28,"protein":0,"carbs":6.4,"sugar":3.5,"fat":0,"satFat":0,"fibre":0,"sodium":50,"potassium":12,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-huel-rtd', 'Huel Ready-to-Drink Vanilla', 'Huel', null, '1 bottle (500ml)', 500, '{"kcal":80,"protein":4,"carbs":7.4,"sugar":0.9,"fat":3.4,"satFat":0.4,"fibre":1.4,"sodium":120,"potassium":160,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-snickers', 'Snickers Bar', 'Mars', '5000159484695', '1 bar (48g)', 48, '{"kcal":481,"protein":8.6,"carbs":60.5,"sugar":51.8,"fat":22.5,"satFat":7.9,"fibre":2.1,"sodium":240,"potassium":290,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-walkers', 'Ready Salted Crisps', 'Walkers', null, '1 grab bag (45g)', 45, '{"kcal":526,"protein":6.1,"carbs":51.5,"sugar":0.4,"fat":31.9,"satFat":2.6,"fibre":4.3,"sodium":560,"potassium":950,"caffeine":0,"creatine":0}'::jsonb),
  ('uk-chicken-rice-bowl', 'Chicken & Basmati Rice Bowl', 'Homemade', null, '1 bowl (380g)', 380, '{"kcal":146,"protein":16.1,"carbs":14.8,"sugar":0.1,"fat":1.9,"satFat":0.5,"fibre":0.2,"sodium":36,"potassium":140,"caffeine":0,"creatine":0}'::jsonb);
