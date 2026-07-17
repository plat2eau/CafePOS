create table public.admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  password_hash text not null,
  password_salt text not null,
  role text not null default 'staff' check (role in ('staff', 'admin')),
  display_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admin_users_email_normalized_chk check (email = lower(trim(email))),
  constraint admin_users_email_not_blank_chk check (length(trim(email)) > 0)
);

create unique index admin_users_email_key on public.admin_users (email);
create index admin_users_active_email_idx on public.admin_users (is_active, email);

create table public.admin_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.admin_users(id) on delete cascade,
  access_token_hash text not null,
  refresh_token_hash text not null,
  access_expires_at timestamptz not null,
  refresh_expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create unique index admin_sessions_access_token_hash_key
  on public.admin_sessions (access_token_hash);

create unique index admin_sessions_refresh_token_hash_key
  on public.admin_sessions (refresh_token_hash);

create index admin_sessions_user_id_idx on public.admin_sessions (user_id);
create index admin_sessions_refresh_expires_at_idx on public.admin_sessions (refresh_expires_at);
