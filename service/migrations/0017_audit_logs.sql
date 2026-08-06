create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid references public.cafes(id) on delete set null,
  actor_user_id uuid references public.admin_users(id) on delete set null,
  actor_type text not null,
  action text not null,
  entity_type text not null,
  entity_id text,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint audit_logs_actor_type_chk
    check (actor_type in ('admin', 'support', 'system')),
  constraint audit_logs_action_chk
    check (length(trim(action)) > 0 and length(action) <= 120),
  constraint audit_logs_entity_type_chk
    check (length(trim(entity_type)) > 0 and length(entity_type) <= 120),
  constraint audit_logs_summary_chk
    check (length(trim(summary)) > 0 and length(summary) <= 500)
);

create index if not exists audit_logs_cafe_created_idx
  on public.audit_logs (cafe_id, created_at desc);

create index if not exists audit_logs_actor_created_idx
  on public.audit_logs (actor_user_id, created_at desc);

create index if not exists audit_logs_action_created_idx
  on public.audit_logs (action, created_at desc);

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_logs are append-only';
end;
$$;

drop trigger if exists audit_logs_prevent_update on public.audit_logs;
create trigger audit_logs_prevent_update
before update on public.audit_logs
for each row
execute function public.prevent_audit_log_mutation();

drop trigger if exists audit_logs_prevent_delete on public.audit_logs;
create trigger audit_logs_prevent_delete
before delete on public.audit_logs
for each row
execute function public.prevent_audit_log_mutation();
