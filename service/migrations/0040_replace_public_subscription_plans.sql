insert into public.plans (
  code,
  name,
  description,
  is_active,
  max_staff_users,
  max_active_tables,
  max_active_menu_categories,
  max_active_menu_items,
  monthly_service_session_limit,
  active_live_session_limit,
  websocket_connection_limit
)
values
  (
    'starter',
    'Starter',
    'For small cafes getting started with QR ordering, POS, billing, and basic reports.',
    true,
    3,
    10,
    20,
    100,
    500,
    40,
    20
  ),
  (
    'standard',
    'Standard',
    'For busy and growing cafes that need more capacity and CSV exports.',
    true,
    10,
    30,
    50,
    300,
    2000,
    150,
    75
  ),
  (
    'pro',
    'Pro',
    'For high-volume cafes and restaurants that need higher operational capacity.',
    true,
    25,
    100,
    150,
    1000,
    5000,
    300,
    150
  )
on conflict (code) do update set
  name = excluded.name,
  description = excluded.description,
  is_active = excluded.is_active,
  max_staff_users = excluded.max_staff_users,
  max_active_tables = excluded.max_active_tables,
  max_active_menu_categories = excluded.max_active_menu_categories,
  max_active_menu_items = excluded.max_active_menu_items,
  monthly_service_session_limit = excluded.monthly_service_session_limit,
  active_live_session_limit = excluded.active_live_session_limit,
  websocket_connection_limit = excluded.websocket_connection_limit,
  updated_at = now();

update public.cafe_subscriptions
set plan_code = case
    when plan_code = 'cafe_starter' then 'starter'
    when plan_code = 'cafe_growth' then 'standard'
    when plan_code = 'cafe_pro' then 'pro'
    else plan_code
  end,
  notes = case
    when plan_code in ('cafe_starter', 'cafe_growth', 'cafe_pro') then concat_ws(
      E'\n',
      notes,
      'Migrated from retired cafe_* paid plan by migration 0040.'
    )
    else notes
  end,
  updated_at = now()
where plan_code in ('cafe_starter', 'cafe_growth', 'cafe_pro');

with feature_defaults(plan_code, feature_key, enabled) as (
  values
    ('trial_starter', 'basic_reports', true),
    ('trial_starter', 'csv_exports', false),
    ('trial_starter', 'purchase_tracking', true),
    ('trial_starter', 'tabs', true),
    ('internal_demo', 'basic_reports', true),
    ('internal_demo', 'csv_exports', true),
    ('internal_demo', 'purchase_tracking', true),
    ('internal_demo', 'tabs', true),
    ('starter', 'basic_reports', true),
    ('starter', 'csv_exports', false),
    ('starter', 'purchase_tracking', true),
    ('starter', 'tabs', true),
    ('standard', 'basic_reports', true),
    ('standard', 'csv_exports', true),
    ('standard', 'purchase_tracking', true),
    ('standard', 'tabs', true),
    ('pro', 'basic_reports', true),
    ('pro', 'csv_exports', true),
    ('pro', 'purchase_tracking', true),
    ('pro', 'tabs', true)
)
insert into public.plan_feature_entitlements (plan_code, feature_key, enabled)
select plan_code, feature_key, enabled
from feature_defaults
on conflict (plan_code, feature_key) do update
set enabled = excluded.enabled,
    updated_at = now();

delete from public.plan_feature_entitlements
where plan_code in ('cafe_starter', 'cafe_growth', 'cafe_pro');

delete from public.plans
where code in ('cafe_starter', 'cafe_growth', 'cafe_pro');
