update public.cafe_subscriptions
set trial_ends_at = coalesce(trial_ends_at, started_at + interval '14 days'),
    current_period_starts_at = started_at,
    current_period_ends_at = coalesce(
      current_period_ends_at,
      trial_ends_at,
      started_at + interval '14 days'
    ),
    updated_at = now()
where status = 'trialing';

create index if not exists cafe_subscriptions_trial_expiry_idx
  on public.cafe_subscriptions (trial_ends_at)
  where status = 'trialing'
    and trial_ends_at is not null;

comment on column public.cafe_subscriptions.started_at is
  'Start of the current manual subscription lifecycle, including trial start when status is trialing.';

comment on column public.cafe_subscriptions.trial_ends_at is
  'Manual or automated trial expiration timestamp. Null means the subscription is not currently trial-limited.';

comment on index public.cafe_subscriptions_trial_expiry_idx is
  'Find trialing subscriptions that are due to move into past_due follow-up.';
