alter table public.table_sessions
  add constraint table_sessions_cafe_id_id_key unique (cafe_id, id);

alter table public.out_checks
  add constraint out_checks_cafe_id_id_key unique (cafe_id, id);

alter table public.orders
  add constraint orders_cafe_id_id_key unique (cafe_id, id);

alter table public.vendors
  add constraint vendors_cafe_id_id_key unique (cafe_id, id);

alter table public.purchase_items
  add constraint purchase_items_cafe_id_id_key unique (cafe_id, id);

alter table public.purchases
  add constraint purchases_cafe_id_id_key unique (cafe_id, id);

alter table public.tab_accounts
  add constraint tab_accounts_cafe_id_id_key unique (cafe_id, id);

alter table public.menu_items
  add constraint menu_items_cafe_category_fkey
  foreign key (cafe_id, category_id)
  references public.menu_categories (cafe_id, id)
  on delete restrict;

alter table public.table_sessions
  add constraint table_sessions_cafe_table_fkey
  foreign key (cafe_id, table_id)
  references public.tables (cafe_id, id)
  on delete restrict;

alter table public.orders
  add constraint orders_cafe_session_fkey
  foreign key (cafe_id, session_id)
  references public.table_sessions (cafe_id, id)
  on delete cascade;

alter table public.orders
  add constraint orders_cafe_table_fkey
  foreign key (cafe_id, table_id)
  references public.tables (cafe_id, id)
  on delete restrict;

alter table public.orders
  add constraint orders_cafe_out_check_fkey
  foreign key (cafe_id, out_check_id)
  references public.out_checks (cafe_id, id)
  on delete restrict;

alter table public.order_items
  add constraint order_items_cafe_order_fkey
  foreign key (cafe_id, order_id)
  references public.orders (cafe_id, id)
  on delete cascade;

alter table public.order_items
  add constraint order_items_cafe_menu_item_fkey
  foreign key (cafe_id, menu_item_id)
  references public.menu_items (cafe_id, id)
  on delete restrict;

alter table public.service_requests
  add constraint service_requests_cafe_session_fkey
  foreign key (cafe_id, session_id)
  references public.table_sessions (cafe_id, id)
  on delete cascade;

alter table public.service_requests
  add constraint service_requests_cafe_table_fkey
  foreign key (cafe_id, table_id)
  references public.tables (cafe_id, id)
  on delete restrict;

alter table public.purchases
  add constraint purchases_cafe_vendor_fkey
  foreign key (cafe_id, vendor_id)
  references public.vendors (cafe_id, id)
  on delete restrict;

alter table public.purchase_lines
  add constraint purchase_lines_cafe_purchase_fkey
  foreign key (cafe_id, purchase_id)
  references public.purchases (cafe_id, id)
  on delete cascade;

alter table public.purchase_lines
  add constraint purchase_lines_cafe_purchase_item_fkey
  foreign key (cafe_id, purchase_item_id)
  references public.purchase_items (cafe_id, id)
  on delete restrict;

alter table public.tab_charges
  add constraint tab_charges_cafe_tab_account_fkey
  foreign key (cafe_id, tab_account_id)
  references public.tab_accounts (cafe_id, id)
  on delete restrict;

alter table public.tab_charges
  add constraint tab_charges_cafe_table_session_fkey
  foreign key (cafe_id, table_session_id)
  references public.table_sessions (cafe_id, id)
  on delete restrict;

alter table public.tab_charges
  add constraint tab_charges_cafe_out_check_fkey
  foreign key (cafe_id, out_check_id)
  references public.out_checks (cafe_id, id)
  on delete restrict;

alter table public.tab_payments
  add constraint tab_payments_cafe_tab_account_fkey
  foreign key (cafe_id, tab_account_id)
  references public.tab_accounts (cafe_id, id)
  on delete restrict;
