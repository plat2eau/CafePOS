alter table public.cafe_settings
  drop constraint if exists cafe_settings_light_color_scheme_chk,
  drop constraint if exists cafe_settings_dark_color_scheme_chk;

update public.cafe_settings
set light_color_scheme = 'pistachio-cream'
where light_color_scheme = 'guava-mint';

update public.cafe_settings
set dark_color_scheme = 'pistachio-cream'
where dark_color_scheme = 'guava-mint';

update public.cafe_settings
set light_color_scheme = 'ink-porcelain'
where light_color_scheme = 'mono-marble';

update public.cafe_settings
set dark_color_scheme = 'ink-porcelain'
where dark_color_scheme = 'mono-marble';

alter table public.cafe_settings
  add constraint cafe_settings_light_color_scheme_chk
    check (
      light_color_scheme in (
        'cafepos-house',
        'jade-counter',
        'saffron-ledger',
        'rose-cardamom',
        'coastal-blue',
        'fig-olive',
        'pistachio-cream',
        'charcoal-copper',
        'ink-porcelain'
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
        'pistachio-cream',
        'charcoal-copper',
        'ink-porcelain'
      )
    );
