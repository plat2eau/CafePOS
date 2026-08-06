alter table public.cafe_settings
  add column if not exists logo_url text,
  add constraint cafe_settings_logo_url_chk
    check (
      logo_url is null
      or logo_url ~ '^https?://'
      or logo_url ~ '^/'
    );
