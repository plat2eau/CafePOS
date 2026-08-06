alter table public.menu_categories
  add column is_active boolean not null default true,
  add column updated_at timestamptz not null default now();

create index menu_categories_cafe_active_sort_idx
  on public.menu_categories (cafe_id, is_active, sort_order, id);
