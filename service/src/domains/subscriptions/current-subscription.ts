export const currentCafeSubscriptionJoinSql = `
  left join lateral (
    select *
    from public.cafe_subscriptions
    where cafe_subscriptions.cafe_id = cafes.id
    order by
      cafe_subscriptions.started_at desc,
      cafe_subscriptions.created_at desc,
      cafe_subscriptions.id desc
    limit 1
  ) as subscriptions on true
`
