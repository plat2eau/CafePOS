alter table if exists public.audit_logs
  drop constraint if exists audit_logs_cafe_id_fkey,
  drop constraint if exists audit_logs_actor_user_id_fkey;
