create table if not exists public.online_order_requests (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('reservation', 'takeaway', 'delivery')),
  status text not null default 'new' check (status in ('new', 'accepted', 'rejected', 'cancelled', 'converted', 'completed')),
  customer_name text not null,
  customer_phone text not null,
  requested_at timestamptz,
  party_size integer check (party_size is null or party_size > 0),
  seating_preference text,
  delivery_address text,
  note text,
  total_cents integer not null default 0 check (total_cents >= 0),
  converted_order_id uuid references public.orders(id) on delete set null,
  converted_out_check_id uuid references public.out_checks(id) on delete set null,
  converted_session_id uuid references public.table_sessions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint online_order_requests_phone_digits_chk check (customer_phone ~ '^[0-9]{10}$'),
  constraint online_order_requests_mode_details_chk check (
    (
      mode = 'reservation'
      and party_size is not null
      and delivery_address is null
    )
    or (
      mode = 'takeaway'
      and party_size is null
      and delivery_address is null
    )
    or (
      mode = 'delivery'
      and party_size is null
      and delivery_address is not null
    )
  )
);

create index if not exists online_order_requests_status_created_at_idx
  on public.online_order_requests (status, created_at desc);

create index if not exists online_order_requests_mode_created_at_idx
  on public.online_order_requests (mode, created_at desc);

create table if not exists public.online_order_request_items (
  id uuid primary key default gen_random_uuid(),
  online_order_request_id uuid not null references public.online_order_requests(id) on delete cascade,
  menu_item_id text references public.menu_items(id) on delete restrict,
  item_name text not null,
  portion text check (portion is null or portion in ('half', 'full')),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null check (quantity > 0),
  line_total_cents integer not null check (line_total_cents >= 0),
  created_at timestamptz not null default now()
);

create index if not exists online_order_request_items_request_id_idx
  on public.online_order_request_items (online_order_request_id);

alter table public.online_order_requests enable row level security;
alter table public.online_order_request_items enable row level security;
