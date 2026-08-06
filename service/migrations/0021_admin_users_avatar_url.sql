alter table public.admin_users
  add column if not exists avatar_url text,
  add constraint admin_users_avatar_url_chk
    check (
      avatar_url is null
      or avatar_url ~ '^https?://'
      or avatar_url ~ '^/'
    );
