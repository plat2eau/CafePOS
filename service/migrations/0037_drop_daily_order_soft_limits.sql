alter table public.plans
  drop constraint if exists plans_positive_limits_chk;

alter table public.cafe_entitlements
  drop constraint if exists cafe_entitlements_positive_overrides_chk;

alter table public.plans
  drop column if exists daily_order_soft_limit;

alter table public.cafe_entitlements
  drop column if exists daily_order_soft_limit;

alter table public.plans
  add constraint plans_positive_limits_chk check (
    max_staff_users > 0
    and max_active_tables > 0
    and max_active_menu_categories > 0
    and max_active_menu_items > 0
    and active_live_session_limit > 0
    and websocket_connection_limit > 0
  );

alter table public.cafe_entitlements
  add constraint cafe_entitlements_positive_overrides_chk check (
    (max_staff_users is null or max_staff_users > 0)
    and (max_active_tables is null or max_active_tables > 0)
    and (max_active_menu_categories is null or max_active_menu_categories > 0)
    and (max_active_menu_items is null or max_active_menu_items > 0)
    and (active_live_session_limit is null or active_live_session_limit > 0)
    and (websocket_connection_limit is null or websocket_connection_limit > 0)
  );

comment on column public.plans.monthly_service_session_limit is
  'Monthly commercial service-session limit. One table session or one out check consumes one unit.';

comment on column public.cafe_entitlements.monthly_service_session_limit is
  'Cafe-specific monthly service-session override. Null means use the plan default.';
