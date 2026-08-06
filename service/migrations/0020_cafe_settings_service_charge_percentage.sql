alter table public.cafe_settings
  add column if not exists service_charge_percentage numeric(5, 2),
  add constraint cafe_settings_service_charge_percentage_chk
    check (
      service_charge_percentage is null
      or (service_charge_percentage >= 0 and service_charge_percentage <= 100)
    );
