alter table public.menu_items
  drop constraint if exists menu_items_diet_type_chk,
  add constraint menu_items_diet_type_chk
    check (diet_type is null or diet_type in ('veg', 'egg', 'non-veg'));
