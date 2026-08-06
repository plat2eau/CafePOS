alter table public.admin_sessions
  add column previous_access_token_hash text,
  add column previous_access_expires_at timestamptz;

create unique index admin_sessions_previous_access_token_hash_key
  on public.admin_sessions (previous_access_token_hash)
  where previous_access_token_hash is not null;

create index admin_sessions_previous_access_expires_at_idx
  on public.admin_sessions (previous_access_expires_at)
  where previous_access_token_hash is not null;
