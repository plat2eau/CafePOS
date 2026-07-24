alter table public.tables
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.menu_categories
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.menu_items
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.table_sessions
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.out_checks
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.orders
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.order_items
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.service_requests
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.vendors
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.purchase_items
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.purchases
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.purchase_lines
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.tab_accounts
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.tab_charges
  add column cafe_id uuid references public.cafes(id) on delete restrict;

alter table public.tab_payments
  add column cafe_id uuid references public.cafes(id) on delete restrict;
