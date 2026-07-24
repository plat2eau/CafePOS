alter table public.tables alter column cafe_id set not null;
alter table public.menu_categories alter column cafe_id set not null;
alter table public.menu_items alter column cafe_id set not null;
alter table public.table_sessions alter column cafe_id set not null;
alter table public.out_checks alter column cafe_id set not null;
alter table public.orders alter column cafe_id set not null;
alter table public.order_items alter column cafe_id set not null;
alter table public.service_requests alter column cafe_id set not null;
alter table public.vendors alter column cafe_id set not null;
alter table public.purchase_items alter column cafe_id set not null;
alter table public.purchases alter column cafe_id set not null;
alter table public.purchase_lines alter column cafe_id set not null;
alter table public.tab_accounts alter column cafe_id set not null;
alter table public.tab_charges alter column cafe_id set not null;
alter table public.tab_payments alter column cafe_id set not null;

create index tables_cafe_active_id_idx
  on public.tables (cafe_id, is_active, id);

create index menu_categories_cafe_sort_idx
  on public.menu_categories (cafe_id, sort_order, id);

create index menu_items_cafe_category_sort_idx
  on public.menu_items (cafe_id, category_id, is_available, sort_order);

create index menu_items_cafe_available_sort_idx
  on public.menu_items (cafe_id, is_available, sort_order);

create index table_sessions_cafe_table_status_idx
  on public.table_sessions (cafe_id, table_id, status);

create index table_sessions_cafe_status_active_idx
  on public.table_sessions (cafe_id, status, last_active_at desc);

create index out_checks_cafe_status_created_idx
  on public.out_checks (cafe_id, status, created_at desc);

create index orders_cafe_created_idx
  on public.orders (cafe_id, created_at desc);

create index orders_cafe_status_created_idx
  on public.orders (cafe_id, status, created_at desc);

create index orders_cafe_session_idx
  on public.orders (cafe_id, session_id);

create index orders_cafe_table_idx
  on public.orders (cafe_id, table_id);

create index orders_cafe_out_check_idx
  on public.orders (cafe_id, out_check_id);

create index order_items_cafe_order_idx
  on public.order_items (cafe_id, order_id);

create index service_requests_cafe_status_created_idx
  on public.service_requests (cafe_id, status, created_at desc);

create index service_requests_cafe_session_idx
  on public.service_requests (cafe_id, session_id);

create index service_requests_cafe_table_idx
  on public.service_requests (cafe_id, table_id);

create index vendors_cafe_active_name_idx
  on public.vendors (cafe_id, is_active, lower(name));

create index purchase_items_cafe_active_name_idx
  on public.purchase_items (cafe_id, is_active, lower(name));

create index purchases_cafe_purchase_date_idx
  on public.purchases (cafe_id, purchase_date desc, created_at desc);

create index purchases_cafe_vendor_idx
  on public.purchases (cafe_id, vendor_id);

create index purchase_lines_cafe_purchase_idx
  on public.purchase_lines (cafe_id, purchase_id);

create index tab_accounts_cafe_active_name_idx
  on public.tab_accounts (cafe_id, is_active, name);

create index tab_charges_cafe_account_created_idx
  on public.tab_charges (cafe_id, tab_account_id, created_at desc);

create index tab_charges_cafe_table_session_idx
  on public.tab_charges (cafe_id, table_session_id)
  where table_session_id is not null;

create index tab_charges_cafe_out_check_idx
  on public.tab_charges (cafe_id, out_check_id)
  where out_check_id is not null;

create index tab_payments_cafe_account_created_idx
  on public.tab_payments (cafe_id, tab_account_id, created_at desc);
