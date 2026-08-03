alter table public.cafe_settings
  add column if not exists logo_light_url text,
  add column if not exists logo_dark_url text,
  add constraint cafe_settings_logo_light_url_chk
    check (
      logo_light_url is null
      or logo_light_url ~ '^https?://'
      or logo_light_url ~ '^/'
    ),
  add constraint cafe_settings_logo_dark_url_chk
    check (
      logo_dark_url is null
      or logo_dark_url ~ '^https?://'
      or logo_dark_url ~ '^/'
    );

update public.cafe_settings
set logo_light_url = logo_url
where logo_light_url is null
  and logo_url is not null;
