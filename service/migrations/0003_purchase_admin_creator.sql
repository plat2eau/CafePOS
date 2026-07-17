alter table public.purchases
  drop constraint if exists purchases_created_by_fkey;

update public.purchases as purchases
set created_by = null
where purchases.created_by is not null
  and not exists (
    select 1
    from public.admin_users as admin_users
    where admin_users.id = purchases.created_by
  );

alter table public.purchases
  add constraint purchases_created_by_fkey
  foreign key (created_by)
  references public.admin_users(id)
  on delete set null;
