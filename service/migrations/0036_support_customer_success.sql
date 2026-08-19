create table public.support_customer_success (
  cafe_id uuid primary key references public.cafes(id) on delete cascade,
  customer_notes text,
  onboarding_status text not null default 'not_started',
  hardware_setup_status text not null default 'not_started',
  last_contacted_at timestamptz,
  renewal_risk boolean not null default false,
  internal_owner text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint support_customer_success_onboarding_status_chk
    check (onboarding_status in ('not_started', 'in_progress', 'ready', 'blocked')),
  constraint support_customer_success_hardware_setup_status_chk
    check (hardware_setup_status in ('not_started', 'planned', 'ready', 'blocked')),
  constraint support_customer_success_notes_length_chk
    check (customer_notes is null or length(customer_notes) <= 4000),
  constraint support_customer_success_internal_owner_length_chk
    check (internal_owner is null or length(trim(internal_owner)) between 1 and 120)
);

create index support_customer_success_status_idx
  on public.support_customer_success (onboarding_status, hardware_setup_status);

create index support_customer_success_renewal_risk_idx
  on public.support_customer_success (renewal_risk, last_contacted_at desc);

comment on table public.support_customer_success is
  'Support-only lightweight customer success metadata for cafe onboarding and renewal follow-up.';
