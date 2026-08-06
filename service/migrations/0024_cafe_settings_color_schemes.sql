alter table public.cafe_settings
  add column if not exists light_color_scheme text not null default 'cafepos-house',
  add column if not exists dark_color_scheme text not null default 'cafepos-house',
  add constraint cafe_settings_light_color_scheme_chk
    check (
      light_color_scheme in (
        'cafepos-house',
        'jade-counter',
        'saffron-ledger',
        'rose-cardamom',
        'coastal-blue',
        'fig-olive',
        'guava-mint',
        'mono-marble'
      )
    ),
  add constraint cafe_settings_dark_color_scheme_chk
    check (
      dark_color_scheme in (
        'cafepos-house',
        'jade-counter',
        'saffron-ledger',
        'rose-cardamom',
        'coastal-blue',
        'fig-olive',
        'guava-mint',
        'mono-marble'
      )
    );
