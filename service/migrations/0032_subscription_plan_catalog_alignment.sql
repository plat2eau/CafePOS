insert into public.plans (
  code,
  name,
  description,
  is_active,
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
    'trial_starter',
    'Trial Starter',
    'Approved 14-day evaluation for a real cafe.',
    true,
    5,
    20,
    12,
    80,
    100,
    40,
    20
  ),
  (
    'cafe_starter',
    'Cafe Starter',
    'Small paid cafes starting with QR ordering and order management.',
    true,
    5,
    20,
    12,
    80,
    500,
    40,
    20
  ),
  (
    'cafe_growth',
    'Cafe Growth',
    'Busy single-outlet cafes that need more staff, tables, and menu depth.',
    true,
    15,
    60,
    24,
    250,
    2000,
    150,
    75
  ),
  (
    'cafe_pro',
    'Cafe Pro',
    'High-volume single outlets needing hands-on onboarding and priority support.',
    true,
    35,
    120,
    40,
    600,
    5000,
    300,
    150
  ),
  (
    'internal_demo',
    'Internal Demo',
    'Demo, QA, staging, and sales walkthrough cafes.',
    true,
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
  is_active = excluded.is_active,
  max_staff_users = excluded.max_staff_users,
  max_active_tables = excluded.max_active_tables,
  max_active_menu_categories = excluded.max_active_menu_categories,
  max_active_menu_items = excluded.max_active_menu_items,
  daily_order_soft_limit = excluded.daily_order_soft_limit,
  active_live_session_limit = excluded.active_live_session_limit,
  websocket_connection_limit = excluded.websocket_connection_limit,
  updated_at = now();

update public.cafe_subscriptions
set plan_code = case
    when plan_code = 'pilot_starter' and status = 'trialing' then 'trial_starter'
    when plan_code = 'pilot_starter' then 'cafe_starter'
    when plan_code = 'pilot_growth' then 'cafe_growth'
    else plan_code
  end,
  updated_at = now()
where plan_code in ('pilot_starter', 'pilot_growth');

update public.plans
set is_active = false,
  description = case
    when code = 'pilot_starter' then 'Legacy compatibility row. Use trial_starter or cafe_starter for new subscriptions.'
    when code = 'pilot_growth' then 'Legacy compatibility row. Use cafe_growth for new subscriptions.'
    else description
  end,
  updated_at = now()
where code in ('pilot_starter', 'pilot_growth');

comment on column public.plans.daily_order_soft_limit is
  'Temporary subscription-readiness bridge: stores the monthly service-session limit until main-plan execution replaces legacy daily-order naming.';

comment on column public.cafe_entitlements.daily_order_soft_limit is
  'Temporary subscription-readiness bridge: overrides the monthly service-session limit until main-plan execution replaces legacy daily-order naming.';
