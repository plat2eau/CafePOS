create table public.cafes (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  name text not null,
  status text not null default 'setup' check (status in ('setup', 'trialing', 'active', 'past_due', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cafes_slug_normalized_chk check (slug = lower(trim(slug))),
  constraint cafes_slug_format_chk check (slug ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?$'),
  constraint cafes_name_not_blank_chk check (length(trim(name)) > 0)
);

create unique index cafes_slug_key on public.cafes (slug);
create index cafes_status_slug_idx on public.cafes (status, slug);

create table public.cafe_settings (
  cafe_id uuid primary key references public.cafes(id) on delete cascade,
  display_name text,
  address text,
  phone text,
  receipt_header text,
  receipt_footer text,
  upi_id text,
  tax_registration_label text,
  tax_registration_number text,
  currency_code text not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cafe_settings_currency_code_chk check (currency_code ~ '^[A-Z]{3}$'),
  constraint cafe_settings_timezone_not_blank_chk check (length(trim(timezone)) > 0)
);

create table public.cafe_memberships (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes(id) on delete cascade,
  user_id uuid not null references public.admin_users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'staff')),
  status text not null default 'active' check (status in ('invited', 'active', 'deactivated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index cafe_memberships_cafe_user_key
  on public.cafe_memberships (cafe_id, user_id);

create index cafe_memberships_user_status_idx
  on public.cafe_memberships (user_id, status);

insert into public.cafes (id, slug, name, status)
values ('11111111-1111-4111-8111-111111111111', 'default', 'Default Cafe', 'active')
on conflict (id) do nothing;

insert into public.cafe_settings (cafe_id, display_name)
values ('11111111-1111-4111-8111-111111111111', 'Default Cafe')
on conflict (cafe_id) do nothing;

insert into public.cafe_memberships (cafe_id, user_id, role, status)
select
  '11111111-1111-4111-8111-111111111111',
  admin_users.id,
  case admin_users.role
    when 'admin' then 'admin'
    else 'staff'
  end,
  'active'
from public.admin_users
on conflict (cafe_id, user_id) do nothing;
