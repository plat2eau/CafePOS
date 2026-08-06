alter table public.menu_items
  add column if not exists image_url text,
  add column if not exists diet_type text;

alter table public.menu_items
  drop constraint if exists menu_items_image_url_format_chk,
  add constraint menu_items_image_url_format_chk
    check (
      image_url is null
      or image_url = ''
      or image_url like '/%'
      or image_url like 'http://%'
      or image_url like 'https://%'
    );

alter table public.menu_items
  drop constraint if exists menu_items_diet_type_chk,
  add constraint menu_items_diet_type_chk
    check (diet_type is null or diet_type in ('veg', 'non-veg'));
