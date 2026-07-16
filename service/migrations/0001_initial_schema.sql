create extension if not exists pgcrypto;

create table public.tables (
  id text primary key,
  label text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.menu_categories (
  id text primary key,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.menu_items (
  id text primary key,
  category_id text not null references public.menu_categories(id) on delete restrict,
  name text not null,
  description text,
  price_cents integer not null check (price_cents >= 0),
  half_price_cents integer check (half_price_cents >= 0),
  full_price_cents integer check (full_price_cents >= 0),
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.staff_profiles (
  user_id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('staff', 'admin')),
  display_name text,
  created_at timestamptz not null default now()
);

create table public.table_sessions (
  id uuid primary key default gen_random_uuid(),
  table_id text not null references public.tables(id) on delete restrict,
  guest_name text not null,
  guest_phone text,
  session_pin text not null default lpad((floor(random() * 10000))::int::text, 4, '0'),
  status text not null default 'active' check (status in ('active', 'closed')),
  created_at timestamptz not null default now(),
  started_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_reason text,
  constraint table_sessions_session_pin_format_chk check (session_pin ~ '^\d{4}$')
);

create unique index table_sessions_one_active_per_table_idx
  on public.table_sessions (table_id)
  where status = 'active';

create table public.out_checks (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_phone text,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.table_sessions(id) on delete cascade,
  table_id text references public.tables(id) on delete restrict,
  out_check_id uuid references public.out_checks(id) on delete restrict,
  order_type text not null default 'table' check (order_type in ('table', 'out')),
  status text not null default 'placed' check (status in ('placed', 'preparing', 'served', 'cancelled')),
  note text,
  total_cents integer not null default 0 check (total_cents >= 0),
  ordered_by_name text not null,
  ordered_by_phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint orders_exactly_one_workflow_chk check (
    (
      order_type = 'table'
      and session_id is not null
      and table_id is not null
      and out_check_id is null
    )
    or (
      order_type = 'out'
      and session_id is null
      and table_id is null
      and out_check_id is not null
    )
  )
);

create index orders_session_id_idx on public.orders (session_id);
create index orders_table_id_idx on public.orders (table_id);
create index orders_created_at_idx on public.orders (created_at desc);
create index orders_archived_at_idx on public.orders (archived_at);
create index orders_out_check_id_idx on public.orders (out_check_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id text references public.menu_items(id) on delete restrict,
  item_name text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null check (quantity > 0),
  line_total_cents integer not null check (line_total_cents >= 0),
  portion text check (portion in ('half', 'full')),
  created_at timestamptz not null default now()
);

create index order_items_order_id_idx on public.order_items (order_id);

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.table_sessions(id) on delete cascade,
  table_id text not null references public.tables(id) on delete restrict,
  request_type text not null check (request_type in ('payment', 'assistance')),
  note text,
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index service_requests_session_id_idx on public.service_requests (session_id);
create index service_requests_table_id_idx on public.service_requests (table_id);
create index service_requests_status_idx on public.service_requests (status, created_at desc);

create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vendors_name_not_blank_chk check (length(trim(name)) > 0)
);

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint purchase_items_name_not_blank_chk check (length(trim(name)) > 0)
);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete restrict,
  purchase_date date not null default current_date,
  invoice_number text,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'partial', 'paid')),
  payment_method text check (payment_method in ('cash', 'upi', 'card', 'bank_transfer', 'other')),
  notes text,
  subtotal_cents integer not null default 0 check (subtotal_cents >= 0),
  tax_cents integer not null default 0 check (tax_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  total_cents integer not null default 0 check (total_cents >= 0),
  created_by uuid references public.staff_profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint purchases_total_matches_components_chk check (
    total_cents = subtotal_cents + tax_cents - discount_cents
  )
);

create table public.purchase_lines (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  purchase_item_id uuid not null references public.purchase_items(id) on delete restrict,
  item_name text not null,
  quantity numeric(12, 3) not null check (quantity > 0),
  unit text not null check (unit in ('kg', 'g', 'litre', 'ml', 'pcs', 'pack', 'box')),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  line_total_cents integer not null check (line_total_cents >= 0),
  created_at timestamptz not null default now(),
  constraint purchase_lines_item_name_not_blank_chk check (length(trim(item_name)) > 0)
);

create index vendors_active_name_idx on public.vendors (is_active, lower(name));
create index purchase_items_active_name_idx on public.purchase_items (is_active, lower(name));
create index purchases_purchase_date_idx on public.purchases (purchase_date desc, created_at desc);
create index purchases_vendor_id_idx on public.purchases (vendor_id);
create index purchase_lines_purchase_id_idx on public.purchase_lines (purchase_id);

create table public.tab_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tab_accounts_phone_digits_chk check (phone ~ '^[0-9]{10}$')
);

create unique index tab_accounts_phone_key on public.tab_accounts (phone);
create index tab_accounts_is_active_name_idx on public.tab_accounts (is_active, name);

create table public.tab_charges (
  id uuid primary key default gen_random_uuid(),
  tab_account_id uuid not null references public.tab_accounts(id) on delete restrict,
  source_type text not null check (source_type in ('table_session', 'out_check')),
  table_session_id uuid references public.table_sessions(id) on delete restrict,
  out_check_id uuid references public.out_checks(id) on delete restrict,
  amount_cents integer not null check (amount_cents > 0),
  order_count integer not null check (order_count > 0),
  created_at timestamptz not null default now(),
  constraint tab_charges_exactly_one_source_chk check (
    (
      source_type = 'table_session'
      and table_session_id is not null
      and out_check_id is null
    )
    or (
      source_type = 'out_check'
      and table_session_id is null
      and out_check_id is not null
    )
  )
);

create unique index tab_charges_table_session_key
  on public.tab_charges (table_session_id)
  where table_session_id is not null;

create unique index tab_charges_out_check_key
  on public.tab_charges (out_check_id)
  where out_check_id is not null;

create index tab_charges_tab_account_id_created_at_idx
  on public.tab_charges (tab_account_id, created_at desc);

create table public.tab_payments (
  id uuid primary key default gen_random_uuid(),
  tab_account_id uuid not null references public.tab_accounts(id) on delete restrict,
  amount_cents integer not null check (amount_cents > 0),
  created_at timestamptz not null default now()
);

create index tab_payments_tab_account_id_created_at_idx
  on public.tab_payments (tab_account_id, created_at desc);
