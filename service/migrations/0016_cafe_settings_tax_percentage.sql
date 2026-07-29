alter table public.cafe_settings
  add column if not exists tax_percentage numeric(5, 2),
  add constraint cafe_settings_tax_percentage_chk
    check (tax_percentage is null or (tax_percentage >= 0 and tax_percentage <= 100));
