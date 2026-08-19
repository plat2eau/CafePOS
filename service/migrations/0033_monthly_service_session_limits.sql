alter table public.plans
  add column if not exists monthly_service_session_limit integer;

update public.plans
set monthly_service_session_limit = daily_order_soft_limit
where monthly_service_session_limit is null;

alter table public.plans
  alter column monthly_service_session_limit set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'plans_monthly_service_session_limit_chk'
      and conrelid = 'public.plans'::regclass
  ) then
    alter table public.plans
      add constraint plans_monthly_service_session_limit_chk
      check (monthly_service_session_limit > 0);
  end if;
end $$;

alter table public.cafe_entitlements
  add column if not exists monthly_service_session_limit integer;

update public.cafe_entitlements
set monthly_service_session_limit = daily_order_soft_limit
where monthly_service_session_limit is null
  and daily_order_soft_limit is not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'cafe_entitlements_monthly_service_session_limit_chk'
      and conrelid = 'public.cafe_entitlements'::regclass
  ) then
    alter table public.cafe_entitlements
      add constraint cafe_entitlements_monthly_service_session_limit_chk
      check (
        monthly_service_session_limit is null
        or monthly_service_session_limit > 0
      );
  end if;
end $$;

alter table public.cafe_subscriptions
  add column if not exists current_period_starts_at timestamptz;

update public.cafe_subscriptions
set current_period_starts_at = case
    when current_period_ends_at is not null then current_period_ends_at - interval '1 month'
    else date_trunc('month', now())
  end
where current_period_starts_at is null;

alter table public.cafe_subscriptions
  alter column current_period_starts_at set default date_trunc('month', now()),
  alter column current_period_starts_at set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'cafe_subscriptions_period_window_chk'
      and conrelid = 'public.cafe_subscriptions'::regclass
  ) then
    alter table public.cafe_subscriptions
      add constraint cafe_subscriptions_period_window_chk
      check (
        current_period_ends_at is null
        or current_period_ends_at > current_period_starts_at
      );
  end if;
end $$;

comment on column public.plans.monthly_service_session_limit is
  'Monthly commercial service-session limit. One table session or one out check consumes one unit.';

comment on column public.cafe_entitlements.monthly_service_session_limit is
  'Cafe-specific monthly service-session override. Null means use the plan default.';

comment on column public.cafe_subscriptions.current_period_starts_at is
  'Start of the current manual billing/usage period for subscription limits.';

comment on column public.plans.daily_order_soft_limit is
  'Legacy compatibility mirror. Use monthly_service_session_limit for subscription enforcement.';

comment on column public.cafe_entitlements.daily_order_soft_limit is
  'Legacy compatibility mirror. Use monthly_service_session_limit for subscription enforcement.';
