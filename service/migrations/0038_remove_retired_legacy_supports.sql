update public.cafe_subscriptions
set
  plan_code = case
    when plan_code = 'pilot_growth' then 'cafe_growth'
    else 'trial_starter'
  end,
  notes = concat_ws(
    E'\n',
    notes,
    'Migrated from retired legacy pilot plan by migration 0038.'
  ),
  updated_at = now()
where plan_code in ('pilot_starter', 'pilot_growth');

delete from public.plan_feature_entitlements
where plan_code in ('pilot_starter', 'pilot_growth');

delete from public.plans
where code in ('pilot_starter', 'pilot_growth');

drop index if exists public.admin_sessions_previous_access_token_hash_key;
drop index if exists public.admin_sessions_previous_access_expires_at_idx;

alter table public.admin_sessions
  drop column if exists previous_access_token_hash,
  drop column if exists previous_access_expires_at;
