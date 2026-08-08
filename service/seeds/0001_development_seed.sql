insert into public.tables (cafe_id, id, label)
select cafes.id, seed_tables.id, seed_tables.label
from public.cafes
cross join (
  values
    ('1', 'Table 1'),
    ('2', 'Table 2'),
    ('3', 'Table 3'),
    ('4', 'Table 4'),
    ('5', 'Table 5'),
    ('6', 'Table 6')
) as seed_tables(id, label)
where cafes.status in ('setup', 'trialing', 'active')
on conflict (cafe_id, id) do nothing;

insert into public.menu_categories (cafe_id, id, name, sort_order)
select cafes.id, seed_categories.id, seed_categories.name, seed_categories.sort_order
from public.cafes
cross join (
  values
    ('coffee', 'Coffee', 10),
    ('tea', 'Tea', 20),
    ('food', 'Food', 30)
) as seed_categories(id, name, sort_order)
where cafes.status in ('setup', 'trialing', 'active')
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
select
  cafes.id,
  seed_items.id,
  seed_items.category_id,
  seed_items.name,
  seed_items.description,
  seed_items.price_cents,
  seed_items.sort_order
from public.cafes
cross join (
  values
    ('c1', 'coffee', 'Espresso', 'Single shot', 15000, 10),
    ('c2', 'coffee', 'Cappuccino', 'With foam', 22000, 20),
    ('c3', 'coffee', 'Americano', null, 20000, 30),
    ('t1', 'tea', 'Masala Chai', null, 18000, 10),
    ('t2', 'tea', 'Green Tea', null, 16000, 20),
    ('f1', 'food', 'Veg Sandwich', null, 25000, 10),
    ('f2', 'food', 'Croissant', null, 20000, 20)
) as seed_items(id, category_id, name, description, price_cents, sort_order)
where cafes.status in ('setup', 'trialing', 'active')
on conflict (cafe_id, id) do nothing;
