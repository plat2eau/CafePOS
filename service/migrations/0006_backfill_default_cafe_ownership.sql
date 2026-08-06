alter table public.tables
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.tables set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.menu_categories
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.menu_categories set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.menu_items
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.menu_items set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.table_sessions
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.table_sessions set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.out_checks
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.out_checks set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.orders
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.orders set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.order_items
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.order_items set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.service_requests
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.service_requests set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.vendors
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.vendors set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.purchase_items
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.purchase_items set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.purchases
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.purchases set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.purchase_lines
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.purchase_lines set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.tab_accounts
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.tab_accounts set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.tab_charges
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.tab_charges set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;

alter table public.tab_payments
  alter column cafe_id set default '11111111-1111-4111-8111-111111111111';
update public.tab_payments set cafe_id = '11111111-1111-4111-8111-111111111111' where cafe_id is null;
