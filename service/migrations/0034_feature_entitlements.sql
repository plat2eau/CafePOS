create table if not exists public.plan_feature_entitlements (
  plan_code text not null references public.plans(code) on delete cascade,
  feature_key text not null,
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (plan_code, feature_key),
  constraint plan_feature_entitlements_feature_key_check
    check (feature_key ~ '^[a-z][a-z0-9_]*[a-z0-9]$')
);

create index if not exists plan_feature_entitlements_feature_idx
  on public.plan_feature_entitlements (feature_key, enabled);

create table if not exists public.cafe_feature_entitlement_overrides (
  cafe_id uuid not null references public.cafes(id) on delete cascade,
  feature_key text not null,
  enabled boolean not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (cafe_id, feature_key),
  constraint cafe_feature_entitlement_overrides_feature_key_check
    check (feature_key ~ '^[a-z][a-z0-9_]*[a-z0-9]$')
);

create index if not exists cafe_feature_entitlement_overrides_feature_idx
  on public.cafe_feature_entitlement_overrides (feature_key, enabled);

with plan_codes(plan_code) as (
  values
    ('trial_starter'),
    ('cafe_starter'),
    ('cafe_growth'),
    ('cafe_pro'),
    ('internal_demo'),
    ('pilot_starter'),
    ('pilot_growth')
),
feature_defaults(feature_key, enabled) as (
  values
    ('advanced_analytics', false),
    ('basic_reports', true),
    ('csv_exports', true),
    ('multi_outlet', false),
    ('native_printer_bridge', false),
    ('purchase_tracking', true),
    ('tabs', true)
)
insert into public.plan_feature_entitlements (plan_code, feature_key, enabled)
select plan_codes.plan_code, feature_defaults.feature_key, feature_defaults.enabled
from plan_codes
cross join feature_defaults
on conflict (plan_code, feature_key) do update
set enabled = excluded.enabled,
    updated_at = now();
