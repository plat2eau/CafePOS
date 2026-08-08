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
  'internal_demo',
  case
    when cafes.status in ('trialing', 'active', 'past_due', 'disabled') then cafes.status
    else 'active'
  end,
  case when cafes.status = 'past_due' then now() else null end,
  case when cafes.status = 'disabled' then now() else null end,
  'Development/demo subscription seeded for Phase 05.'
from public.cafes
where cafes.status in ('setup', 'trialing', 'active', 'past_due', 'disabled')
on conflict (cafe_id) do update set
  plan_code = excluded.plan_code,
  status = excluded.status,
  past_due_since = excluded.past_due_since,
  disabled_at = excluded.disabled_at,
  notes = excluded.notes,
  updated_at = now();

insert into public.cafe_entitlements (cafe_id, notes)
select cafes.id, 'Uses plan defaults unless support adds overrides.'
from public.cafes
where cafes.status in ('setup', 'trialing', 'active', 'past_due', 'disabled')
on conflict (cafe_id) do update set
  notes = excluded.notes,
  updated_at = now();
