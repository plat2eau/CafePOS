create index if not exists tab_accounts_cafe_updated_idx
  on public.tab_accounts (cafe_id, updated_at desc, name);

create index if not exists cafe_memberships_cafe_role_status_idx
  on public.cafe_memberships (cafe_id, role, status);

create index if not exists audit_logs_cafe_action_created_idx
  on public.audit_logs (cafe_id, action, created_at desc);
