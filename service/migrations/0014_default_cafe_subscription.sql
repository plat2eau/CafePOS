insert into public.cafe_subscriptions (cafe_id, plan_code, status, notes)
values (
  '11111111-1111-4111-8111-111111111111',
  'internal_demo',
  'active',
  'Default cafe subscription for development and tests.'
)
on conflict (cafe_id) do nothing;

insert into public.cafe_entitlements (cafe_id, notes)
values (
  '11111111-1111-4111-8111-111111111111',
  'Uses plan defaults unless support adds overrides.'
)
on conflict (cafe_id) do nothing;
