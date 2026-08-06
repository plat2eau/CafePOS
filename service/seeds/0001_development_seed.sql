insert into public.tables (cafe_id, id, label)
values
  ('11111111-1111-4111-8111-111111111111', '1', 'Table 1'),
  ('11111111-1111-4111-8111-111111111111', '2', 'Table 2'),
  ('11111111-1111-4111-8111-111111111111', '3', 'Table 3'),
  ('11111111-1111-4111-8111-111111111111', '4', 'Table 4'),
  ('11111111-1111-4111-8111-111111111111', '5', 'Table 5'),
  ('11111111-1111-4111-8111-111111111111', '6', 'Table 6')
on conflict (cafe_id, id) do nothing;

insert into public.menu_categories (cafe_id, id, name, sort_order)
values
  ('11111111-1111-4111-8111-111111111111', 'coffee', 'Coffee', 10),
  ('11111111-1111-4111-8111-111111111111', 'tea', 'Tea', 20),
  ('11111111-1111-4111-8111-111111111111', 'food', 'Food', 30)
on conflict (cafe_id, id) do nothing;

insert into public.menu_items (
  cafe_id,
  id,
  category_id,
  name,
  description,
  price_cents,
  sort_order
)
values
  ('11111111-1111-4111-8111-111111111111', 'c1', 'coffee', 'Espresso', 'Single shot', 15000, 10),
  ('11111111-1111-4111-8111-111111111111', 'c2', 'coffee', 'Cappuccino', 'With foam', 22000, 20),
  ('11111111-1111-4111-8111-111111111111', 'c3', 'coffee', 'Americano', null, 20000, 30),
  ('11111111-1111-4111-8111-111111111111', 't1', 'tea', 'Masala Chai', null, 18000, 10),
  ('11111111-1111-4111-8111-111111111111', 't2', 'tea', 'Green Tea', null, 16000, 20),
  ('11111111-1111-4111-8111-111111111111', 'f1', 'food', 'Veg Sandwich', null, 25000, 10),
  ('11111111-1111-4111-8111-111111111111', 'f2', 'food', 'Croissant', null, 20000, 20)
on conflict (cafe_id, id) do nothing;
