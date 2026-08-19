alter table public.cafe_subscriptions
  add column if not exists id uuid;

update public.cafe_subscriptions
set id = gen_random_uuid()
where id is null;

alter table public.cafe_subscriptions
  alter column id set default gen_random_uuid(),
  alter column id set not null;

do $$
declare
  primary_key_name text;
begin
  if not exists (
    select 1
    from pg_constraint constraints
    join unnest(constraints.conkey) with ordinality as keys(attnum, ordinality)
      on true
    join pg_attribute attributes
      on attributes.attrelid = constraints.conrelid
     and attributes.attnum = keys.attnum
    where constraints.conrelid = 'public.cafe_subscriptions'::regclass
      and constraints.contype = 'p'
    group by constraints.oid
    having array_agg(attributes.attname::text order by keys.ordinality) = array['id']
  ) then
    select conname
    into primary_key_name
    from pg_constraint
    where conrelid = 'public.cafe_subscriptions'::regclass
      and contype = 'p'
    limit 1;

    if primary_key_name is not null then
      execute format('alter table public.cafe_subscriptions drop constraint %I', primary_key_name);
    end if;

    alter table public.cafe_subscriptions
      add constraint cafe_subscriptions_pkey primary key (id);
  end if;
end $$;

create index if not exists cafe_subscriptions_cafe_current_idx
  on public.cafe_subscriptions (cafe_id, started_at desc, created_at desc, id desc);

create index if not exists cafe_subscriptions_cafe_status_started_idx
  on public.cafe_subscriptions (cafe_id, status, started_at desc);

create or replace function public.prevent_cafe_subscription_updates()
returns trigger
language plpgsql
as $$
begin
  raise exception 'cafe_subscriptions are immutable; insert a new subscription row instead';
end;
$$;

drop trigger if exists cafe_subscriptions_prevent_update on public.cafe_subscriptions;

create trigger cafe_subscriptions_prevent_update
before update on public.cafe_subscriptions
for each row
execute function public.prevent_cafe_subscription_updates();

comment on table public.cafe_subscriptions is
  'Append-only cafe subscription history. The current subscription is the newest row per cafe.';

comment on column public.cafe_subscriptions.id is
  'Stable subscription history row identifier.';

comment on index public.cafe_subscriptions_cafe_current_idx is
  'Find the newest subscription row for a cafe. Previous rows are ended by the next row start.';
