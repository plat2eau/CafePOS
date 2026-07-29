create table public.plans (
  code text primary key,
  name text not null,
  description text,
  is_active boolean not null default true,
  max_staff_users integer not null,
  max_active_tables integer not null,
  max_active_menu_categories integer not null,
  max_active_menu_items integer not null,
  daily_order_soft_limit integer not null,
  active_live_session_limit integer not null,
  websocket_connection_limit integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plans_code_format_chk check (code ~ '^[a-z0-9]([a-z0-9_]*[a-z0-9])?$'),
  constraint plans_name_not_blank_chk check (length(trim(name)) > 0),
  constraint plans_positive_limits_chk check (
    max_staff_users > 0
    and max_active_tables > 0
    and max_active_menu_categories > 0
    and max_active_menu_items > 0
    and daily_order_soft_limit > 0
    and active_live_session_limit > 0
    and websocket_connection_limit > 0
  )
);

create table public.cafe_subscriptions (
  cafe_id uuid primary key references public.cafes(id) on delete cascade,
  plan_code text not null references public.plans(code) on delete restrict,
  status text not null check (status in ('trialing', 'active', 'past_due', 'disabled')),
  started_at timestamptz not null default now(),
  trial_ends_at timestamptz,
  current_period_ends_at timestamptz,
  past_due_since timestamptz,
  disabled_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cafe_subscriptions_past_due_since_chk check (
    (status = 'past_due' and past_due_since is not null)
    or (status <> 'past_due')
  ),
  constraint cafe_subscriptions_disabled_at_chk check (
    (status = 'disabled' and disabled_at is not null)
    or (status <> 'disabled')
  )
);

create index cafe_subscriptions_plan_status_idx
  on public.cafe_subscriptions (plan_code, status);

create index cafe_subscriptions_status_period_idx
  on public.cafe_subscriptions (status, current_period_ends_at);

create table public.cafe_entitlements (
  cafe_id uuid primary key references public.cafes(id) on delete cascade,
  max_staff_users integer,
  max_active_tables integer,
  max_active_menu_categories integer,
  max_active_menu_items integer,
  daily_order_soft_limit integer,
  active_live_session_limit integer,
  websocket_connection_limit integer,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cafe_entitlements_positive_overrides_chk check (
    (max_staff_users is null or max_staff_users > 0)
    and (max_active_tables is null or max_active_tables > 0)
    and (max_active_menu_categories is null or max_active_menu_categories > 0)
    and (max_active_menu_items is null or max_active_menu_items > 0)
    and (daily_order_soft_limit is null or daily_order_soft_limit > 0)
    and (active_live_session_limit is null or active_live_session_limit > 0)
    and (websocket_connection_limit is null or websocket_connection_limit > 0)
  )
);

create table public.cafe_usage_counters (
  cafe_id uuid not null references public.cafes(id) on delete cascade,
  counter_key text not null,
  window_start_at timestamptz not null,
  window_end_at timestamptz not null,
  count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (cafe_id, counter_key, window_start_at),
  constraint cafe_usage_counters_key_format_chk check (
    counter_key ~ '^[a-z0-9]([a-z0-9_]*[a-z0-9])?$'
  ),
  constraint cafe_usage_counters_window_chk check (window_end_at > window_start_at),
  constraint cafe_usage_counters_count_chk check (count >= 0)
);

create index cafe_usage_counters_key_window_idx
  on public.cafe_usage_counters (counter_key, window_start_at, window_end_at);

insert into public.plans (
  code,
  name,
  description,
  max_staff_users,
  max_active_tables,
  max_active_menu_categories,
  max_active_menu_items,
  daily_order_soft_limit,
  active_live_session_limit,
  websocket_connection_limit
)
values
  (
    'pilot_starter',
    'Pilot Starter',
    'Friendly pilots and small cafes.',
    5,
    20,
    12,
    80,
    250,
    40,
    20
  ),
  (
    'pilot_growth',
    'Pilot Growth',
    'Larger pilot cafes.',
    15,
    60,
    24,
    250,
    1000,
    150,
    75
  ),
  (
    'internal_demo',
    'Internal Demo',
    'Demo and test cafes.',
    8,
    30,
    16,
    120,
    500,
    80,
    40
  )
on conflict (code) do update set
  name = excluded.name,
  description = excluded.description,
  max_staff_users = excluded.max_staff_users,
  max_active_tables = excluded.max_active_tables,
  max_active_menu_categories = excluded.max_active_menu_categories,
  max_active_menu_items = excluded.max_active_menu_items,
  daily_order_soft_limit = excluded.daily_order_soft_limit,
  active_live_session_limit = excluded.active_live_session_limit,
  websocket_connection_limit = excluded.websocket_connection_limit,
  updated_at = now();
