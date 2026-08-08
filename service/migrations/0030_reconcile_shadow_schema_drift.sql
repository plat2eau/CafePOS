alter table public.tables alter column cafe_id drop default;
alter table public.menu_categories alter column cafe_id drop default;
alter table public.menu_items alter column cafe_id drop default;
alter table public.table_sessions alter column cafe_id drop default;
alter table public.out_checks alter column cafe_id drop default;
alter table public.orders alter column cafe_id drop default;
alter table public.order_items alter column cafe_id drop default;
alter table public.service_requests alter column cafe_id drop default;
alter table public.vendors alter column cafe_id drop default;
alter table public.purchase_items alter column cafe_id drop default;
alter table public.purchases alter column cafe_id drop default;
alter table public.purchase_lines alter column cafe_id drop default;
alter table public.tab_accounts alter column cafe_id drop default;
alter table public.tab_charges alter column cafe_id drop default;
alter table public.tab_payments alter column cafe_id drop default;

drop function if exists public.close_out_check(uuid);
drop function if exists public.transfer_out_check_to_tab(uuid, uuid);
drop function if exists public.transfer_table_session_to_tab(uuid, text, uuid);

drop index if exists public.menu_items_available_sort_order_idx;
drop index if exists public.orders_active_created_at_idx;
drop index if exists public.out_checks_status_created_at_idx;

do $$
begin
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists "Allow anonymous menu image uploads u0ed6p_0" on storage.objects';
  end if;
end;
$$;

create or replace function public.rls_auto_enable() returns event_trigger
  language plpgsql security definer
  set search_path to 'pg_catalog'
as $$
declare
  cmd record;
begin
  for cmd in
    select *
    from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table', 'partitioned table')
  loop
    if cmd.schema_name is not null
      and cmd.schema_name in ('public')
      and cmd.schema_name not in ('pg_catalog', 'information_schema')
      and cmd.schema_name not like 'pg_toast%'
      and cmd.schema_name not like 'pg_temp%' then
      begin
        execute format('alter table if exists %s enable row level security', cmd.object_identity);
        raise log 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      exception
        when others then
          raise log 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      end;
    else
      raise log 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)',
        cmd.object_identity,
        cmd.schema_name;
    end if;
  end loop;
end;
$$;

drop event trigger if exists ensure_rls;
create event trigger ensure_rls on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function public.rls_auto_enable();

alter table public.audit_logs enable row level security;
alter table public.cafe_entitlements enable row level security;
alter table public.cafe_memberships enable row level security;
alter table public.cafe_settings enable row level security;
alter table public.cafe_subscriptions enable row level security;
alter table public.cafe_usage_counters enable row level security;
alter table public.cafes enable row level security;
alter table public.plans enable row level security;
