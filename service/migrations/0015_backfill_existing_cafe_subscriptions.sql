insert into public.cafe_subscriptions (
  cafe_id,
  plan_code,
  status,
  past_due_since,
  disabled_at,
  notes
)
select
  cafes.id,
  case when cafes.slug = 'default' then 'internal_demo' else 'pilot_starter' end,
  case
    when cafes.status in ('trialing', 'active', 'past_due', 'disabled') then cafes.status
    else 'trialing'
  end,
  case when cafes.status = 'past_due' then now() else null end,
  case when cafes.status = 'disabled' then now() else null end,
  'Backfilled by Phase 05 subscription migration.'
from public.cafes
where not exists (
  select 1
  from public.cafe_subscriptions
  where cafe_subscriptions.cafe_id = cafes.id
);

insert into public.cafe_entitlements (cafe_id, notes)
select cafes.id, 'Uses plan defaults unless support adds overrides.'
from public.cafes
where not exists (
  select 1
  from public.cafe_entitlements
  where cafe_entitlements.cafe_id = cafes.id
);
