alter table public.menu_items
  drop constraint if exists menu_items_category_id_fkey;

alter table public.table_sessions
  drop constraint if exists table_sessions_table_id_fkey;

alter table public.orders
  drop constraint if exists orders_table_id_fkey;

alter table public.order_items
  drop constraint if exists order_items_menu_item_id_fkey;

alter table public.service_requests
  drop constraint if exists service_requests_table_id_fkey;

alter table public.tables
  drop constraint if exists tables_pkey;

alter table public.menu_categories
  drop constraint if exists menu_categories_pkey;

alter table public.menu_items
  drop constraint if exists menu_items_pkey;

drop index if exists public.table_sessions_one_active_per_table_idx;
drop index if exists public.tab_accounts_phone_key;

alter table public.tables
  add constraint tables_pkey primary key (cafe_id, id);

alter table public.menu_categories
  add constraint menu_categories_pkey primary key (cafe_id, id);

alter table public.menu_items
  add constraint menu_items_pkey primary key (cafe_id, id);

create index tables_id_idx
  on public.tables (id);

create index menu_categories_id_idx
  on public.menu_categories (id);

create index menu_items_id_idx
  on public.menu_items (id);

create unique index table_sessions_one_active_per_cafe_table_idx
  on public.table_sessions (cafe_id, table_id)
  where status = 'active';

create unique index tab_accounts_cafe_phone_key
  on public.tab_accounts (cafe_id, phone);

create index tab_accounts_phone_idx
  on public.tab_accounts (phone);
